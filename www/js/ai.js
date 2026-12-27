/* ==========================================================================
   花札 AI 决策引擎（实战级来来/花合评估：成役模拟 + 防守拆牌 + 打安牌 + 智能来来）
   ========================================================================== */

(function (global) {
  'use strict';

  function hasId(list, id) {
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) return true;
    }
    return false;
  }

  function countType(list, t) {
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      if (list[i].type === t) n++;
    }
    return n;
  }

  function countTag(list, tag) {
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      if (list[i].tags && list[i].tags.indexOf(tag) >= 0) n++;
    }
    return n;
  }

  function effectiveKasuCount(captured, opts) {
    let k = countType(captured, 'kasu');
    if (opts && opts.koikoiSakeAsKasu && hasId(captured, '9_tane')) k += 1;
    return k;
  }

  function isDrinkingActive(ownCap, oppCaps, opts) {
    if (opts && opts.koikoiHanamiTsukimi === false) return false;
    if (opts && opts.koikoiAmeNagare) {
      if (ownCap && hasId(ownCap, '11_hikari')) return false;
      if (oppCaps) {
        for (let i = 0; i < oppCaps.length; i++) {
          if (hasId(oppCaps[i], '11_hikari')) return false;
        }
      }
    }
    return true;
  }

  function evaluateOppThreat(oppCap, ownCap, mode, opts) {
    if (mode !== 'koikoi') return 0;
    const own = ownCap || [];
    const drinking = isDrinkingActive(own, [oppCap], opts);
    let threat = 0;

    const oppHikari = countType(oppCap, 'hikari');
    const oppHasRain = hasId(oppCap, '11_hikari');
    const oppDryHikari = oppHikari - (oppHasRain ? 1 : 0);
    const ownDryHikari = countType(own, 'hikari') - (hasId(own, '11_hikari') ? 1 : 0);
    const dryHikariLeft = 4 - oppDryHikari - ownDryHikari;
    const allHikariLeft = 5 - oppHikari - countType(own, 'hikari');
    if ((oppDryHikari >= 2 && dryHikariLeft >= 1) || (opts.koikoiAmeSanko && oppHikari >= 2 && allHikariLeft >= 1)) threat += 2;
    if (oppHikari >= 3 && allHikariLeft >= 1) threat += 2;

    const oppKasu = effectiveKasuCount(oppCap, opts);
    if (oppKasu >= 9) threat += 2;
    else if (oppKasu >= 7) threat += 1;

    const oppTan = countType(oppCap, 'tanzaku');
    if (oppTan >= 4) threat += 2;
    else if (oppTan >= 3) threat += 1;

    const oppTane = countType(oppCap, 'tane');
    if (oppTane >= 4) threat += 2;
    else if (oppTane >= 3) threat += 1;

    if (countTag(oppCap, 'akatan') === 2 && countTag(own, 'akatan') === 0) threat += 2;
    if (countTag(oppCap, 'aotan') === 2 && countTag(own, 'aotan') === 0) threat += 2;
    const oppISC = (hasId(oppCap, '7_tane') ? 1 : 0)
      + (hasId(oppCap, '10_tane') ? 1 : 0)
      + (hasId(oppCap, '6_tane') ? 1 : 0);
    const ownISC = (hasId(own, '7_tane') ? 1 : 0)
      + (hasId(own, '10_tane') ? 1 : 0)
      + (hasId(own, '6_tane') ? 1 : 0);
    if (oppISC === 2 && ownISC === 0) threat += 2;

    if (drinking) {
      const ownHasBothDrinkPartners = hasId(own, '3_hikari') && hasId(own, '8_hikari');
      if (hasId(oppCap, '9_tane') && !ownHasBothDrinkPartners) threat += 2;
      else if ((hasId(oppCap, '3_hikari') || hasId(oppCap, '8_hikari')) && !hasId(own, '9_tane')) threat += 1;
    }
    return threat;
  }

  function cardStrategicValue(card, ownCaptured, oppCapturedAll, mode, ruleOpts) {
    const opts = ruleOpts || {};
    const drinkingActive = mode === 'koikoi' ? isDrinkingActive(ownCaptured, oppCapturedAll, opts) : true;
    let val = mode === 'hanaawase' ? card.hanaPts : 0;

    if (mode === 'koikoi') {
      const ownHikari = countType(ownCaptured, 'hikari');
      const ownHasRain = hasId(ownCaptured, '11_hikari');
      const ownDryHikari = ownHikari - (ownHasRain ? 1 : 0);
      const ownHasSake = hasId(ownCaptured, '9_tane');
      const ownKasu = effectiveKasuCount(ownCaptured, opts);
      const ownTan = countType(ownCaptured, 'tanzaku');
      const ownTane = countType(ownCaptured, 'tane');
      const ownAka = countTag(ownCaptured, 'akatan');
      const ownAo = countTag(ownCaptured, 'aotan');
      const ownISC = (hasId(ownCaptured, '7_tane') ? 1 : 0)
        + (hasId(ownCaptured, '10_tane') ? 1 : 0)
        + (hasId(ownCaptured, '6_tane') ? 1 : 0);

      // Base Koi-Koi card values
      if (card.id === '9_tane') {
        val += drinkingActive ? 34 : 12;
        if (opts.koikoiSakeAsKasu) val += 10 + (ownKasu >= 8 ? 14 : 0);
        if (drinkingActive && (hasId(ownCaptured, '3_hikari') || hasId(ownCaptured, '8_hikari'))) val += 58;
      } else if (card.id === '3_hikari' || card.id === '8_hikari') {
        val += drinkingActive ? 30 : 24;
        if (drinkingActive && ownHasSake) val += 58;
        if (ownDryHikari >= 1) val += ownDryHikari * 18;
      } else if (card.id === '1_hikari' || card.id === '12_hikari') {
        val += 24 + ownDryHikari * 18;
      } else if (card.id === '11_hikari') {
        val += (ownHikari >= 3 ? 38 : (opts.koikoiAmeSanko ? 16 + ownHikari * 12 : 8));
      } else if (card.type === 'tane') {
        val += 9 + (ownTane >= 3 ? (ownTane - 2) * 14 : 0);
        if (card.id === '7_tane' || card.id === '10_tane' || card.id === '6_tane') {
          val += 10 + ownISC * 20;
        }
        if (opts.koikoiComboExtra > 0 && ownISC === 3) val += 12;
      } else if (card.type === 'tanzaku') {
        val += 8 + (ownTan >= 3 ? (ownTan - 2) * 14 : 0);
        if (card.tags.indexOf('akatan') >= 0) val += 9 + ownAka * 20;
        if (card.tags.indexOf('aotan') >= 0) val += 9 + ownAo * 20;
        if (opts.koikoiComboExtra > 0 && (ownAka === 3 || ownAo === 3)) val += 12;
      } else {
        // Kasu: rises sharply as we approach 10!
        val += 5;
        if (ownKasu >= 9) val += 40;
        else if (ownKasu >= 8) val += 24;
        else if (ownKasu >= 6) val += 12;
      }

      // Defensive value in Koi-Koi
      oppCapturedAll.forEach(function (oppCap) {
        const oppHasSake = hasId(oppCap, '9_tane');
        const oppDryH = countType(oppCap, 'hikari') - (hasId(oppCap, '11_hikari') ? 1 : 0);
        const oppKasu = effectiveKasuCount(oppCap, opts);
        const oppTan = countType(oppCap, 'tanzaku');
        const oppTane = countType(oppCap, 'tane');
        const oppAka = countTag(oppCap, 'akatan');
        const oppAo = countTag(oppCap, 'aotan');
        const oppISC = (hasId(oppCap, '7_tane') ? 1 : 0)
          + (hasId(oppCap, '10_tane') ? 1 : 0)
          + (hasId(oppCap, '6_tane') ? 1 : 0);

        if (drinkingActive) {
          if (card.id === '9_tane' && (hasId(oppCap, '3_hikari') || hasId(oppCap, '8_hikari'))) val += 52;
          if ((card.id === '3_hikari' || card.id === '8_hikari') && oppHasSake) val += 52;
          if (opts.koikoiAmeNagare && card.id === '11_hikari' && oppHasSake
            && (hasId(oppCap, '3_hikari') || hasId(oppCap, '8_hikari'))) {
            val += 64; // Rain breaks opponent's sake yaku!
          }
        }
        if (card.type === 'hikari' && card.id !== '11_hikari' && oppDryH >= 2) val += 42;
        if (card.tags.indexOf('akatan') >= 0 && oppAka === 2) val += 44;
        if (card.tags.indexOf('aotan') >= 0 && oppAo === 2) val += 44;
        if ((card.id === '7_tane' || card.id === '10_tane' || card.id === '6_tane') && oppISC === 2) val += 44;
        if (card.type === 'kasu' && oppKasu >= 8) val += 22;
        if (card.type === 'tanzaku' && oppTan >= 4) val += 24;
        if (card.type === 'tane' && oppTane >= 4) val += 24;
      });
      return val;
    }

    // Mushi (虫花札) valuation
    if (mode === 'mushi') {
      val = card.hanaPts;
      if (card.id === '11_kasu') val += 24; // 鬼札
      if (card.type === 'hikari') val += 14;
      if (card.id === '1_hikari' || card.id === '2_tane' || card.id === '3_hikari') val += 10;
      if (card.month === 4 || card.month === 12) {
        const mc = ownCaptured.filter(function (c) { return c.month === card.month; }).length;
        if (mc >= 2) val += mc * 7;
      }
      if (card.month === 11 && card.id !== '11_kasu') val += 8; // 雨札流归优势
      return val;
    }

    // Roppyakken (六百间) valuation
    if (mode === 'roppyakken') {
      val = (global.HanafudaRules && global.HanafudaRules.getRoppyakkenCardPts)
        ? global.HanafudaRules.getRoppyakkenCardPts(card)
        : card.hanaPts;
      if (card.id === '11_hikari') val += 36; // ガジ
      if (card.id === '2_tane') val += 22;    // 梅上莺 50点 + 大三
      if (card.id === '12_kasu2') val += 10;  // 桐黄素 10点
      if (card.type === 'hikari' && card.id !== '11_hikari') val += 28; // 四光一击必杀
      if (card.type === 'tanzaku') val += 14; // 七短一击必杀
      if (card.id === '6_tane' || card.id === '7_tane' || card.id === '10_tane') val += 24; // 猪鹿蝶 300
      if (card.id === '9_tane' || card.id === '3_hikari' || card.id === '8_hikari') val += 22; // 铁炮/酒
      return val;
    }

    // Hana-Awase valuation
    if (card.type === 'hikari') val += 14;
    if (card.id === '9_tane') val += 12;
    if (card.tags.indexOf('ino') >= 0 || card.tags.indexOf('shika') >= 0 || card.tags.indexOf('cho') >= 0) val += 9;
    if (card.tags.indexOf('akatan') >= 0 || card.tags.indexOf('aotan') >= 0) val += 7;
    if (card.id === '1_hikari' || card.id === '2_tane' || card.id === '3_hikari') val += 6;
    if (card.id === '4_tan' || card.id === '5_tan' || card.id === '7_tan') val += 5;

    const ownMonthCount = ownCaptured.filter(function (c) { return c.month === card.month; }).length;
    if (card.month === 4 || card.month === 12 || (card.month === 11 && opts.hanaAmeshimaMode !== 'off')) {
      if (ownMonthCount >= 2) val += ownMonthCount * 8;
    }
    if (card.id === '9_tane' && (hasId(ownCaptured, '3_hikari') || hasId(ownCaptured, '8_hikari'))) val += 24;
    if ((card.id === '3_hikari' || card.id === '8_hikari') && hasId(ownCaptured, '9_tane')) val += 24;

    oppCapturedAll.forEach(function (oppCap) {
      if (card.id === '9_tane' && (hasId(oppCap, '3_hikari') || hasId(oppCap, '8_hikari'))) val += 18;
      if ((card.id === '3_hikari' || card.id === '8_hikari') && hasId(oppCap, '9_tane')) val += 18;
      if (card.type === 'hikari' && countType(oppCap, 'hikari') >= 2) val += 18;
    });
    return val;
  }

  function simulateKoiKoiGain(ownCaptured, oppCapturedAll, gainedCards, ruleOpts) {
    if (!global.HanafudaRules || !global.HanafudaRules.evaluateKoiKoiYaku) return 0;
    const allCap = ownCaptured.slice();
    oppCapturedAll.forEach(function (arr) {
      for (let i = 0; i < arr.length; i++) allCap.push(arr[i]);
    });
    const before = global.HanafudaRules.evaluateKoiKoiYaku(ownCaptured, ruleOpts, allCap).totalBase;
    const nextOwn = ownCaptured.concat(gainedCards);
    const nextAll = allCap.concat(gainedCards);
    const after = global.HanafudaRules.evaluateKoiKoiYaku(nextOwn, ruleOpts, nextAll).totalBase;
    return Math.max(0, after - before);
  }

  function countSeenInMonth(month, hand, field, ownCaptured, oppCapturedAll) {
    let seen = 0;
    function scan(arr) {
      for (let i = 0; i < arr.length; i++) if (arr[i].month === month) seen++;
    }
    scan(hand);
    scan(field);
    scan(ownCaptured);
    oppCapturedAll.forEach(scan);
    return seen;
  }

  function chooseHandPlay(hand, field, ownCaptured, oppCapturedAll, mode, ruleOpts) {
    let bestChoice = null;
    let bestScore = -Infinity;

    hand.forEach(function (card) {
      const matches = (global.HanafudaRules && global.HanafudaRules.getMatchingFieldCards)
        ? global.HanafudaRules.getMatchingFieldCards(field, card, mode, false)
        : field.filter(function (f) { return f.month === card.month; });
      const isTripleSameMonth = matches.length === 3 && matches.every(function (m) { return m.month === card.month; });

      if (matches.length === 0) {
        // Smart safe discard (打安牌): prefer dead months & low-value cards
        const seen = countSeenInMonth(card.month, hand, field, ownCaptured, oppCapturedAll);
        const sameInHand = hand.filter(function (h) { return h.month === card.month; }).length;
        const valPenalty = cardStrategicValue(card, ownCaptured, oppCapturedAll, mode, ruleOpts);

        let score;
        if (seen >= 4 && sameInHand === 1) {
          // All other 3 cards of this month are already captured (Mushi/Roppyakken): 100% uncapturable safe discard!
          score = 55;
        } else if (seen >= 4 && sameInHand >= 2) {
          // Koi-Koi dead-month self-pair (2 captured + 2 in our hand): 100% safe discard & guaranteed self-capture next turn!
          // Small -0.05*valPenalty tiebreaker discards the smaller card of the pair first.
          score = 50 - valPenalty * 0.05;
        } else {
          let safetyBonus = 0;
          if (seen === 3) safetyBonus += 26;       // Only 1 card unseen
          else if (seen === 2) safetyBonus += 10;
          else safetyBonus -= 10;                  // Fresh live month — risky!

          // Avoid feeding opponent pairs when holding 2 of a live month
          if (sameInHand >= 2 && seen < 4) safetyBonus -= 14;
          score = -valPenalty * 1.15 + safetyBonus;
        }

        if (score > bestScore) {
          bestScore = score;
          bestChoice = { card: card, targetFieldCard: null };
        }
      } else if (isTripleSameMonth) {
        const gained = [card].concat(matches);
        let sumVal = 0;
        gained.forEach(function (c) {
          sumVal += cardStrategicValue(c, ownCaptured, oppCapturedAll, mode, ruleOpts);
        });
        const yakuGain = mode === 'koikoi' ? simulateKoiKoiGain(ownCaptured, oppCapturedAll, gained, ruleOpts) : 0;
        const score = 80 + sumVal + (yakuGain > 0 ? 140 + yakuGain * 30 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestChoice = { card: card, targetFieldCard: matches[0] };
        }
      } else {
        matches.forEach(function (target) {
          const gained = [card, target];
          const valSum = cardStrategicValue(card, ownCaptured, oppCapturedAll, mode, ruleOpts)
            + cardStrategicValue(target, ownCaptured, oppCapturedAll, mode, ruleOpts);
          const yakuGain = mode === 'koikoi' ? simulateKoiKoiGain(ownCaptured, oppCapturedAll, gained, ruleOpts) : 0;
          const score = 36 + valSum + (yakuGain > 0 ? 140 + yakuGain * 30 : 0);
          if (score > bestScore) {
            bestScore = score;
            bestChoice = { card: card, targetFieldCard: target };
          }
        });
      }
    });

    return bestChoice || { card: hand[0], targetFieldCard: null };
  }

  function chooseFieldTarget(drawnCard, matchingFieldCards, ownCaptured, oppCapturedAll, mode, ruleOpts) {
    let best = matchingFieldCards[0];
    let bestVal = -Infinity;
    matchingFieldCards.forEach(function (f) {
      const gained = drawnCard ? [drawnCard, f] : [f];
      const yakuGain = mode === 'koikoi' ? simulateKoiKoiGain(ownCaptured, oppCapturedAll, gained, ruleOpts) : 0;
      const v = cardStrategicValue(f, ownCaptured, oppCapturedAll, mode, ruleOpts)
        + (yakuGain > 0 ? 140 + yakuGain * 30 : 0);
      if (v > bestVal) {
        bestVal = v;
        best = f;
      }
    });
    return best;
  }

  function decideKoiKoi(aiBasePts, aiHandCount, oppCaptured, oppCalledKoiKoi, ruleOpts, aiHand, field, ownCaptured, matchCtx) {
    const opts = ruleOpts || {};
    if (aiHandCount <= 0) return false;

    const oppThreat = evaluateOppThreat(oppCaptured || [], ownCaptured || [], 'koikoi', opts);

    // Check if AI ALREADY has a guaranteed scoring capture lined up in hand vs current field!
    let hasGuaranteedUpgrade = false;
    let maxImmediateGain = 0;
    if (aiHand && field && ownCaptured && global.HanafudaRules) {
      for (let i = 0; i < aiHand.length; i++) {
        const hc = aiHand[i];
        const ms = field.filter(function (f) { return f.month === hc.month; });
        if (ms.length === 0) continue;
        if (ms.length === 3) {
          const g = simulateKoiKoiGain(ownCaptured, [oppCaptured || []], [hc].concat(ms), opts);
          if (g > 0) {
            hasGuaranteedUpgrade = true;
            if (g > maxImmediateGain) maxImmediateGain = g;
          }
        } else {
          for (let j = 0; j < ms.length; j++) {
            const g = simulateKoiKoiGain(ownCaptured, [oppCaptured || []], [hc, ms[j]], opts);
            if (g > 0) {
              hasGuaranteedUpgrade = true;
              if (g > maxImmediateGain) maxImmediateGain = g;
            }
          }
        }
      }
    }

    // Final-round match-deciding math: never stop if stopping loses the match, and immediately clinch if stopping wins!
    if (matchCtx && matchCtx.isFinalRound && global.HanafudaRules && global.HanafudaRules.calculateKoiKoiFinalScore) {
      const scoreInfo = global.HanafudaRules.calculateKoiKoiFinalScore(
        aiBasePts,
        Boolean(matchCtx.aiCalledKoiKoi),
        Boolean(oppCalledKoiKoi),
        opts
      );
      const gain = scoreInfo.finalPoints;
      const nextAi = matchCtx.aiScore + gain;
      const nextOpp = matchCtx.scoringMode === 'chips' ? (matchCtx.oppScore - gain) : matchCtx.oppScore;

      if (nextAi < nextOpp) {
        return true;  // 不够逆转：只要还有手牌，必须喊来来博翻盘！
      }
      if (nextAi > nextOpp) {
        return false; // 已经足以反超/锁定胜局：立刻胜负收下整场！
      }
      // 刚好打平：场面安全或手握稳升牌时博胜，否则稳收平局
      return hasGuaranteedUpgrade || (oppThreat <= 2 && aiHandCount >= 2);
    }

    // Count how many LIVE (unblocked) near-complete yaku AI has ready to explode
    let nearUpgrades = 0;
    if (ownCaptured) {
      const opp = oppCaptured || [];
      const ownK = effectiveKasuCount(ownCaptured, opts);
      if (ownK >= 9) nearUpgrades++;
      if (countType(ownCaptured, 'tanzaku') >= 4) nearUpgrades++;
      if (countType(ownCaptured, 'tane') >= 4) nearUpgrades++;

      const ownDryH = countType(ownCaptured, 'hikari') - (hasId(ownCaptured, '11_hikari') ? 1 : 0);
      const oppDryH = countType(opp, 'hikari') - (hasId(opp, '11_hikari') ? 1 : 0);
      if (ownDryH >= 2 && (4 - ownDryH - oppDryH) >= 1) nearUpgrades++;

      if (countTag(ownCaptured, 'akatan') === 2 && countTag(opp, 'akatan') === 0) nearUpgrades++;
      if (countTag(ownCaptured, 'aotan') === 2 && countTag(opp, 'aotan') === 0) nearUpgrades++;
      const isc = (hasId(ownCaptured, '7_tane') ? 1 : 0) + (hasId(ownCaptured, '10_tane') ? 1 : 0) + (hasId(ownCaptured, '6_tane') ? 1 : 0);
      const oppIsc = (hasId(opp, '7_tane') ? 1 : 0) + (hasId(opp, '10_tane') ? 1 : 0) + (hasId(opp, '6_tane') ? 1 : 0);
      if (isc === 2 && oppIsc === 0) nearUpgrades++;

      if (isDrinkingActive(ownCaptured, [opp], opts) && hasId(ownCaptured, '9_tane')) {
        const canDrinkSakura = !hasId(ownCaptured, '3_hikari') && !hasId(opp, '3_hikari');
        const canDrinkTsuki = !hasId(ownCaptured, '8_hikari') && !hasId(opp, '8_hikari');
        if (canDrinkSakura || canDrinkTsuki) nearUpgrades++;
      }
    }

    // 1. Opponent called Koi-Koi -> cash in the ×2 counter-kill almost always!
    if (oppCalledKoiKoi && opts.koikoiDoubleOppKoi !== false) {
      return aiBasePts <= 1 && hasGuaranteedUpgrade && aiHandCount >= 2 && oppThreat <= 1;
    }

    // 2. Already reached 7+ pts (×2 bonus!) -> cash in unless zero danger + guaranteed huge upgrade
    if (aiBasePts >= 7 && opts.koikoiDoubleSeven !== false) {
      return aiBasePts === 7 && hasGuaranteedUpgrade && maxImmediateGain >= 3 && oppThreat === 0 && aiHandCount >= 2;
    }

    // 3. Final hand card left: only risk Koi-Koi if guaranteed upgrade & opponent is harmless
    if (aiHandCount === 1) {
      return hasGuaranteedUpgrade && aiBasePts <= 3 && oppThreat <= 1;
    }

    // 4. Opponent is dangerous (tenpai / about to score)
    if (oppThreat >= 4) {
      return aiBasePts <= 1 && hasGuaranteedUpgrade && aiHandCount >= 3;
    }
    if (oppThreat >= 2) {
      if (aiBasePts <= 2 && hasGuaranteedUpgrade && aiHandCount >= 2) return true;
      if (aiBasePts <= 1 && aiHandCount >= 4 && nearUpgrades >= 1) return true;
      return false;
    }

    // 5. Opponent is safe / behind (oppThreat <= 1): play real aggressive Koi-Koi!
    if (aiBasePts <= 2 && aiHandCount >= 2) return true;
    if (hasGuaranteedUpgrade && aiHandCount >= 2) return true;
    if (aiBasePts <= 4 && aiHandCount >= 3 && (nearUpgrades >= 1 || opts.koikoiDoubleSelfKoi)) return true;
    if (aiBasePts >= 5 && aiBasePts <= 6 && opts.koikoiDoubleSeven !== false && aiHandCount >= 3 && nearUpgrades >= 1) {
      return Math.random() < 0.7; // Push for 7-pt ×2!
    }
    return aiBasePts <= 3 && aiHandCount >= 4 && Math.random() < 0.65;
  }

  global.HanafudaAI = {
    chooseHandPlay: chooseHandPlay,
    chooseFieldTarget: chooseFieldTarget,
    decideKoiKoi: decideKoiKoi
  };
})(window);
