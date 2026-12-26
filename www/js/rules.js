/* ==========================================================================
   花札规则引擎：来来 (Koi-Koi) & 花合 (Hana-Awase) — 支持可配置争议/翻倍规则
   ========================================================================== */

(function (global) {
  'use strict';

  const DEFAULT_RULE_OPTS = {
    // 来来 (Koi-Koi)
    koikoiHanamiTsukimi: true,   // 花见酒 / 月见酒 (5文)
    koikoiAmeNagare: false,      // 雨流：任一方持有柳间道风时，花见/月见失效
    koikoiAmeSanko: false,       // 雨三光（含柳间道风的三张光札计 4 文，地方变体）
    koikoiSakeAsKasu: false,     // 菊上杯兼作素（同时计入种与素）
    koikoiComboExtra: 0,         // 赤短/青短/猪鹿蝶 额外张加分：0=关闭, 1=+1/张
    koikoiOpeningYaku: true,     // 配牌役（手四 / 四对 6文）
    koikoiDoubleSeven: true,     // 基本分满 7 文以上翻倍 (×2)
    koikoiDoubleOppKoi: true,    // 对手喊来来后己方成役反杀翻倍 (×2)
    koikoiDoubleSelfKoi: false,  // 己方喊来来后再成役亦翻倍 (×2)
    koikoiExhaustRule: 'draw',   // 喊来来后牌尽未再成役：'draw'=流局 | 'last_caller'=上一个达成者胜
    koikoiNoYakuDrawRule: 'none',// 无人成役流局：'none'=0文 | 'oya'=亲权6文 | 'ko'=子权6文

    // 花合 (Hana-Awase) 可选规则
    hanaScorePreset: 'balanced', // 出来役分值：'balanced'=现代平衡版 | 'traditional'=日本传统原版
    hanaOyaRule: 'winner',       // 庄家轮换：'winner'=胜者做庄(传统默认) | 'rotate'=顺序轮换
    hanaAmeshimaMode: 'points'   // 雨岛(11月全4张)：'points'=+20点 | 'nagare'=雨流(全员出来役作废) | 'off'=关闭
  };

  const HANA_SCORE_PRESETS = {
    balanced: {
      goko: 200, shiko: 100, ameshiko: 80, matsukiribozu: 60,
      omotesugawara: 60, nanatan: 60, rokutan: 30,
      akatan: 40, aotan: 40, kusatan: 20,
      fujishima: 20, kirishima: 20, ameshima: 20,
      inoshikacho: 40, hanami: 30, tsukimi: 30
    },
    traditional: {
      goko: 200, shiko: 60, ameshiko: 0, matsukiribozu: 20,
      omotesugawara: 30, nanatan: 40, rokutan: 20,
      akatan: 40, aotan: 40, kusatan: 20,
      fujishima: 20, kirishima: 20, ameshima: 20,
      inoshikacho: 20, hanami: 20, tsukimi: 20
    }
  };

  function mergeRuleOpts(opts) {
    const merged = Object.assign({}, DEFAULT_RULE_OPTS, opts || {});
    merged.koikoiComboExtra = Number(merged.koikoiComboExtra) > 0 ? 1 : 0;
    if (['points', 'nagare', 'off'].indexOf(merged.hanaAmeshimaMode) < 0) {
      merged.hanaAmeshimaMode = 'points';
    }
    if (merged.hanaScorePreset !== 'traditional') {
      merged.hanaScorePreset = 'balanced';
    }
    if (merged.hanaOyaRule !== 'rotate') {
      merged.hanaOyaRule = 'winner';
    }
    return merged;
  }

  function hasCard(cards, id) {
    return cards.some(function (c) { return c.id === id; });
  }

  function countByMonth(cards) {
    const counts = {};
    cards.forEach(function (c) {
      counts[c.month] = (counts[c.month] || 0) + 1;
    });
    return counts;
  }

  function hasFourOfAKind(cards) {
    const counts = countByMonth(cards);
    return Object.keys(counts).some(function (m) { return counts[m] === 4; });
  }

  // Koi-Koi opening hand instant yaku: 手四 (4 of a month) or くっつき (4 pairs)
  function checkKoiKoiInitialHand(hand, ruleOpts) {
    const opts = mergeRuleOpts(ruleOpts);
    if (!opts.koikoiOpeningYaku) return null;
    if (hand.length !== 8) return null;
    const counts = countByMonth(hand);
    const values = Object.keys(counts).map(function (k) { return counts[k]; });
    if (values.some(function (v) { return v === 4; })) {
      return { name: '手四', points: 6, desc: '起手同月四张' };
    }
    if (values.length === 4 && values.every(function (v) { return v === 2; })) {
      return { name: '四对 (くっつき)', points: 6, desc: '起手四组同月对子' };
    }
    return null;
  }

  // Evaluate Koi-Koi Yaku with configurable controversial rules
  function evaluateKoiKoiYaku(captured, ruleOpts, allCapturedCards) {
    const opts = mergeRuleOpts(ruleOpts);
    const yaku = [];
    const hikari = captured.filter(function (c) { return c.type === 'hikari'; });
    const tane = captured.filter(function (c) { return c.type === 'tane'; });
    const tanzaku = captured.filter(function (c) { return c.type === 'tanzaku'; });
    const kasu = captured.filter(function (c) { return c.type === 'kasu'; });
    const hasRainHikari = hasCard(captured, '11_hikari');
    const hasSake = hasCard(captured, '9_tane');

    // 光札役
    if (hikari.length === 5) {
      yaku.push({ id: 'goko', name: '五光', points: 10 });
    } else if (hikari.length === 4 && !hasRainHikari) {
      yaku.push({ id: 'shiko', name: '四光', points: 8 });
    } else if (hikari.length === 4 && hasRainHikari) {
      yaku.push({ id: 'ameshiko', name: '雨四光', points: 7 });
    } else if (hikari.length === 3 && !hasRainHikari) {
      yaku.push({ id: 'sanko', name: '三光', points: 5 });
    } else if (hikari.length === 3 && hasRainHikari && opts.koikoiAmeSanko) {
      yaku.push({ id: 'amesanko', name: '雨三光', points: 4 });
    }

    // 花见酒 / 月见酒 (受「花见/月见开关」与「雨流」控制)
    const tablePool = allCapturedCards || captured;
    const rainCancelsDrinking = opts.koikoiAmeNagare && hasCard(tablePool, '11_hikari');
    if (opts.koikoiHanamiTsukimi && !rainCancelsDrinking && hasSake) {
      if (hasCard(captured, '3_hikari')) {
        yaku.push({ id: 'hanami', name: '花见酒', points: 5 });
      }
      if (hasCard(captured, '8_hikari')) {
        yaku.push({ id: 'tsukimi', name: '月见酒', points: 5 });
      }
    }

    const comboStep = Number(opts.koikoiComboExtra) > 0 ? 1 : 0;

    // 猪鹿蝶（可选额外种札每张 +1）
    if (hasCard(captured, '7_tane') && hasCard(captured, '10_tane') && hasCard(captured, '6_tane')) {
      const extraTane = Math.max(0, tane.length - 3);
      const bonus = extraTane * comboStep;
      const label = bonus > 0 ? ('猪鹿蝶 (+' + bonus + ')') : '猪鹿蝶';
      yaku.push({ id: 'inoshikacho', name: label, points: 5 + bonus });
    }

    // 赤短 / 青短（可选额外短册每张 +1 / +2；双短齐全按超过6张计算额外张）
    const akatanCount = tanzaku.filter(function (c) { return c.tags.indexOf('akatan') >= 0; }).length;
    const aotanCount = tanzaku.filter(function (c) { return c.tags.indexOf('aotan') >= 0; }).length;
    if (akatanCount === 3 && aotanCount === 3) {
      if (comboStep > 0) {
        const extraTan = Math.max(0, tanzaku.length - 6);
        const bonus = extraTan * comboStep;
        const label = bonus > 0 ? ('赤短·青短 (+' + bonus + ')') : '赤短·青短';
        yaku.push({ id: 'aka_ao_tan', name: label, points: 10 + bonus });
      } else {
        yaku.push({ id: 'akatan', name: '赤短', points: 5 });
        yaku.push({ id: 'aotan', name: '青短', points: 5 });
      }
    } else {
      if (akatanCount === 3) {
        const extraTan = Math.max(0, tanzaku.length - 3);
        const bonus = extraTan * comboStep;
        const label = bonus > 0 ? ('赤短 (+' + bonus + ')') : '赤短';
        yaku.push({ id: 'akatan', name: label, points: 5 + bonus });
      }
      if (aotanCount === 3) {
        const extraTan = Math.max(0, tanzaku.length - 3);
        const bonus = extraTan * comboStep;
        const label = bonus > 0 ? ('青短 (+' + bonus + ')') : '青短';
        yaku.push({ id: 'aotan', name: label, points: 5 + bonus });
      }
    }

    // 种 / 短 / 素 (菊上杯兼作素可选)
    if (tane.length >= 5) {
      yaku.push({ id: 'tane', name: '种 (' + tane.length + '张)', points: tane.length - 4 });
    }
    if (tanzaku.length >= 5) {
      yaku.push({ id: 'tanzaku', name: '短册 (' + tanzaku.length + '张)', points: tanzaku.length - 4 });
    }
    const effectiveKasuCount = kasu.length + (opts.koikoiSakeAsKasu && hasSake ? 1 : 0);
    if (effectiveKasuCount >= 10) {
      const suffix = (opts.koikoiSakeAsKasu && hasSake) ? '·含菊杯' : '';
      yaku.push({
        id: 'kasu',
        name: '素 (' + effectiveKasuCount + '张' + suffix + ')',
        points: effectiveKasuCount - 9
      });
    }

    const totalBase = yaku.reduce(function (sum, item) { return sum + item.points; }, 0);
    return { list: yaku, totalBase: totalBase };
  }

  function calculateKoiKoiFinalScore(basePoints, ownCalledKoiKoi, opponentCalledKoiKoi, ruleOpts) {
    const opts = mergeRuleOpts(ruleOpts);
    let multiplier = 1;
    const bonuses = [];

    if (opts.koikoiDoubleSeven && basePoints >= 7) {
      multiplier *= 2;
      bonuses.push('7文以上 ×2');
    }
    if (opts.koikoiDoubleOppKoi && opponentCalledKoiKoi) {
      multiplier *= 2;
      bonuses.push('反杀对手来来 ×2');
    }
    if (opts.koikoiDoubleSelfKoi && ownCalledKoiKoi) {
      multiplier *= 2;
      bonuses.push('自喊来来成役 ×2');
    }

    return {
      basePoints: basePoints,
      multiplier: multiplier,
      bonuses: bonuses,
      finalPoints: basePoints * multiplier
    };
  }

  // Evaluate Hana-Awase Yaku (出来役)
  function evaluateHanaAwaseYaku(captured, ruleOpts) {
    const opts = mergeRuleOpts(ruleOpts);
    const pts = HANA_SCORE_PRESETS[opts.hanaScorePreset] || HANA_SCORE_PRESETS.balanced;
    const yaku = [];
    const hikari = captured.filter(function (c) { return c.type === 'hikari'; });
    const tanzaku = captured.filter(function (c) { return c.type === 'tanzaku'; });
    const hasRainHikari = hasCard(captured, '11_hikari');

    // 光札役：五光 / 四光 / 雨四光 / 松桐坊主（松上鹤 + 芒上月 + 桐上凤凰）
    const hasMatsukiriBozu = hasCard(captured, '1_hikari')
      && hasCard(captured, '8_hikari')
      && hasCard(captured, '12_hikari');

    if (hikari.length === 5) {
      yaku.push({ id: 'goko', name: '五光', points: pts.goko });
    } else if (hikari.length === 4 && !hasRainHikari) {
      yaku.push({ id: 'shiko', name: '四光', points: pts.shiko });
    } else if (hikari.length === 4 && hasRainHikari && pts.ameshiko > 0) {
      yaku.push({ id: 'ameshiko', name: '雨四光', points: pts.ameshiko });
    } else if (hasMatsukiriBozu) {
      yaku.push({ id: 'matsukiribozu', name: '松桐坊主', points: pts.matsukiribozu });
    }

    // 表菅原 (松鹤 + 梅莺 + 樱幕) — 花合固定规则
    if (hasCard(captured, '1_hikari')
      && hasCard(captured, '2_tane')
      && hasCard(captured, '3_hikari')) {
      yaku.push({ id: 'omotesugawara', name: '表菅原', points: pts.omotesugawara });
    }

    // 七短 / 六短（均为花合固定规则；六短不含 11 月柳短册，与七短互斥取高）
    const nonRainTanzaku = tanzaku.filter(function (c) { return c.id !== '11_tan'; });
    if (tanzaku.length >= 7) {
      yaku.push({ id: 'nanatan', name: '七短 (' + tanzaku.length + '张)', points: pts.nanatan });
    } else if (nonRainTanzaku.length >= 6) {
      yaku.push({ id: 'rokutan', name: '六短 (' + nonRainTanzaku.length + '张)', points: pts.rokutan });
    }

    // 赤短 / 青短 / 草短（固定）
    const akatanCount = tanzaku.filter(function (c) { return c.tags.indexOf('akatan') >= 0; }).length;
    const aotanCount = tanzaku.filter(function (c) { return c.tags.indexOf('aotan') >= 0; }).length;
    if (akatanCount === 3) {
      yaku.push({ id: 'akatan', name: '赤短', points: pts.akatan });
    }
    if (aotanCount === 3) {
      yaku.push({ id: 'aotan', name: '青短', points: pts.aotan });
    }
    if (hasCard(captured, '4_tan') && hasCard(captured, '5_tan') && hasCard(captured, '7_tan')) {
      yaku.push({ id: 'kusatan', name: '草短', points: pts.kusatan });
    }

    // 藤岛 / 桐岛（固定） & 雨岛（可选：+20点 / 雨流 / 关闭）
    const monthCounts = countByMonth(captured);
    if (monthCounts[4] === 4) {
      yaku.push({ id: 'fujishima', name: '藤岛', points: pts.fujishima });
    }
    if (monthCounts[12] === 4) {
      yaku.push({ id: 'kirishima', name: '桐岛', points: pts.kirishima });
    }
    if (opts.hanaAmeshimaMode === 'points' && monthCounts[11] === 4) {
      yaku.push({ id: 'ameshima', name: '雨岛', points: pts.ameshima });
    }

    // 猪鹿蝶（固定）
    if (hasCard(captured, '7_tane') && hasCard(captured, '10_tane') && hasCard(captured, '6_tane')) {
      yaku.push({ id: 'inoshikacho', name: '猪鹿蝶', points: pts.inoshikacho });
    }

    // 花见酒 / 月见酒（固定）
    const hasSake = hasCard(captured, '9_tane');
    if (hasSake && hasCard(captured, '3_hikari')) {
      yaku.push({ id: 'hanami', name: '花见酒', points: pts.hanami });
    }
    if (hasSake && hasCard(captured, '8_hikari')) {
      yaku.push({ id: 'tsukimi', name: '月见酒', points: pts.tsukimi });
    }

    const totalYaku = yaku.reduce(function (sum, item) { return sum + item.points; }, 0);
    return { list: yaku, totalYaku: totalYaku };
  }

  function calculateHanaAwaseSettlement(capturedLists, ruleOpts) {
    const opts = mergeRuleOpts(ruleOpts);
    const BASELINE = 88; // 264 / 3

    // Check 雨流 (if enabled and ANY player holds all 4 cards of month 11)
    let ameshimaNagareHolder = -1;
    if (opts.hanaAmeshimaMode === 'nagare') {
      capturedLists.forEach(function (cards, idx) {
        if (countByMonth(cards)[11] === 4) {
          ameshimaNagareHolder = idx;
        }
      });
    }

    const details = capturedLists.map(function (cards) {
      const cardPts = cards.reduce(function (s, c) { return s + c.hanaPts; }, 0);
      const yakuRes = evaluateHanaAwaseYaku(cards, opts);
      const effectiveYakuPts = ameshimaNagareHolder >= 0 ? 0 : yakuRes.totalYaku;
      return {
        cardPts: cardPts,
        cardDelta: cardPts - BASELINE,
        yakuList: yakuRes.list,
        yakuPts: effectiveYakuPts,
        yakuCancelledByRain: ameshimaNagareHolder >= 0 && yakuRes.list.length > 0,
        ameshimaNagareHolder: ameshimaNagareHolder,
        yakuDelta: 0,
        totalDelta: 0
      };
    });

    for (let i = 0; i < 3; i++) {
      let otherYaku = 0;
      for (let j = 0; j < 3; j++) {
        if (j !== i) otherYaku += details[j].yakuPts;
      }
      details[i].yakuDelta = details[i].yakuPts * 2 - otherYaku;
      details[i].totalDelta = details[i].cardDelta + details[i].yakuDelta;
    }

    return details;
  }

  // =========================================================================
  // 虫花札 (むし · 大阪40张二人花札) & 六百间 (ろっぴゃっけん · 九州二人花札)
  // =========================================================================
  function getRoppyakkenCardPts(card) {
    if (!card) return 0;
    if (card.type === 'hikari' || card.id === '2_tane') return 50;
    if (card.type === 'tane' || card.type === 'tanzaku' || card.id === '12_kasu2') return 10;
    return 0;
  }

  function hasBadInitialField(field, mode) {
    if (hasFourOfAKind(field)) return true;
    if (mode === 'mushi') {
      const counts = countByMonth(field);
      if ((counts[11] || 0) >= 3) return true;
    }
    return false;
  }

  function evaluateMushiYaku(captured) {
    const yaku = [];
    const hikari = captured.filter(function (c) { return c.type === 'hikari'; });
    const monthCounts = countByMonth(captured);

    if (hikari.length === 5) {
      yaku.push({ id: 'mushi_goko', name: '五光', points: 30 });
    }
    if (hasCard(captured, '1_hikari') && hasCard(captured, '2_tane') && hasCard(captured, '3_hikari')) {
      yaku.push({ id: 'mushi_sanko', name: '三光（表菅原）', points: 25 });
    }
    if (monthCounts[4] === 4) {
      yaku.push({ id: 'mushi_fuji', name: '藤岛', points: 10 });
    }
    if (monthCounts[12] === 4) {
      yaku.push({ id: 'mushi_kiri', name: '桐岛', points: 10 });
    }
    const totalYaku = yaku.reduce(function (s, y) { return s + y.points; }, 0);
    return { list: yaku, totalYaku: totalYaku };
  }

  function calculateMushiSettlement(capturedLists) {
    const BASELINE = 115; // 230 / 2 (去掉6月17点与7月17点)
    const raw = capturedLists.map(function (cards) {
      const cardPts = cards.reduce(function (s, c) { return s + c.hanaPts; }, 0);
      const yakuRes = evaluateMushiYaku(cards);
      return {
        cardPts: cardPts,
        cardDelta: cardPts - BASELINE,
        yakuList: yakuRes.list,
        yakuPts: yakuRes.totalYaku,
        yakuDelta: 0,
        totalDelta: 0
      };
    });
    for (let i = 0; i < 2; i++) {
      const other = 1 - i;
      raw[i].yakuDelta = raw[i].yakuPts - raw[other].yakuPts;
      raw[i].totalDelta = raw[i].cardDelta + raw[i].yakuDelta;
    }
    return raw;
  }

  function evaluateRoppyakkenYaku(captured) {
    const yaku = [];
    let ichikoro = null;
    const hikari = captured.filter(function (c) { return c.type === 'hikari'; });
    const tanzaku = captured.filter(function (c) { return c.type === 'tanzaku'; });
    const dryHikari = hikari.filter(function (c) { return c.id !== '11_hikari'; });
    const monthCounts = countByMonth(captured);

    // イチコロ（直ちに優勝）：四光（不含雨4张光札）或 七短（含雨任意7张短册）
    if (dryHikari.length >= 4) {
      ichikoro = { id: 'rop_shiko', name: '四光（一击必杀）', points: 600 };
      yaku.push(ichikoro);
    } else if (tanzaku.length >= 7) {
      ichikoro = { id: 'rop_nanatan', name: '七短（一击必杀）', points: 600 };
      yaku.push(ichikoro);
    }

    // 猪鹿蝶 (300)
    if (hasCard(captured, '7_tane') && hasCard(captured, '10_tane') && hasCard(captured, '6_tane')) {
      yaku.push({ id: 'rop_isc', name: '猪鹿蝶', points: 300 });
    }
    // 铁炮 (300) / 花见酒 (100) / 月见酒 (100)
    const hasSake = hasCard(captured, '9_tane');
    const hasSakura = hasCard(captured, '3_hikari');
    const hasTsuki = hasCard(captured, '8_hikari');
    if (hasSake && hasSakura && hasTsuki) {
      yaku.push({ id: 'rop_teppo', name: '铁炮', points: 300 });
    } else {
      if (hasSake && hasSakura) yaku.push({ id: 'rop_hanami', name: '花见酒', points: 100 });
      if (hasSake && hasTsuki) yaku.push({ id: 'rop_tsukimi', name: '月见酒', points: 100 });
    }
    // 雨ぞろ / 雨岛 (200)
    if (monthCounts[11] === 4) {
      yaku.push({ id: 'rop_amezoro', name: '雨岛', points: 200 });
    }
    // 小三（赤短 150）
    const akatanCount = tanzaku.filter(function (c) { return c.tags.indexOf('akatan') >= 0; }).length;
    if (akatanCount === 3) {
      yaku.push({ id: 'rop_kosan', name: '小三（赤短）', points: 150 });
    }
    // 松桐坊主 (150)
    if (hasCard(captured, '1_hikari') && hasCard(captured, '8_hikari') && hasCard(captured, '12_hikari')) {
      yaku.push({ id: 'rop_matsukiri', name: '松桐坊主', points: 150 });
    }
    // 大三（表菅原 100）
    if (hasCard(captured, '1_hikari') && hasCard(captured, '2_tane') && hasCard(captured, '3_hikari')) {
      yaku.push({ id: 'rop_daisan', name: '大三（表菅原）', points: 100 });
    }
    // 青短 (100)
    const aotanCount = tanzaku.filter(function (c) { return c.tags.indexOf('aotan') >= 0; }).length;
    if (aotanCount === 3) {
      yaku.push({ id: 'rop_aotan', name: '青短', points: 100 });
    }
    // 草短 (100)
    if (hasCard(captured, '4_tan') && hasCard(captured, '5_tan') && hasCard(captured, '7_tan')) {
      yaku.push({ id: 'rop_kusatan', name: '草短', points: 100 });
    }
    // シマ（岛 50点：1·2·3·4·8·10·12月）
    const shimaMonths = [
      { m: 1, name: '松岛' }, { m: 2, name: '梅岛' }, { m: 3, name: '樱岛' },
      { m: 4, name: '藤岛' }, { m: 8, name: '芒岛' }, { m: 10, name: '枫岛' }, { m: 12, name: '桐岛' }
    ];
    shimaMonths.forEach(function (sm) {
      if (monthCounts[sm.m] === 4) {
        yaku.push({ id: 'rop_shima_' + sm.m, name: sm.name, points: 50 });
      }
    });

    const totalYaku = yaku.reduce(function (s, y) { return s + y.points; }, 0);
    return { list: yaku, totalYaku: totalYaku, ichikoro: ichikoro };
  }

  function calculateRoppyakkenSettlement(capturedLists) {
    const details = capturedLists.map(function (cards) {
      const cardPts = cards.reduce(function (s, c) { return s + getRoppyakkenCardPts(c); }, 0);
      const nonRainKiriPts = cards.reduce(function (s, c) {
        if (c.month === 11 || c.month === 12) return s;
        return s + getRoppyakkenCardPts(c);
      }, 0);
      const yakuRes = evaluateRoppyakkenYaku(cards);
      return {
        cardPts: cardPts,
        nonRainKiriPts: nonRainKiriPts,
        yakuList: yakuRes.list,
        yakuPts: yakuRes.totalYaku,
        ichikoro: yakuRes.ichikoro,
        rawTotal: cardPts + yakuRes.totalYaku
      };
    });

    // Check イチコロ first
    const ichiHolder = details[0].ichikoro ? 0 : (details[1].ichikoro ? 1 : -1);
    if (ichiHolder >= 0) {
      return {
        fuke: false,
        fukeHolder: -1,
        ichikoroHolder: ichiHolder,
        ichikoroYaku: details[ichiHolder].ichikoro,
        winnerId: ichiHolder,
        diff: 600,
        details: details
      };
    }

    // Check フケ (除11月雨与12月桐外牌点 ≤ 30点 → 本局无胜负)
    const fukeHolder = details[0].nonRainKiriPts <= 30 ? 0 : (details[1].nonRainKiriPts <= 30 ? 1 : -1);
    if (fukeHolder >= 0) {
      return {
        fuke: true,
        fukeHolder: fukeHolder,
        ichikoroHolder: -1,
        ichikoroYaku: null,
        winnerId: -1,
        diff: 0,
        details: details
      };
    }

    const diff = details[0].rawTotal - details[1].rawTotal;
    const winnerId = diff > 0 ? 0 : (diff < 0 ? 1 : -1);
    return {
      fuke: false,
      fukeHolder: -1,
      ichikoroHolder: -1,
      ichikoroYaku: null,
      winnerId: winnerId,
      diff: Math.abs(diff),
      details: details
    };
  }

  function getMatchingFieldCards(field, card, mode, isDrawPhase) {
    if (!card) return [];
    if (mode === 'mushi') {
      // 11_kasu (柳雷鼓) is 鬼札: pairs with ANY non-11 card
      if (card.id === '11_kasu') {
        return field.filter(function (f) { return f.month !== 11; });
      }
      // If 鬼札 is on field during draw phase and drawn card is not month 11, MUST pair with 鬼札!
      if (isDrawPhase && card.month !== 11) {
        const oniOnField = field.find(function (f) { return f.id === '11_kasu'; });
        if (oniOnField) return [oniOnField];
      }
      // Normal month-11 cards cannot pair with 鬼札
      if (card.month === 11) {
        return field.filter(function (f) { return f.month === 11 && f.id !== '11_kasu'; });
      }
      return field.filter(function (f) { return f.month === card.month; });
    }

    if (mode === 'roppyakken') {
      // 11_hikari (柳间道风) is ガジ: normal month-11 OR any non-0pt field card
      if (card.id === '11_hikari') {
        const sameMonth = field.filter(function (f) { return f.month === 11; });
        if (sameMonth.length === 3) return sameMonth; // 普通雨札一引き
        const result = [];
        const seen = {};
        field.forEach(function (f) {
          if (f.month === 11 || getRoppyakkenCardPts(f) > 0) {
            if (!seen[f.id]) {
              seen[f.id] = true;
              result.push(f);
            }
          }
        });
        return result;
      }
      const matches = field.filter(function (f) { return f.month === card.month; });
      // When ガジ is on field during draw phase and drawn card is non-0pt, can also pair with ガジ
      if (isDrawPhase && getRoppyakkenCardPts(card) > 0) {
        const gajiOnField = field.find(function (f) { return f.id === '11_hikari'; });
        if (gajiOnField && !matches.some(function (m) { return m.id === gajiOnField.id; })) {
          matches.push(gajiOnField);
        }
      }
      return matches;
    }

    return field.filter(function (f) { return f.month === card.month; });
  }

  function groupCapturedCards(captured) {
    const groups = {
      hikari: [],
      tane: [],
      tanzaku: [],
      kasu: []
    };
    captured.forEach(function (c) {
      if (groups[c.type]) {
        groups[c.type].push(c);
      }
    });
    Object.keys(groups).forEach(function (k) {
      groups[k].sort(function (a, b) { return a.month - b.month; });
    });
    return groups;
  }

  global.HanafudaRules = {
    DEFAULT_RULE_OPTS: DEFAULT_RULE_OPTS,
    HANA_SCORE_PRESETS: HANA_SCORE_PRESETS,
    mergeRuleOpts: mergeRuleOpts,
    hasFourOfAKind: hasFourOfAKind,
    hasBadInitialField: hasBadInitialField,
    getRoppyakkenCardPts: getRoppyakkenCardPts,
    checkKoiKoiInitialHand: checkKoiKoiInitialHand,
    evaluateKoiKoiYaku: evaluateKoiKoiYaku,
    calculateKoiKoiFinalScore: calculateKoiKoiFinalScore,
    evaluateHanaAwaseYaku: evaluateHanaAwaseYaku,
    calculateHanaAwaseSettlement: calculateHanaAwaseSettlement,
    evaluateMushiYaku: evaluateMushiYaku,
    calculateMushiSettlement: calculateMushiSettlement,
    evaluateRoppyakkenYaku: evaluateRoppyakkenYaku,
    calculateRoppyakkenSettlement: calculateRoppyakkenSettlement,
    getMatchingFieldCards: getMatchingFieldCards,
    groupCapturedCards: groupCapturedCards
  };
})(window);
