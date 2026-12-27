/* ==========================================================================
   花札主控逻辑：来来 (Koi-Koi · 2人) & 花合 (Hana-Awase · 3人)
   - 支持单人 AI 与局域网/内网穿透多人联机（2人来来 & 3人花合，支持2人+1AI补位）
   - 统一「设定」弹窗：局内外实时修改桌面纹理、可出高亮、触感音效，并整合争议规则与牌谱
   - 开局抽牌定庄 / 固定场札格位 / 同月三张叠放 / 双素札自动跳过 / 素札实时计数含酒
   ========================================================================== */

(function (global) {
  'use strict';

  const Cards = global.HanafudaCards;
  const Rules = global.HanafudaRules;
  const AI = global.HanafudaAI;
  const Audio = global.HanafudaAudio;

  const STORAGE_KEY = 'hanafuda_desktop_settings_v3';
  const CHIPS_START = { koikoi: 30, hanaawase: 300, mushi: 100, roppyakken: 600 };
  const MODE_LABELS = { koikoi: '来来', hanaawase: '花合', mushi: '虫花札', roppyakken: '六百间' };
  const VALID_MODES = ['koikoi', 'hanaawase', 'mushi', 'roppyakken'];
  const TYPE_RANK = { hikari: 4, tane: 3, tanzaku: 2, kasu: 1 };

  // =========================================================================
  // DOM References
  // =========================================================================
  const dom = {
    menuScreen: document.getElementById('menu-screen'),
    gameTable: document.getElementById('game-table'),
    modeCards: document.querySelectorAll('.mode-card'),
    btnOtherModesToggle: document.getElementById('btn-other-modes-toggle'),
    otherModesToggleLabel: document.getElementById('other-modes-toggle-label'),
    otherModesPanel: document.getElementById('other-modes-panel'),
    roundButtons: document.querySelectorAll('#rounds-selector button'),
    scoringButtons: document.querySelectorAll('#scoring-selector button'),
    scoringHint: document.getElementById('scoring-hint'),

    btnStartGame: document.getElementById('btn-start-game'),
    btnOpenOnline: document.getElementById('btn-open-online'),
    btnOpenSettings: document.getElementById('btn-open-settings'),

    hudModeName: document.getElementById('hud-mode-name'),
    hudRoundLabel: document.getElementById('hud-round-label'),
    hudScoringLabel: document.getElementById('hud-scoring-label'),
    hudOnlineTag: document.getElementById('hud-online-tag'),
    turnBanner: document.getElementById('turn-banner'),
    btnQuickChat: document.getElementById('btn-quick-chat'),
    quickChatMenu: document.getElementById('quick-chat-menu'),
    quickChatButtons: document.querySelectorAll('#quick-chat-menu button'),
    btnInGameSettings: document.getElementById('btn-in-game-settings'),
    btnMenu: document.getElementById('btn-menu'),

    seat0: document.getElementById('seat-0'),
    seat1: document.getElementById('seat-1'),
    seat2: document.getElementById('seat-2'),

    deckStack: document.getElementById('deck-stack'),
    deckCount: document.getElementById('deck-count'),
    drawnPreviewSlot: document.getElementById('drawn-preview-slot'),
    fieldArea: document.getElementById('field-area'),
    tableCallout: document.getElementById('table-callout'),
    animLayer: document.getElementById('anim-layer'),

    // Oya-gime Modal
    oyaModal: document.getElementById('oya-modal'),
    oyaInstruction: document.getElementById('oya-instruction'),
    oyaDeckRow: document.getElementById('oya-deck-row'),
    oyaResultsRow: document.getElementById('oya-results-row'),
    oyaVerdict: document.getElementById('oya-verdict'),
    btnOyaConfirm: document.getElementById('btn-oya-confirm'),
    btnOyaRedraw: document.getElementById('btn-oya-redraw'),

    // Online Lobby Modal
    onlineModal: document.getElementById('online-modal'),
    btnCloseOnline: document.getElementById('btn-close-online'),
    onlineTabs: document.querySelectorAll('.online-tab'),
    onlineHostPane: document.getElementById('online-host-pane'),
    onlineJoinPane: document.getElementById('online-join-pane'),
    onlineModeButtons: document.querySelectorAll('#online-mode-selector button'),
    onlineServerButtons: document.querySelectorAll('#online-server-selector button'),
    onlineAiFillButtons: document.querySelectorAll('#online-aifill-selector button'),
    hostLinkLabel: document.getElementById('host-link-label'),
    hostTunnelTip: document.getElementById('host-tunnel-tip'),
    hostSetupFields: document.getElementById('host-setup-fields'),
    inputHostName: document.getElementById('input-host-name'),
    btnCreateRoom: document.getElementById('btn-create-room'),
    hostRoomInfo: document.getElementById('host-room-info'),
    hostRoomModeTag: document.getElementById('host-room-mode-tag'),
    hostRoomCode: document.getElementById('host-room-code'),
    hostRoster: document.getElementById('host-roster'),
    hostLanUrl: document.getElementById('host-lan-url'),
    btnCopyLanUrl: document.getElementById('btn-copy-lan-url'),
    hostPortCode: document.getElementById('host-port-code'),
    hostTunnelRoom: document.getElementById('host-tunnel-room'),
    hostWaitStatus: document.getElementById('host-wait-status'),
    btnHostStartAiFill: document.getElementById('btn-host-start-ai-fill'),
    btnCancelRoom: document.getElementById('btn-cancel-room'),
    inputGuestName: document.getElementById('input-guest-name'),
    inputServerUrl: document.getElementById('input-server-url'),
    inputRoomCode: document.getElementById('input-room-code'),
    joinErrorMsg: document.getElementById('join-error-msg'),
    btnJoinRoom: document.getElementById('btn-join-room'),

    // Koi-Koi Decision Modal
    koikoiModal: document.getElementById('koikoi-modal'),
    koikoiYakuList: document.getElementById('koikoi-yaku-list'),
    koikoiTotalRow: document.getElementById('koikoi-total-row'),
    btnCallKoikoi: document.getElementById('btn-call-koikoi'),
    btnCallShobu: document.getElementById('btn-call-shobu'),
    btnKoikoiPeek: document.getElementById('btn-koikoi-peek'),
    koikoiPeekBar: document.getElementById('koikoi-peek-bar'),
    btnKoikoiReturn: document.getElementById('btn-koikoi-return'),

    // Settlement Modal
    settlementModal: document.getElementById('settlement-modal'),
    settlementTitle: document.getElementById('settlement-title'),
    settlementSubtitle: document.getElementById('settlement-subtitle'),
    settlementBody: document.getElementById('settlement-body'),
    settlementWaitHost: document.getElementById('settlement-wait-host'),
    btnNextRound: document.getElementById('btn-next-round'),
    btnReturnMenu: document.getElementById('btn-return-menu'),

    // Unified Settings Modal
    settingsModal: document.getElementById('settings-modal'),
    btnCloseSettings: document.getElementById('btn-close-settings'),
    settingsTabs: document.querySelectorAll('.settings-tab'),
    stabGeneral: document.getElementById('stab-general'),
    stabRulesCfg: document.getElementById('stab-rules_cfg'),
    stabGuide: document.getElementById('stab-guide'),
    stabMonths: document.getElementById('stab-months'),
    stabStats: document.getElementById('stab-stats'),
    statsContent: document.getElementById('stats-content'),
    btnResetStats: document.getElementById('btn-reset-stats'),
    stabAchievements: document.getElementById('stab-achievements'),
    achievementsContent: document.getElementById('achievements-content'),
    btnResetAchievements: document.getElementById('btn-reset-achievements'),
    achievementToastStack: document.getElementById('achievement-toast-stack'),
    stabTutorial: document.getElementById('stab-tutorial'),
    tutorialContent: document.getElementById('tutorial-content'),
    stabAbout: document.getElementById('stab-about'),
    themeButtons: document.querySelectorAll('#theme-selector button'),
    cardFaceButtons: document.querySelectorAll('#card-face-selector button'),
    deckColorButtons: document.querySelectorAll('#deck-color-selector button'),
    highlightButtons: document.querySelectorAll('#highlight-selector button'),
    randomFlipButtons: document.querySelectorAll('#random-flip-selector button'),
    soundButtons: document.querySelectorAll('#sound-selector button'),
    bgmButtons: document.querySelectorAll('#bgm-selector button'),
    orientationPrefRow: document.getElementById('orientation-pref-row'),
    orientationButtons: document.querySelectorAll('#orientation-selector button'),
    handLayoutButtons: document.querySelectorAll('#hand-layout-selector button'),
    orientationConfirmModal: document.getElementById('orientation-confirm-modal'),
    orientationConfirmDesc: document.getElementById('orientation-confirm-desc'),
    btnOrientRevert: document.getElementById('btn-orient-revert'),
    btnOrientConfirm: document.getElementById('btn-orient-confirm'),
    inputCustomBg: document.getElementById('input-custom-bg'),
    btnImportBg: document.getElementById('btn-import-bg'),
    btnClearBg: document.getElementById('btn-clear-bg'),
    customBgStatus: document.getElementById('custom-bg-status'),
    inputCustomBack: document.getElementById('input-custom-back'),
    btnImportBack: document.getElementById('btn-import-back'),
    btnClearBack: document.getElementById('btn-clear-back'),
    customBackStatus: document.getElementById('custom-back-status'),
    exitConfirmModal: document.getElementById('exit-confirm-modal'),
    btnExitCancel: document.getElementById('btn-exit-cancel'),
    btnExitConfirm: document.getElementById('btn-exit-confirm'),
    rulesCfgNote: document.getElementById('rules-cfg-note'),
    rulesCfgFooter: document.getElementById('rules-cfg-footer'),
    ruleCheckboxes: document.querySelectorAll('#stab-rules_cfg input[data-rule]'),
    ruleSelectGroups: document.querySelectorAll('#stab-rules_cfg [data-rule-select]'),
    btnResetSettings: document.getElementById('btn-reset-settings'),
    guideSubtabs: document.querySelectorAll('.guide-subtab'),
    guideContent: document.getElementById('guide-content'),
    monthsContent: document.getElementById('months-content')
  };

  // =========================================================================
  // Persistent Yaku Achievement & Match Statistics
  // =========================================================================
  const STATS_STORAGE_KEY = 'hanafuda_stats_v1';

  const KOIKOI_STAT_CATALOG = [
    { id: 'goko', name: '五光', pts: '10文' },
    { id: 'shiko', name: '四光', pts: '8文' },
    { id: 'ameshiko', name: '雨四光', pts: '7文' },
    { id: 'sanko', name: '三光', pts: '5文' },
    { id: 'amesanko', name: '雨三光', pts: '4文' },
    { id: 'hanami', name: '花见酒', pts: '5文' },
    { id: 'tsukimi', name: '月见酒', pts: '5文' },
    { id: 'inoshikacho', name: '猪鹿蝶', pts: '5文+' },
    { id: 'akatan', name: '赤短', pts: '5文+' },
    { id: 'aotan', name: '青短', pts: '5文+' },
    { id: 'tane', name: '种（5张起）', pts: '1文+' },
    { id: 'tanzaku', name: '短册（5张起）', pts: '1文+' },
    { id: 'kasu', name: '素（10张起）', pts: '1文+' },
    { id: 'teshi', name: '手四（配牌役）', pts: '6文' },
    { id: 'kuttsuki', name: '四对（配牌役）', pts: '6文' }
  ];

  const HANA_STAT_CATALOG = [
    { id: 'goko', name: '五光', pts: '+200' },
    { id: 'shiko', name: '四光', pts: '+100' },
    { id: 'ameshiko', name: '雨四光', pts: '+80' },
    { id: 'matsukiribozu', name: '松桐坊主', pts: '+60' },
    { id: 'omotesugawara', name: '表菅原', pts: '+60' },
    { id: 'nanatan', name: '七短', pts: '+60' },
    { id: 'rokutan', name: '六短', pts: '+30' },
    { id: 'akatan', name: '赤短', pts: '+40' },
    { id: 'aotan', name: '青短', pts: '+40' },
    { id: 'inoshikacho', name: '猪鹿蝶', pts: '+40' },
    { id: 'hanami', name: '花见酒', pts: '+30' },
    { id: 'tsukimi', name: '月见酒', pts: '+30' },
    { id: 'kusatan', name: '草短', pts: '+20' },
    { id: 'fujishima', name: '藤岛', pts: '+20' },
    { id: 'kirishima', name: '桐岛', pts: '+20' },
    { id: 'ameshima', name: '雨岛', pts: '+20' }
  ];

  const MUSHI_STAT_CATALOG = [
    { id: 'mushi_goko', name: '五光', pts: '+30' },
    { id: 'mushi_sanko', name: '三光（表菅原）', pts: '+25' },
    { id: 'mushi_fuji', name: '藤岛', pts: '+10' },
    { id: 'mushi_kiri', name: '桐岛', pts: '+10' }
  ];

  const ROP_STAT_CATALOG = [
    { id: 'rop_shiko', name: '四光（一击必杀）', pts: '直胜' },
    { id: 'rop_nanatan', name: '七短（一击必杀）', pts: '直胜' },
    { id: 'rop_isc', name: '猪鹿蝶', pts: '+300' },
    { id: 'rop_teppo', name: '铁炮', pts: '+300' },
    { id: 'rop_amezoro', name: '雨岛', pts: '+200' },
    { id: 'rop_kosan', name: '小三（赤短）', pts: '+150' },
    { id: 'rop_matsukiri', name: '松桐坊主', pts: '+150' },
    { id: 'rop_daisan', name: '大三（表菅原）', pts: '+100' },
    { id: 'rop_aotan', name: '青短', pts: '+100' },
    { id: 'rop_kusatan', name: '草短', pts: '+100' },
    { id: 'rop_hanami', name: '花见酒', pts: '+100' },
    { id: 'rop_tsukimi', name: '月见酒', pts: '+100' },
    { id: 'rop_shima', name: '各月岛（シマ）', pts: '+50' }
  ];

  function createEmptyStats() {
    return {
      koikoiRounds: 0,
      koikoiWins: 0,
      koikoiBestPts: 0,
      koikoiCalls: 0,
      koikoiCounterWins: 0,
      hanaRounds: 0,
      hanaTops: 0,
      hanaBestDelta: 0,
      mushiRounds: 0,
      mushiWins: 0,
      mushiBestDelta: 0,
      ropRounds: 0,
      ropWins: 0,
      ropIchikoro: 0,
      ropBestDiff: 0,
      koikoiYaku: {},
      hanaYaku: {},
      mushiYaku: {},
      ropYaku: {}
    };
  }

  function loadStats() {
    try {
      const raw = localStorage.getItem(STATS_STORAGE_KEY);
      if (!raw) return createEmptyStats();
      const parsed = JSON.parse(raw);
      const base = createEmptyStats();
      Object.keys(base).forEach(function (k) {
        if (typeof base[k] === 'number' && typeof parsed[k] === 'number') base[k] = parsed[k];
      });
      if (parsed.koikoiYaku && typeof parsed.koikoiYaku === 'object') base.koikoiYaku = parsed.koikoiYaku;
      if (parsed.hanaYaku && typeof parsed.hanaYaku === 'object') base.hanaYaku = parsed.hanaYaku;
      if (parsed.mushiYaku && typeof parsed.mushiYaku === 'object') base.mushiYaku = parsed.mushiYaku;
      if (parsed.ropYaku && typeof parsed.ropYaku === 'object') base.ropYaku = parsed.ropYaku;
      return base;
    } catch (e) {
      return createEmptyStats();
    }
  }

  let playerStats = loadStats();
  let lastRecordedRoundKey = '';

  // =========================================================================
  // Persistent Achievement System (20 Rare Feats + Bottom-Right Toast Popups)
  // =========================================================================
  const ACH_STORAGE_KEY = 'hanafuda_achievements_v1';
  const ACHIEVEMENTS_CATALOG = [
    { id: 'first_win', name: '初阵告捷', desc: '在任意花札模式中赢得首局胜利', tier: 'bronze', icon: '🎴' },
    { id: 'all_modes_win', name: '花札通', desc: '在来来、花合、虫花札、六百间四种规则下均取得过胜利', tier: 'gold', icon: '👑' },

    { id: 'koi_goko', name: '五光临门', desc: '在来来中凑齐五张光札达成「五光」', tier: 'gold', icon: '✨' },
    { id: 'koi_shiko', name: '四光映月', desc: '在来来中达成「四光」或「雨四光」', tier: 'silver', icon: '🌕' },
    { id: 'koi_aka_ao', name: '赤青双绝', desc: '在来来单局中同时集齐「赤短」与「青短」', tier: 'gold', icon: '🎋' },
    { id: 'koi_double_sake', name: '花月同醉', desc: '在来来单局中同时达成「花见酒」与「月见酒」', tier: 'silver', icon: '🍶' },
    { id: 'koi_inoshikacho', name: '山林三杰', desc: '在来来中达成「猪鹿蝶」', tier: 'bronze', icon: '🦋' },
    { id: 'koi_opening', name: '天胡开局', desc: '在来来中起手触发「手四」或「四对」配牌役', tier: 'gold', icon: '⚡' },
    { id: 'koi_counter', name: '绝地反杀', desc: '在对手喊「こいこい」后成功反杀结算', tier: 'silver', icon: '⚔️' },
    { id: 'koi_big_score', name: '满贯豪胜', desc: '来来单局结算得分达到 20 文及以上', tier: 'gold', icon: '🔥' },

    { id: 'hana_goko', name: '花合五光', desc: '在花合中达成「五光」（+200点）', tier: 'gold', icon: '🌟' },
    { id: 'hana_matsukiri_omote', name: '名门双璧', desc: '在花合中达成「松桐坊主」或「表菅原」', tier: 'silver', icon: '🏯' },
    { id: 'hana_nanatan', name: '七短锦带', desc: '在花合中集齐 7 张短册达成「七短」', tier: 'silver', icon: '🎀' },
    { id: 'hana_ameshima', name: '雨岛降临', desc: '在花合中集齐 11 月全 4 张达成「雨岛 / 雨流」', tier: 'gold', icon: '☔' },

    { id: 'mushi_goko', name: '虫花五光', desc: '在虫花札中达成「五光」（+30点）', tier: 'gold', icon: '🐞' },
    { id: 'mushi_sanko', name: '大阪表菅原', desc: '在虫花札中达成「三光（表菅原）」', tier: 'silver', icon: '🌸' },

    { id: 'rop_ichikoro', name: '一击必杀', desc: '在六百间中达成四光或七短触发「イチコロ」瞬间绝杀', tier: 'gold', icon: '💥' },
    { id: 'rop_teppo', name: '铁炮轰鸣', desc: '在六百间中达成「铁炮」（樱上幕+芒上月+菊上杯）', tier: 'silver', icon: '🎯' },
    { id: 'rop_fuke', name: '吹消脱身', desc: '在六百间中触发「吹消（フケ）」令本局无胜负', tier: 'silver', icon: '💨' },
    { id: 'rop_600', name: '六百间霸主', desc: '在六百间中累计达到 600 点赢得整场胜利', tier: 'bronze', icon: '🏆' }
  ];

  function loadAchievements() {
    try {
      const raw = localStorage.getItem(ACH_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  let unlockedAchievements = loadAchievements();

  function saveAchievements() {
    try { localStorage.setItem(ACH_STORAGE_KEY, JSON.stringify(unlockedAchievements)); } catch (e) {}
  }

  function formatTodayDate() {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '/' + mm + '/' + dd;
  }

  function showAchievementToast(item, delayMs) {
    if (!dom.achievementToastStack || !item) return;
    setTimeout(function () {
      const toast = document.createElement('div');
      toast.className = 'ach-toast tier-' + (item.tier || 'bronze');
      toast.innerHTML =
        '<div class="ach-toast-icon">' + item.icon + '</div>'
        + '<div class="ach-toast-body">'
        + '<span class="ach-toast-kicker">成就解锁</span>'
        + '<strong class="ach-toast-title">' + item.name + '</strong>'
        + '<span class="ach-toast-desc">' + item.desc + '</span>'
        + '</div>';
      dom.achievementToastStack.appendChild(toast);
      requestAnimationFrame(function () {
        toast.classList.add('show');
      });
      setTimeout(function () {
        toast.classList.remove('show');
        setTimeout(function () {
          if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 360);
      }, 4500);
    }, delayMs || 0);
  }

  function unlockAchievements(candidateIds) {
    const newlyUnlocked = [];
    const today = formatTodayDate();
    (candidateIds || []).forEach(function (id) {
      if (!id || unlockedAchievements[id]) return;
      const item = ACHIEVEMENTS_CATALOG.find(function (a) { return a.id === id; });
      if (!item) return;
      unlockedAchievements[id] = today;
      newlyUnlocked.push(item);
    });
    if (newlyUnlocked.length > 0) {
      saveAchievements();
      newlyUnlocked.forEach(function (item, idx) {
        showAchievementToast(item, idx * 380);
      });
    }
  }

  function checkAchievementsForRound(info, mySeat) {
    const toUnlock = [];
    const s = playerStats;

    if (info.kind === 'koikoi' && info.winnerId === mySeat) {
      toUnlock.push('first_win');
      const ids = info.yakuIds || [];
      if (ids.indexOf('goko') >= 0) toUnlock.push('koi_goko');
      if (ids.indexOf('shiko') >= 0 || ids.indexOf('ameshiko') >= 0) toUnlock.push('koi_shiko');
      if (ids.indexOf('akatan') >= 0 && ids.indexOf('aotan') >= 0) toUnlock.push('koi_aka_ao');
      if (ids.indexOf('hanami') >= 0 && ids.indexOf('tsukimi') >= 0) toUnlock.push('koi_double_sake');
      if (ids.indexOf('inoshikacho') >= 0) toUnlock.push('koi_inoshikacho');
      if (ids.indexOf('teshi') >= 0 || ids.indexOf('kuttsuki') >= 0) toUnlock.push('koi_opening');
      if (info.counterKoi) toUnlock.push('koi_counter');
      if ((info.finalPoints || 0) >= 20) toUnlock.push('koi_big_score');
    } else if (info.kind === 'hanaawase' && info.rows) {
      const myRow = info.rows.find(function (r) { return r.id === mySeat; });
      if (info.bestPid === mySeat) toUnlock.push('first_win');
      if (myRow) {
        const ids = myRow.yakuIds || [];
        if (ids.indexOf('goko') >= 0) toUnlock.push('hana_goko');
        if (ids.indexOf('matsukiribozu') >= 0 || ids.indexOf('omotesugawara') >= 0) toUnlock.push('hana_matsukiri_omote');
        if (ids.indexOf('nanatan') >= 0) toUnlock.push('hana_nanatan');
        if (ids.indexOf('ameshima') >= 0 || info.rainHolder === mySeat) toUnlock.push('hana_ameshima');
      }
    } else if (info.kind === 'mushi' && info.rows) {
      const myRow = info.rows.find(function (r) { return r.id === mySeat; });
      if (myRow) {
        if (myRow.totalDelta > 0) toUnlock.push('first_win');
        const ids = myRow.yakuIds || [];
        if (ids.indexOf('mushi_goko') >= 0) toUnlock.push('mushi_goko');
        if (ids.indexOf('mushi_sanko') >= 0) toUnlock.push('mushi_sanko');
      }
    } else if (info.kind === 'roppyakken' && info.rows) {
      const myRow = info.rows.find(function (r) { return r.id === mySeat; });
      if (info.fukeHolder === mySeat) toUnlock.push('rop_fuke');
      if (info.ichikoroHolder === mySeat) toUnlock.push('rop_ichikoro', 'first_win');
      if (myRow) {
        if (myRow.delta > 0) toUnlock.push('first_win');
        if (myRow.score >= 600) toUnlock.push('rop_600');
        const ids = myRow.yakuIds || [];
        if (ids.indexOf('rop_teppo') >= 0) toUnlock.push('rop_teppo');
      }
    }

    if (s.koikoiWins > 0 && s.hanaTops > 0 && s.mushiWins > 0 && s.ropWins > 0) {
      toUnlock.push('all_modes_win');
    }

    unlockAchievements(toUnlock);
  }

  function saveStats() {
    try { localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(playerStats)); } catch (e) {}
  }

  function recordLocalKoiKoiCall() {
    playerStats.koikoiCalls += 1;
    saveStats();
  }

  function expandKoiKoiYakuIds(yakuList) {
    const ids = [];
    (yakuList || []).forEach(function (y) {
      if (!y || !y.id) return;
      if (y.id === 'aka_ao_tan') {
        ids.push('akatan', 'aotan');
      } else {
        ids.push(y.id);
      }
    });
    return ids;
  }

  function recordRoundStats(info) {
    if (!info || !info.roundKey || info.roundKey === lastRecordedRoundKey) return;
    lastRecordedRoundKey = info.roundKey;
    const mySeat = net.role === 'guest' ? net.mySeatId : 0;

    if (info.kind === 'koikoi') {
      playerStats.koikoiRounds += 1;
      if (info.winnerId === mySeat) {
        playerStats.koikoiWins += 1;
        if (info.finalPoints && info.finalPoints > playerStats.koikoiBestPts) {
          playerStats.koikoiBestPts = info.finalPoints;
        }
        if (info.counterKoi) playerStats.koikoiCounterWins += 1;
        (info.yakuIds || []).forEach(function (yid) {
          playerStats.koikoiYaku[yid] = (playerStats.koikoiYaku[yid] || 0) + 1;
        });
      }
      saveStats();
    } else if (info.kind === 'hanaawase' && info.rows) {
      playerStats.hanaRounds += 1;
      const myRow = info.rows.find(function (r) { return r.id === mySeat; });
      if (myRow) {
        if (info.bestPid === mySeat) playerStats.hanaTops += 1;
        if (myRow.totalDelta > playerStats.hanaBestDelta) playerStats.hanaBestDelta = myRow.totalDelta;
        (myRow.yakuIds || []).forEach(function (yid) {
          playerStats.hanaYaku[yid] = (playerStats.hanaYaku[yid] || 0) + 1;
        });
      }
      saveStats();
    } else if (info.kind === 'mushi' && info.rows) {
      playerStats.mushiRounds += 1;
      const myRow = info.rows.find(function (r) { return r.id === mySeat; });
      if (myRow) {
        if (myRow.totalDelta > 0) playerStats.mushiWins += 1;
        if (myRow.totalDelta > playerStats.mushiBestDelta) playerStats.mushiBestDelta = myRow.totalDelta;
        (myRow.yakuIds || []).forEach(function (yid) {
          playerStats.mushiYaku[yid] = (playerStats.mushiYaku[yid] || 0) + 1;
        });
      }
      saveStats();
    } else if (info.kind === 'roppyakken' && info.rows) {
      playerStats.ropRounds += 1;
      const myRow = info.rows.find(function (r) { return r.id === mySeat; });
      if (myRow) {
        if (myRow.delta > 0) playerStats.ropWins += 1;
        if (info.ichikoroHolder === mySeat) playerStats.ropIchikoro += 1;
        if (myRow.delta > playerStats.ropBestDiff) playerStats.ropBestDiff = myRow.delta;
        (myRow.yakuIds || []).forEach(function (yid) {
          const normId = yid.indexOf('rop_shima_') === 0 ? 'rop_shima' : yid;
          playerStats.ropYaku[normId] = (playerStats.ropYaku[normId] || 0) + 1;
        });
      }
      saveStats();
    }
    checkAchievementsForRound(info, mySeat);
  }

  // =========================================================================
  // Persistent Settings & Core State
  // =========================================================================
  function loadSettings() {
    const fallback = {
      mode: 'koikoi',
      totalRounds: 6,
      scoringMode: 'accumulate',
      tableTheme: 'felt',
      cardFaceStyle: 'classic', // 'classic' | 'bnf1902'
      deckColorMode: 'alternate', // 'alternate' | 'red' | 'black'
      handLayout: 'single', // 'single' | 'grid44' (portrait mobile)
      highlightPlayable: false,
      randomFlipCards: false,
      soundEnabled: true,
      bgmEnabled: false,
      rules: Rules.mergeRuleOpts()
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
        || localStorage.getItem('hanafuda_desktop_settings_v2')
        || localStorage.getItem('hanafuda_desktop_settings_v1');
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        mode: VALID_MODES.indexOf(parsed.mode) >= 0 ? parsed.mode : 'koikoi',
        totalRounds: [3, 6, 12].indexOf(parsed.totalRounds) >= 0 ? parsed.totalRounds : 6,
        scoringMode: parsed.scoringMode === 'chips' ? 'chips' : 'accumulate',
        tableTheme: ['felt', 'tatami', 'lacquer', 'indigo'].indexOf(parsed.tableTheme) >= 0 ? parsed.tableTheme : 'felt',
        cardFaceStyle: parsed.cardFaceStyle === 'bnf1902' ? 'bnf1902' : 'classic',
        deckColorMode: ['alternate', 'red', 'black'].indexOf(parsed.deckColorMode) >= 0 ? parsed.deckColorMode : 'alternate',
        handLayout: parsed.handLayout === 'grid44' ? 'grid44' : 'single',
        highlightPlayable: Boolean(parsed.highlightPlayable),
        randomFlipCards: Boolean(parsed.randomFlipCards),
        soundEnabled: parsed.soundEnabled !== false,
        bgmEnabled: Boolean(parsed.bgmEnabled),
        rules: Rules.mergeRuleOpts(parsed.rules)
      };
    } catch (e) {
      return fallback;
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        mode: state.mode,
        totalRounds: state.totalRounds,
        scoringMode: state.scoringMode,
        tableTheme: state.tableTheme,
        cardFaceStyle: state.cardFaceStyle,
        deckColorMode: state.deckColorMode,
        handLayout: state.handLayout,
        highlightPlayable: state.highlightPlayable,
        randomFlipCards: state.randomFlipCards,
        soundEnabled: state.soundEnabled,
        bgmEnabled: state.bgmEnabled,
        rules: state.ruleOpts
      }));
    } catch (e) {}
  }

  const initial = loadSettings();

  const state = {
    mode: initial.mode,
    totalRounds: initial.totalRounds,
    scoringMode: initial.scoringMode,
    tableTheme: initial.tableTheme,
    cardFaceStyle: initial.cardFaceStyle,
    deckColorMode: initial.deckColorMode,
    handLayout: initial.handLayout,
    highlightPlayable: initial.highlightPlayable,
    randomFlipCards: initial.randomFlipCards,
    soundEnabled: initial.soundEnabled,
    bgmEnabled: initial.bgmEnabled,
    ruleOpts: initial.rules,

    currentRound: 1,
    oya: 0,
    currentPlayer: 0,
    phase: 'IDLE',
    sessionToken: 0,
    matchEndedEarly: false,

    players: [],
    fieldSlots: [],
    deck: [],

    pendingHandCard: null,
    pendingDrawnCard: null,
    matchingTargets: [],
    highlightedIds: [],
    hiddenFieldCardIds: [],
    previewInfo: null,
    turnBannerText: '',
    turnBannerIsAction: false,
    lastKoiKoiCaller: null,

    // Oya-gime
    oyaPool: [],
    oyaPicks: {},
    oyaResolved: false,
    oyaTie: false,
    oyaWinnerId: null,

    // Online Host sync metadata
    lastCalloutSeq: 0,
    lastCalloutText: '',
    lastSoundSeq: 0,
    lastSoundType: '',
    lastChatSeq: 0,
    lastChatSeatId: -1,
    lastChatText: '',
    lastAnimSeq: 0,
    lastAnimEvent: null,
    guestKoiKoiModal: null, // { seatId, yakuList, finalPoints, bonuses } | null
    lastSettlement: null
  };

  const net = {
    role: 'offline',          // 'offline' | 'host' | 'guest'
    onlineMode: initial.mode, // 'koikoi' | 'hanaawase'
    allowAiFillOption: true,
    serverMode: 'public', // 'public' (Cloudflare relay) | 'local' (PC LAN server)
    serverBase: '',
    useWebSocket: false,
    ws: null,
    wsPingTimer: null,
    wsReconnectTimer: null,
    roomId: '',
    token: '',
    mySeatId: 0,
    hostName: '房主',
    guestSeats: [],           // Host-side latest guest list from /api/room/host_poll
    matchStarted: false,
    pollTimer: null,
    lastActionId: 0,
    lastGuestSeq: 0,
    lastPlayedSoundSeq: 0,
    lastShownCalloutSeq: 0,
    lastShownChatSeq: 0,
    lastPlayedAnimSeq: 0,
    guestPendingHandCard: null,
    guestMatchingTargets: [],
    guestLatestSnapshot: null
  };

  function delay(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function isAlive(token) {
    return token === state.sessionToken;
  }

  function areAllKasu(cards) {
    return cards.length > 0 && cards.every(function (c) { return c.type === 'kasu'; });
  }

  function getAllCapturedCards() {
    let all = [];
    state.players.forEach(function (p) { all = all.concat(p.captured); });
    return all;
  }

  function triggerSound(type) {
    if (type === 'slap') Audio.playSlap();
    else if (type === 'flip') Audio.playFlip();
    else if (type === 'clapper') Audio.playClapper();

    if (net.role === 'host') {
      state.lastSoundSeq += 1;
      state.lastSoundType = type;
    }
  }

  // =========================================================================
  // Non-Rule Preferences (Live-Editable Anytime — Single, Host, AND Guest!)
  // =========================================================================
  const CUSTOM_BG_KEY = 'hanafuda_custom_bg_v1';

  function applyCustomBgFromStorage() {
    let dataUrl = '';
    try { dataUrl = localStorage.getItem(CUSTOM_BG_KEY) || ''; } catch (e) {}
    if (dataUrl) {
      document.body.classList.add('has-custom-bg');
      document.body.style.backgroundImage =
        'linear-gradient(rgba(8, 14, 11, 0.48), rgba(8, 14, 11, 0.56)), url("' + dataUrl + '")';
    } else {
      document.body.classList.remove('has-custom-bg');
      document.body.style.backgroundImage = '';
    }
    if (dom.customBgStatus) {
      dom.customBgStatus.textContent = dataUrl ? '已启用自定义背景图' : '未导入（使用上方内置桌面纹理）';
    }
    if (dom.btnClearBg) {
      dom.btnClearBg.classList.toggle('hidden', !dataUrl);
    }
  }

  function syncCustomBackUI() {
    const hasCustom = Cards.hasCustomBack && Cards.hasCustomBack();
    if (dom.customBackStatus) {
      dom.customBackStatus.textContent = hasCustom ? '已启用自定义牌背图' : '未导入（使用默认纯色红/黑牌背）';
    }
    if (dom.btnClearBack) {
      dom.btnClearBack.classList.toggle('hidden', !hasCustom);
    }
  }

  function compressImageFile(file, maxW, maxH, quality, onDone) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      const img = new Image();
      img.onload = function () {
        let w = img.width;
        let h = img.height;
        const ratio = Math.min(maxW / w, maxH / h, 1);
        w = Math.max(1, Math.round(w * ratio));
        h = Math.max(1, Math.round(h * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const c2d = canvas.getContext('2d');
        c2d.drawImage(img, 0, 0, w, h);
        try {
          onDone(canvas.toDataURL('image/jpeg', quality || 0.84));
        } catch (err) {
          alert('导入图片失败：' + err.message);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function applyTheme(theme) {
    state.tableTheme = ['felt', 'tatami', 'lacquer', 'indigo'].indexOf(theme) >= 0 ? theme : 'felt';
    document.body.dataset.theme = state.tableTheme;
    dom.themeButtons.forEach(function (b) {
      b.classList.toggle('selected', b.dataset.theme === state.tableTheme);
    });
    saveSettings();
  }

  function computeActiveDeckColor() {
    if (state.deckColorMode === 'red') return 'red';
    if (state.deckColorMode === 'black') return 'black';
    // 红黑交替：单数局红背（赤裏），双数局黑背（黒裏）
    return (state.currentRound % 2 === 1) ? 'red' : 'black';
  }

  function applyCardFaceStyle(style) {
    if (style && ['classic', 'bnf1902'].indexOf(style) >= 0) {
      state.cardFaceStyle = style;
      saveSettings();
    }
    document.body.dataset.cardFace = state.cardFaceStyle === 'bnf1902' ? 'bnf1902' : 'classic';
    if (global.HanafudaCards && typeof global.HanafudaCards.refreshDeckImages === 'function') {
      global.HanafudaCards.refreshDeckImages();
    }
    if (dom.cardFaceButtons) {
      dom.cardFaceButtons.forEach(function (b) {
        b.classList.toggle('selected', b.dataset.cardface === state.cardFaceStyle);
      });
    }
  }

  function applyHandLayout(layout) {
    if (layout && ['single', 'grid44'].indexOf(layout) >= 0) {
      state.handLayout = layout;
      saveSettings();
    }
    document.body.dataset.handLayout = state.handLayout === 'grid44' ? 'grid44' : 'single';
    if (dom.handLayoutButtons) {
      dom.handLayoutButtons.forEach(function (b) {
        b.classList.toggle('selected', b.dataset.handlayout === state.handLayout);
      });
    }
  }

  function applyDeckColor(mode) {
    if (mode && ['alternate', 'red', 'black'].indexOf(mode) >= 0) {
      state.deckColorMode = mode;
      saveSettings();
    }
    const activeColor = computeActiveDeckColor();
    document.body.dataset.deckColor = activeColor;
    if (global.HanafudaCards && typeof global.HanafudaCards.refreshDeckImages === 'function') {
      global.HanafudaCards.refreshDeckImages(activeColor);
    }
    dom.deckColorButtons.forEach(function (b) {
      b.classList.toggle('selected', b.dataset.deckcolor === state.deckColorMode);
    });
    if (dom.handLayoutButtons) {
      dom.handLayoutButtons.forEach(function (b) {
        b.classList.toggle('selected', b.dataset.handlayout === state.handLayout);
      });
    }
  }

  function applyRandomFlip(enabled) {
    state.randomFlipCards = Boolean(enabled);
    document.body.dataset.randomFlip = state.randomFlipCards ? 'on' : 'off';
    if (dom.randomFlipButtons) {
      dom.randomFlipButtons.forEach(function (b) {
        b.classList.toggle('selected', (b.dataset.randflip === 'on') === state.randomFlipCards);
      });
    }
    saveSettings();
  }

  function applyHighlight(enabled) {
    state.highlightPlayable = Boolean(enabled);
    dom.highlightButtons.forEach(function (b) {
      b.classList.toggle('selected', (b.dataset.highlight === 'on') === state.highlightPlayable);
    });
    if (dom.randomFlipButtons) {
      dom.randomFlipButtons.forEach(function (b) {
        b.classList.toggle('selected', (b.dataset.randflip === 'on') === state.randomFlipCards);
      });
    }
    saveSettings();

    // Immediately reflect on live tabletop (offline, Host, OR Guest!)
    if (!dom.gameTable.classList.contains('hidden')) {
      if (net.role === 'guest' && net.guestLatestSnapshot) {
        renderGuestSnapshot(net.guestLatestSnapshot);
      } else if (state.players.length > 0) {
        renderSeats();
      }
    }
  }

  function applySound(enabled) {
    state.soundEnabled = Boolean(enabled);
    if (Audio.isEnabled() !== state.soundEnabled) {
      Audio.toggle();
    }
    dom.soundButtons.forEach(function (b) {
      b.classList.toggle('selected', (b.dataset.sound === 'on') === state.soundEnabled);
    });
    saveSettings();
  }

  function applyBgm(on) {
    state.bgmEnabled = Boolean(on);
    if (Audio.setBgmEnabled) Audio.setBgmEnabled(state.bgmEnabled);
    if (dom.bgmButtons) {
      dom.bgmButtons.forEach(function (b) {
        b.classList.toggle('selected', (b.dataset.bgm === 'on') === state.bgmEnabled);
      });
    }
    saveSettings();
  }

  const chatBubbleTimers = {};
  function showSeatChatBubble(domSeatIdx, text) {
    const el = document.getElementById('chat-bubble-' + domSeatIdx);
    if (!el || !text) return;
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(chatBubbleTimers[domSeatIdx]);
    chatBubbleTimers[domSeatIdx] = setTimeout(function () {
      el.classList.add('hidden');
    }, 3200);
  }

  function sendQuickChat(phrase) {
    if (!phrase) return;
    if (dom.quickChatMenu) dom.quickChatMenu.classList.add('hidden');
    if (net.role === 'host') {
      state.lastChatSeq += 1;
      state.lastChatSeatId = 0;
      state.lastChatText = phrase;
      showSeatChatBubble(0, phrase);
      pushHostSync();
    } else if (net.role === 'guest') {
      showSeatChatBubble(0, phrase);
      sendGuestAction({ type: 'QUICK_CHAT', text: phrase });
    }
  }

  // =========================================================================
  // Fixed Field Slot Helpers (Capturing never shifts; 3-of-a-month stack)
  // =========================================================================
  function getFieldCardsFromSlots(slots) {
    const list = [];
    (slots || []).forEach(function (slot) {
      if (slot && slot.cards) {
        slot.cards.forEach(function (c) { list.push(c); });
      }
    });
    return list;
  }

  function getFieldCards() {
    return getFieldCardsFromSlots(state.fieldSlots);
  }

  function buildInitialFieldSlots(dealtCards) {
    const byMonth = {};
    dealtCards.forEach(function (c) {
      if (!byMonth[c.month]) byMonth[c.month] = [];
      byMonth[c.month].push(c);
    });

    const packedItems = [];
    const seenTripleMonths = {};
    dealtCards.forEach(function (c) {
      if (byMonth[c.month].length === 3) {
        if (!seenTripleMonths[c.month]) {
          seenTripleMonths[c.month] = true;
          packedItems.push({ cards: byMonth[c.month].slice() });
        }
      } else {
        packedItems.push({ cards: [c] });
      }
    });

    const slots = new Array(12).fill(null);
    const topCount = Math.ceil(packedItems.length / 2);
    for (let i = 0; i < packedItems.length; i++) {
      if (i < topCount) slots[i] = packedItems[i];
      else slots[6 + (i - topCount)] = packedItems[i];
    }
    return slots;
  }

  function placeCardOnField(card) {
    for (let i = 0; i < state.fieldSlots.length; i++) {
      if (state.fieldSlots[i] === null) {
        state.fieldSlots[i] = { cards: [card] };
        return;
      }
    }
    state.fieldSlots.push({ cards: [card] });
  }

  function removeCardsFromField(cardIds) {
    for (let i = 0; i < state.fieldSlots.length; i++) {
      const slot = state.fieldSlots[i];
      if (!slot) continue;
      slot.cards = slot.cards.filter(function (c) {
        return cardIds.indexOf(c.id) < 0;
      });
      if (slot.cards.length === 0) state.fieldSlots[i] = null;
    }
    while (state.fieldSlots.length > 12 && state.fieldSlots[state.fieldSlots.length - 1] === null) {
      state.fieldSlots.pop();
    }
  }

  // =========================================================================
  // Menu Synchronization
  // =========================================================================
  function updateScoringHint() {
    if (state.mode === 'roppyakken') {
      dom.scoringHint.textContent = '六百间固定积分累加：从 0 起步，每局胜者累加双方分差，率先达 600 点（或四光/七短一击必杀）获胜！';
      return;
    }
    if (state.scoringMode === 'accumulate') {
      if (state.mode === 'koikoi') {
        dom.scoringHint.textContent = '积分累加：从 0 文起步，每局胜者累加文数，打完规定局数决胜负。';
      } else if (state.mode === 'mushi') {
        dom.scoringHint.textContent = '积分累加：40张牌（基准115点），每局按牌点与出来役净差累加，先达100点或打满局数胜。';
      } else if (state.mode === 'roppyakken') {
        dom.scoringHint.textContent = '积分累加：每局胜者累加双方分差，率先累计达 600 点（或四光/七短一击必杀）即获胜！';
      } else {
        dom.scoringHint.textContent = '积分累加：从 0 点起步，每局按牌面与出来役净差累加，打完规定局数决胜负。';
      }
    } else {
      if (state.mode === 'koikoi') {
        dom.scoringHint.textContent = '筹码对赌：双方初始各 30 文，败者向胜者支付文数；筹码归零即提前决胜。';
      } else if (state.mode === 'mushi') {
        dom.scoringHint.textContent = '筹码对赌：双方初始各 100 点，每局按基准115点净差划转筹码，归零即提前决胜。';
      } else if (state.mode === 'roppyakken') {
        dom.scoringHint.textContent = '筹码对赌：双方初始各 600 点，每局按分差划转筹码，归零或出四光/七短即提前决胜。';
      } else {
        dom.scoringHint.textContent = '筹码对赌：三家初始各 300 点，每局直接划转盈亏；任一家归零即提前决胜。';
      }
    }
  }

  function syncMenuUI() {
    dom.modeCards.forEach(function (b) {
      b.classList.toggle('selected', b.dataset.mode === state.mode);
    });
    if (dom.btnOtherModesToggle && dom.otherModesToggleLabel) {
      const isOther = state.mode === 'mushi' || state.mode === 'roppyakken';
      dom.btnOtherModesToggle.classList.toggle('has-selected', isOther);
      dom.otherModesToggleLabel.textContent = isOther
        ? ('其他规则 · ' + (MODE_LABELS[state.mode] || ''))
        : '其他规则（虫花札 · 六百间）';
    }
    dom.roundButtons.forEach(function (b) {
      b.classList.toggle('selected', parseInt(b.dataset.rounds, 10) === state.totalRounds);
      b.disabled = state.mode === 'roppyakken';
    });
    const roundsGroup = document.getElementById('rounds-selector');
    if (roundsGroup) {
      roundsGroup.classList.toggle('is-disabled', state.mode === 'roppyakken');
    }
    dom.scoringButtons.forEach(function (b) {
      const isChipsInRop = state.mode === 'roppyakken' && b.dataset.scoring === 'chips';
      b.disabled = isChipsInRop;
      const effectiveScoring = state.mode === 'roppyakken' ? 'accumulate' : state.scoringMode;
      b.classList.toggle('selected', b.dataset.scoring === effectiveScoring);
    });
    const scoringGroup = document.getElementById('scoring-selector');
    if (scoringGroup) {
      scoringGroup.classList.toggle('is-disabled', state.mode === 'roppyakken');
    }
    dom.onlineModeButtons.forEach(function (b) {
      b.classList.toggle('selected', b.dataset.omode === net.onlineMode);
    });
    applyTheme(state.tableTheme);
    applyCustomBgFromStorage();
    applyDeckColor();
    syncCustomBackUI();
    applySound(state.soundEnabled);
    applyBgm(state.bgmEnabled);
    dom.highlightButtons.forEach(function (b) {
      b.classList.toggle('selected', (b.dataset.highlight === 'on') === state.highlightPlayable);
    });
    if (dom.randomFlipButtons) {
      dom.randomFlipButtons.forEach(function (b) {
        b.classList.toggle('selected', (b.dataset.randflip === 'on') === state.randomFlipCards);
      });
    }
    updateScoringHint();
  }

  // =========================================================================
  // Match Start & Oya-gime (抽牌定庄)
  // =========================================================================
  function createPlayer(id, name, isAI, initialScore) {
    return {
      id: id,
      name: name,
      isAI: isAI,
      score: initialScore,
      hand: [],
      captured: [],
      calledKoiKoi: false,
      achievedYakuMap: {}
    };
  }

  function startMatch(onlineMode, onlineSeatsConfig) {
    state.sessionToken += 1;
    state.currentRound = 1;
    state.matchEndedEarly = false;
    state.guestKoiKoiModal = null;
    state.lastSettlement = null;

    if (onlineMode) {
      state.mode = net.onlineMode;
    }
    if (state.mode === 'roppyakken') {
      state.scoringMode = 'accumulate';
    }

    const startScore = state.scoringMode === 'chips' ? CHIPS_START[state.mode] : 0;

    if (onlineMode && onlineSeatsConfig) {
      state.players = onlineSeatsConfig.map(function (cfg) {
        return createPlayer(cfg.id, cfg.name, cfg.isAI, startScore);
      });
      dom.seat2.classList.toggle('hidden', state.players.length < 3);
      dom.hudModeName.textContent = MODE_LABELS[state.mode] || '来来';
      dom.hudOnlineTag.classList.remove('hidden');
      dom.hudOnlineTag.textContent = '联机 · 房' + net.roomId;
      if (dom.btnQuickChat) dom.btnQuickChat.classList.remove('hidden');
    } else if (state.mode === 'hanaawase') {
      state.players = [
        createPlayer(0, '你', false, startScore),
        createPlayer(1, '东家', true, startScore),
        createPlayer(2, '西家', true, startScore)
      ];
      dom.seat2.classList.remove('hidden');
      dom.hudModeName.textContent = '花合';
      dom.hudOnlineTag.classList.add('hidden');
      if (dom.btnQuickChat) dom.btnQuickChat.classList.add('hidden');
    } else {
      state.players = [
        createPlayer(0, '你', false, startScore),
        createPlayer(1, '对手', true, startScore)
      ];
      dom.seat2.classList.add('hidden');
      dom.hudModeName.textContent = MODE_LABELS[state.mode] || '来来';
      dom.hudOnlineTag.classList.add('hidden');
      if (dom.btnQuickChat) dom.btnQuickChat.classList.add('hidden');
    }

    state.fieldSlots = new Array(12).fill(null);
    state.deck = [];
    dom.hudScoringLabel.textContent = state.scoringMode === 'chips' ? '筹码对赌' : '积分累加';
    dom.gameTable.dataset.mode = state.mode;
    dom.menuScreen.classList.add('hidden');
    dom.onlineModal.classList.add('hidden');
    dom.settlementModal.classList.add('hidden');
    dom.gameTable.classList.remove('hidden');

    renderAll();
    startOyaDraw();
  }

  function startOyaDraw() {
    state.phase = 'OYA_DRAW';
    const shuffled = Cards.shuffle(Cards.createDeck());
    state.oyaPool = shuffled.slice(0, 6);
    state.oyaPicks = {};
    state.oyaResolved = false;
    state.oyaTie = false;
    state.oyaWinnerId = null;

    setTurnBanner('抽牌定庄', true);
    renderOyaModalLocal();
    pushHostSync();
  }

  function compareOyaCards(a, b) {
    if (a.month !== b.month) return b.month - a.month;
    return (TYPE_RANK[a.type] || 0) - (TYPE_RANK[b.type] || 0);
  }

  function handleOyaPick(pid, poolIndex) {
    if (state.phase !== 'OYA_DRAW' || state.oyaResolved) return;
    if (poolIndex < 0 || poolIndex >= state.oyaPool.length) return;
    if (state.oyaPicks[pid] !== undefined) return;
    const taken = Object.keys(state.oyaPicks).some(function (k) {
      return state.oyaPicks[k] === poolIndex;
    });
    if (taken) return;

    state.oyaPicks[pid] = poolIndex;
    triggerSound('flip');

    // Once all human players have picked, any AI seats automatically draw remaining cards
    const allHumansPicked = state.players.every(function (p) {
      return p.isAI || state.oyaPicks[p.id] !== undefined;
    });

    if (allHumansPicked) {
      const used = Object.keys(state.oyaPicks).map(function (k) { return state.oyaPicks[k]; });
      state.players.forEach(function (p) {
        if (p.isAI && state.oyaPicks[p.id] === undefined) {
          const avail = [];
          for (let i = 0; i < state.oyaPool.length; i++) {
            if (used.indexOf(i) < 0) avail.push(i);
          }
          const pick = avail[Math.floor(Math.random() * avail.length)];
          used.push(pick);
          state.oyaPicks[p.id] = pick;
        }
      });
      evaluateOyaWinner();
    }

    renderOyaModalLocal();
    pushHostSync();
  }

  function evaluateOyaWinner() {
    state.oyaResolved = true;
    const entries = state.players.map(function (p) {
      return { pid: p.id, card: state.oyaPool[state.oyaPicks[p.id]] };
    });

    let best = [entries[0]];
    for (let i = 1; i < entries.length; i++) {
      const cmp = compareOyaCards(entries[i].card, best[0].card);
      if (cmp > 0) best = [entries[i]];
      else if (cmp === 0) best.push(entries[i]);
    }

    if (best.length > 1) {
      state.oyaTie = true;
      state.oyaWinnerId = null;
    } else {
      state.oyaTie = false;
      state.oyaWinnerId = best[0].pid;
      state.oya = best[0].pid;
      triggerSound('clapper');
    }
  }

  function renderOyaModalLocal() {
    renderOyaModalFromData({
      poolCount: state.oyaPool.length,
      myId: 0,
      picks: state.oyaPicks,
      resolved: state.oyaResolved,
      tie: state.oyaTie,
      winnerId: state.oyaWinnerId,
      canConfirm: true,
      players: state.players.map(function (p) {
        return {
          id: p.id,
          name: p.name,
          card: state.oyaResolved && state.oyaPicks[p.id] !== undefined
            ? state.oyaPool[state.oyaPicks[p.id]]
            : null
        };
      }),
      onPick: function (idx) { handleOyaPick(0, idx); }
    });
  }

  function renderOyaModalFromData(info) {
    dom.oyaModal.classList.remove('hidden');
    dom.oyaDeckRow.innerHTML = '';
    dom.oyaResultsRow.innerHTML = '';

    const myPickedIdx = info.picks[info.myId];
    const takenIndices = Object.keys(info.picks).map(function (k) { return info.picks[k]; });

    if (!info.resolved) {
      dom.oyaDeckRow.classList.remove('hidden');
      dom.oyaDeckRow.classList.toggle('is-six', info.poolCount === 6);
      dom.oyaResultsRow.classList.add('hidden');
      dom.oyaVerdict.classList.add('hidden');
      dom.btnOyaConfirm.classList.add('hidden');
      dom.btnOyaRedraw.classList.add('hidden');

      dom.oyaInstruction.textContent = myPickedIdx === undefined
        ? '请任选一张暗牌，月份越小者为庄家（亲）先手'
        : '你已抽牌，等待其余玩家抽牌…';

      for (let i = 0; i < info.poolCount; i++) {
        const el = Cards.renderCardElement(null, { faceDown: true, extraClass: 'oya-pick-card' });
        const isMine = myPickedIdx === i;
        const isTaken = takenIndices.indexOf(i) >= 0;

        if (isMine) el.classList.add('picked');
        else if (isTaken || myPickedIdx !== undefined) el.classList.add('disabled');
        else {
          el.addEventListener('click', (function (idx) {
            return function () { info.onPick(idx); };
          })(i));
        }
        dom.oyaDeckRow.appendChild(el);
      }
    } else {
      dom.oyaDeckRow.classList.add('hidden');
      dom.oyaResultsRow.classList.remove('hidden');
      dom.oyaVerdict.classList.remove('hidden');

      info.players.forEach(function (pl) {
        const slot = document.createElement('div');
        slot.className = 'oya-result-slot';
        if (!info.tie && pl.id === info.winnerId) slot.classList.add('is-winner');
        const nameEl = document.createElement('div');
        nameEl.className = 'oya-result-name';
        nameEl.textContent = pl.name + (!info.tie && pl.id === info.winnerId ? ' · 亲' : '');
        slot.appendChild(nameEl);

        if (pl.card) {
          slot.appendChild(Cards.renderCardElement(pl.card));
          const lbl = document.createElement('div');
          lbl.className = 'oya-result-card-label';
          lbl.textContent = pl.card.month + '月 · ' + pl.card.name;
          slot.appendChild(lbl);
        }
        dom.oyaResultsRow.appendChild(slot);
      });

      if (info.tie) {
        dom.oyaInstruction.textContent = '最高牌同月同阶，无法分出先后';
        dom.oyaVerdict.textContent = info.canConfirm ? '请重新抽牌定庄！' : '平局，等待房主重新发暗牌…';
        dom.btnOyaConfirm.classList.add('hidden');
        dom.btnOyaRedraw.classList.toggle('hidden', !info.canConfirm);
      } else {
        const winPlayer = info.players.find(function (p) { return p.id === info.winnerId; });
        dom.oyaInstruction.textContent = '月份越小者为亲（同月按 光 > 种 > 短 > 素）';
        dom.oyaVerdict.textContent = (winPlayer ? winPlayer.name : '') + ' 抽得最小月份，担任庄家（亲）先手！';
        dom.btnOyaRedraw.classList.add('hidden');
        if (info.canConfirm) {
          dom.btnOyaConfirm.classList.remove('hidden');
        } else {
          dom.btnOyaConfirm.classList.add('hidden');
          dom.oyaVerdict.textContent += '（等待房主发牌…）';
        }
      }
    }
  }

  // =========================================================================
  // Round Lifecycle (Host / Offline Authoritative)
  // =========================================================================
  function startRound() {
    state.sessionToken += 1;
    const token = state.sessionToken;

    dom.oyaModal.classList.add('hidden');
    dom.settlementModal.classList.add('hidden');
    dom.koikoiModal.classList.add('hidden');
    if (dom.koikoiPeekBar) dom.koikoiPeekBar.classList.add('hidden');
    state.koikoiPeeking = false;
    clearDrawnPreview();

    state.pendingHandCard = null;
    state.pendingDrawnCard = null;
    state.matchingTargets = [];
    state.highlightedIds = [];
    state.hiddenFieldCardIds = [];
    if (dom.animLayer) dom.animLayer.innerHTML = '';
    state.guestKoiKoiModal = null;
    state.lastSettlement = null;
    state.lastKoiKoiCaller = null;

    const numPlayers = state.players.length;
    const handSize = state.mode === 'hanaawase' ? 7 : 8;
    const fieldSize = state.mode === 'hanaawase' ? 6 : 8;

    let deck, field, hands;
    let attempts = 0;
    do {
      attempts++;
      let baseDeck = Cards.createDeck();
      if (state.mode === 'mushi') {
        baseDeck = baseDeck.filter(function (c) { return c.month !== 6 && c.month !== 7; });
      }
      const shuffled = Cards.shuffle(baseDeck);
      hands = [];
      let cursor = 0;
      for (let p = 0; p < numPlayers; p++) {
        const h = shuffled.slice(cursor, cursor + handSize);
        h.sort(function (a, b) { return a.month - b.month; });
        hands.push(h);
        cursor += handSize;
      }
      field = shuffled.slice(cursor, cursor + fieldSize);
      cursor += fieldSize;
      deck = shuffled.slice(cursor);
    } while (Rules.hasBadInitialField(field, state.mode) && attempts < 25);

    state.players.forEach(function (pl, idx) {
      pl.hand = hands[idx];
      pl.captured = [];
      pl.calledKoiKoi = false;
      pl.achievedYakuMap = {};
    });
    state.fieldSlots = buildInitialFieldSlots(field);
    state.deck = deck;
    state.currentPlayer = state.oya;
    state.phase = 'ANIMATING';

    triggerSound('flip');
    renderAll();
    pushHostSync();

    if (state.mode === 'koikoi') {
      const checkOrder = [state.oya, (state.oya + 1) % 2];
      for (let i = 0; i < checkOrder.length; i++) {
        const pid = checkOrder[i];
        const lucky = Rules.checkKoiKoiInitialHand(state.players[pid].hand, state.ruleOpts);
        if (lucky) {
          setTimeout(function () {
            if (!isAlive(token)) return;
            settleKoiKoiInstant(pid, lucky);
          }, 500);
          return;
        }
      }
    }

    beginTurn(token);
  }

  function beginTurn(token) {
    if (!isAlive(token)) return;
    const player = state.players[state.currentPlayer];

    state.pendingHandCard = null;
    state.pendingDrawnCard = null;
    state.matchingTargets = [];
    state.highlightedIds = [];
    state.hiddenFieldCardIds = [];
    if (dom.animLayer) dom.animLayer.innerHTML = '';

    if (state.currentPlayer === 0) {
      state.phase = 'PLAY_HAND';
      setTurnBanner('你的回合 · 请出牌', true);
      renderAll();
      pushHostSync();
    } else if (!player.isAI && net.role === 'host') {
      // Remote human Guest's turn (Seat 1 or Seat 2)
      state.phase = 'PLAY_HAND';
      setTurnBanner('等待 ' + player.name + ' 出牌…', false);
      renderAll();
      pushHostSync();
    } else {
      // AI turn (offline or AI-fill seat in 3P online Hana-Awase)
      state.phase = 'ANIMATING';
      setTurnBanner(player.name + ' 思考中…', false);
      renderAll();
      pushHostSync();
      runAITurn(token);
    }
  }

  // =========================================================================
  // Human Turn Interactions
  // =========================================================================
  function onPlayerHandCardClick(card) {
    if (net.role === 'guest') {
      onGuestHandCardClick(card);
      return;
    }

    if (state.currentPlayer !== 0) return;
    if (state.phase !== 'PLAY_HAND' && state.phase !== 'PICK_FIELD_FOR_HAND') return;

    if (state.phase === 'PICK_FIELD_FOR_HAND' && state.pendingHandCard && state.pendingHandCard.id === card.id) {
      state.phase = 'PLAY_HAND';
      state.pendingHandCard = null;
      state.matchingTargets = [];
      setTurnBanner('你的回合 · 请出牌', true);
      renderAll();
      return;
    }

    const matches = Rules.getMatchingFieldCards(getFieldCards(), card, state.mode, false);
    const isTripleSameMonth = matches.length === 3 && matches.every(function (m) { return m.month === card.month; });
    const needsPick = matches.length >= 2 && !isTripleSameMonth && !(matches.length === 2 && areAllKasu(matches) && matches[0].month === matches[1].month);
    if (needsPick) {
      state.phase = 'PICK_FIELD_FOR_HAND';
      state.pendingHandCard = card;
      state.matchingTargets = matches.map(function (c) { return c.id; });
      setTurnBanner(card.id === '11_kasu' && state.mode === 'mushi'
        ? '鬼札出击 · 请选择任意一张非雨场札配对'
        : (card.id === '11_hikari' && state.mode === 'roppyakken'
          ? '万能ガジ · 请选择要配对的场札'
          : '请选择一张场札配对'), true);
      renderAll();
      return;
    }

    const target = matches.length > 0 ? matches[0] : null;
    executeHandAndDrawTurn(0, card, target, state.sessionToken);
  }

  function onFieldCardClick(fieldCard) {
    if (net.role === 'guest') {
      onGuestFieldCardClick(fieldCard);
      return;
    }

    if (state.currentPlayer !== 0) return;
    if (state.matchingTargets.indexOf(fieldCard.id) < 0) return;

    const token = state.sessionToken;

    if (state.phase === 'PICK_FIELD_FOR_HAND' && state.pendingHandCard) {
      const handCard = state.pendingHandCard;
      state.pendingHandCard = null;
      state.matchingTargets = [];
      executeHandAndDrawTurn(0, handCard, fieldCard, token);
    } else if (state.phase === 'PICK_FIELD_FOR_DRAW' && state.pendingDrawnCard) {
      const drawnCard = state.pendingDrawnCard;
      state.pendingDrawnCard = null;
      state.matchingTargets = [];
      resolveDrawnCardMatch(0, drawnCard, fieldCard, token);
    }
  }

  // =========================================================================
  // AI Turn Logic (Offline & AI-fill Seat in 3P Online)
  // =========================================================================
  async function runAITurn(token) {
    await delay(560);
    if (!isAlive(token)) return;

    const pid = state.currentPlayer;
    const player = state.players[pid];
    const oppCapturedAll = state.players
      .filter(function (p) { return p.id !== pid; })
      .map(function (p) { return p.captured; });

    const choice = AI.chooseHandPlay(player.hand, getFieldCards(), player.captured, oppCapturedAll, state.mode, state.ruleOpts);
    await executeHandAndDrawTurn(pid, choice.card, choice.targetFieldCard, token);
  }

  // =========================================================================
  // Card Play / Flip / Capture Flight Animations (Pure Visual Overlay)
  // =========================================================================
  function getHandSourceRect(pid, cardId) {
    if (pid === 0) {
      const exact = document.querySelector('#hand-0 .hf-card[data-card-id="' + cardId + '"]');
      if (exact) return exact.getBoundingClientRect();
    }
    const handEl = document.getElementById('hand-' + pid);
    if (handEl) {
      const firstCard = handEl.querySelector('.hf-card');
      if (firstCard) return firstCard.getBoundingClientRect();
      return handEl.getBoundingClientRect();
    }
    return null;
  }

  function getFieldCardRect(cardId) {
    const el = dom.fieldArea && dom.fieldArea.querySelector('.hf-card[data-card-id="' + cardId + '"]');
    return el ? el.getBoundingClientRect() : null;
  }

  function getCapturedDestRect(pid) {
    const capEl = document.getElementById('captured-' + pid);
    if (!capEl) return null;
    const r = capEl.getBoundingClientRect();
    return { left: r.left + Math.min(r.width * 0.5, 120), top: r.top + r.height * 0.15, width: 42, height: 68 };
  }

  function animateCardFlight(card, fromRect, toRect, opts) {
    if (!dom.animLayer || !card || !fromRect || !toRect) return null;
    const o = opts || {};
    const dur = o.duration || 260;
    const el = Cards.renderCardElement(card, { extraClass: 'anim-flying-card' });
    const startW = fromRect.width > 10 ? fromRect.width : 58;
    const startH = fromRect.height > 10 ? fromRect.height : 94;
    const endW = toRect.width > 10 ? toRect.width : startW;
    const endH = toRect.height > 10 ? toRect.height : startH;

    el.style.left = fromRect.left + 'px';
    el.style.top = fromRect.top + 'px';
    el.style.width = startW + 'px';
    el.style.height = startH + 'px';
    el.style.transitionDuration = dur + 'ms';
    if (o.flip) el.classList.add('is-flipping');

    const dx = (toRect.left + endW * 0.5) - (fromRect.left + startW * 0.5);
    const dy = (toRect.top + endH * 0.5) - (fromRect.top + startH * 0.5);
    const scaleX = endW / startW;
    const scaleY = endH / startH;
    const rot = o.rotate || 0;

    dom.animLayer.appendChild(el);
    void el.offsetWidth; // Force sync layout so transition starts on frame 1 with zero blink
    el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0) scale('
      + scaleX.toFixed(3) + ',' + scaleY.toFixed(3) + ')' + (rot ? (' rotate(' + rot + 'deg)') : '');
    if (o.fadeOut) el.style.opacity = '0.25';

    if (!o.keepAlive) {
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, dur + 20);
    }
    return el;
  }

  function emitAnimEvent(kind, actorSeatId, card, targetCardId, extraCard) {
    if (net.role !== 'host') return;
    state.lastAnimSeq += 1;
    state.lastAnimEvent = {
      seq: state.lastAnimSeq,
      kind: kind,
      actorSeatId: actorSeatId,
      card: card ? { id: card.id, month: card.month, type: card.type, name: card.name, tags: card.tags || [], hanaPts: card.hanaPts || 0 } : null,
      targetCardId: targetCardId || null,
      extraCard: extraCard ? { id: extraCard.id, month: extraCard.month, type: extraCard.type, name: extraCard.name, tags: extraCard.tags || [], hanaPts: extraCard.hanaPts || 0 } : null
    };
  }

  function removeElSafe(el) {
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function spawnCaptureRing(rect) {
    if (!dom.animLayer || !rect) return;
    const ring = document.createElement('div');
    ring.className = 'anim-capture-ring';
    ring.style.left = rect.left + 'px';
    ring.style.top = rect.top + 'px';
    ring.style.width = rect.width + 'px';
    ring.style.height = rect.height + 'px';
    dom.animLayer.appendChild(ring);
    setTimeout(function () {
      if (ring.parentNode) ring.parentNode.removeChild(ring);
    }, 390);
  }

  // =========================================================================
  // Core Card Resolution
  // =========================================================================
  async function executeHandAndDrawTurn(pid, handCard, targetFieldCard, token) {
    state.phase = 'ANIMATING';
    const player = state.players[pid];
    const handFromRect = getHandSourceRect(pid, handCard.id);

    player.hand = player.hand.filter(function (c) { return c.id !== handCard.id; });
    const matches = Rules.getMatchingFieldCards(getFieldCards(), handCard, state.mode, false);
    const isTripleSameMonth = matches.length === 3 && matches.every(function (m) { return m.month === handCard.month; });

    triggerSound('slap');

    if (matches.length === 0) {
      placeCardOnField(handCard);
      state.hiddenFieldCardIds = [handCard.id];
      state.highlightedIds = [];
      renderAll();
      const placedRect = getFieldCardRect(handCard.id);
      const landEl = (handFromRect && placedRect)
        ? animateCardFlight(handCard, handFromRect, placedRect, { duration: 240, keepAlive: true })
        : null;
      emitAnimEvent('hand_place', pid, handCard, handCard.id);
      pushHostSync();
      await delay(245);
      if (!isAlive(token)) { removeElSafe(landEl); return; }
      state.hiddenFieldCardIds = [];
      state.highlightedIds = [handCard.id];
      renderField();
      removeElSafe(landEl);
      await delay(130);
      if (!isAlive(token)) return;
      state.highlightedIds = [];
    } else if (isTripleSameMonth) {
      const targetRect = getFieldCardRect(matches[0].id);
      renderAll();
      const landEl = (handFromRect && targetRect)
        ? animateCardFlight(handCard, handFromRect, targetRect, { duration: 250, rotate: -4, keepAlive: true })
        : null;
      state.highlightedIds = matches.map(function (c) { return c.id; });
      renderField();
      emitAnimEvent('hand_match', pid, handCard, matches[0].id);
      pushHostSync();
      await delay(255);
      if (!isAlive(token)) { removeElSafe(landEl); return; }
      if (targetRect) spawnCaptureRing(targetRect);
      await delay(140);
      if (!isAlive(token)) { removeElSafe(landEl); return; }

      const capDest = getCapturedDestRect(pid);
      const capturedIds = matches.map(function (c) { return c.id; });
      removeCardsFromField(capturedIds);
      state.highlightedIds = [];
      renderField();
      removeElSafe(landEl);
      if (targetRect && capDest) {
        animateCardFlight(handCard, targetRect, capDest, { duration: 250, fadeOut: true });
        animateCardFlight(matches[0], targetRect, capDest, { duration: 280, fadeOut: true, rotate: 6 });
      }
      await delay(250);
      if (!isAlive(token)) return;
      player.captured.push(handCard);
      matches.forEach(function (m) { player.captured.push(m); });
      renderAll();
      pushHostSync();
      await delay(80);
      if (!isAlive(token)) return;
    } else {
      const chosen = targetFieldCard || matches[0];
      const targetRect = getFieldCardRect(chosen.id);
      renderAll();
      const landEl = (handFromRect && targetRect)
        ? animateCardFlight(handCard, handFromRect, targetRect, { duration: 250, rotate: -4, keepAlive: true })
        : null;
      state.highlightedIds = [chosen.id];
      renderField();
      emitAnimEvent('hand_match', pid, handCard, chosen.id);
      pushHostSync();
      await delay(255);
      if (!isAlive(token)) { removeElSafe(landEl); return; }
      if (targetRect) spawnCaptureRing(targetRect);
      await delay(140);
      if (!isAlive(token)) { removeElSafe(landEl); return; }

      const capDest = getCapturedDestRect(pid);
      removeCardsFromField([chosen.id]);
      state.highlightedIds = [];
      renderField();
      removeElSafe(landEl);
      if (targetRect && capDest) {
        animateCardFlight(handCard, targetRect, capDest, { duration: 250, fadeOut: true });
        animateCardFlight(chosen, targetRect, capDest, { duration: 280, fadeOut: true, rotate: 5 });
      }
      await delay(250);
      if (!isAlive(token)) return;
      player.captured.push(handCard, chosen);
      renderAll();
      pushHostSync();
      await delay(80);
      if (!isAlive(token)) return;
    }

    if (state.deck.length === 0) {
      await finishTurn(pid, token);
      return;
    }

    const drawnCard = state.deck.shift();
    triggerSound('flip');
    showPreviewCard(drawnCard, '翻札');
    renderDeckAndCounts();
    pushHostSync();

    await delay(680);
    if (!isAlive(token)) return;

    const drawMatches = Rules.getMatchingFieldCards(getFieldCards(), drawnCard, state.mode, true);
    const isDrawTripleSame = drawMatches.length === 3 && drawMatches.every(function (m) { return m.month === drawnCard.month; });
    const drawNeedsPick = drawMatches.length >= 2 && !isDrawTripleSame && !(drawMatches.length === 2 && areAllKasu(drawMatches) && drawMatches[0].month === drawMatches[1].month);
    if (drawNeedsPick) {
      if (!player.isAI) {
        state.phase = 'PICK_FIELD_FOR_DRAW';
        state.pendingDrawnCard = drawnCard;
        state.matchingTargets = drawMatches.map(function (c) { return c.id; });
        setTurnBanner(pid === 0 ? '翻出多目标配对 · 请选择配对场札' : ('等待 ' + player.name + ' 选择配对场札…'), pid === 0);
        renderField();
        pushHostSync();
        return;
      } else {
        const oppCapturedAll = state.players
          .filter(function (p) { return p.id !== pid; })
          .map(function (p) { return p.captured; });
        const aiTarget = AI.chooseFieldTarget(drawnCard, drawMatches, player.captured, oppCapturedAll, state.mode, state.ruleOpts);
        await delay(300);
        if (!isAlive(token)) return;
        await resolveDrawnCardMatch(pid, drawnCard, aiTarget, token);
        return;
      }
    }

    const autoTarget = drawMatches.length > 0 ? drawMatches[0] : null;
    await resolveDrawnCardMatch(pid, drawnCard, autoTarget, token);
  }

  async function resolveDrawnCardMatch(pid, drawnCard, targetFieldCard, token) {
    state.phase = 'ANIMATING';
    const player = state.players[pid];
    const matches = Rules.getMatchingFieldCards(getFieldCards(), drawnCard, state.mode, true);
    const isTripleSameMonth = matches.length === 3 && matches.every(function (m) { return m.month === drawnCard.month; });
    const previewCardEl = dom.drawnPreviewSlot && dom.drawnPreviewSlot.querySelector('.hf-card');
    const drawFromRect = previewCardEl
      ? previewCardEl.getBoundingClientRect()
      : (dom.deckStack ? dom.deckStack.getBoundingClientRect() : null);

    triggerSound('slap');

    if (matches.length === 0) {
      clearDrawnPreview();
      // 虫花札：若鬼札(柳雷鼓)作为最后一张山札翻出且无配对，归翻出者直接收入
      if (state.mode === 'mushi' && drawnCard.id === '11_kasu' && state.deck.length === 0) {
        const capDest = getCapturedDestRect(pid);
        if (drawFromRect && capDest) {
          animateCardFlight(drawnCard, drawFromRect, capDest, { duration: 260, fadeOut: true });
        }
        await delay(260);
        if (!isAlive(token)) return;
        player.captured.push(drawnCard);
        renderAll();
        pushHostSync();
        await delay(80);
        if (!isAlive(token)) return;
      } else {
        placeCardOnField(drawnCard);
        state.hiddenFieldCardIds = [drawnCard.id];
        state.highlightedIds = [];
        renderAll();
        const placedRect = getFieldCardRect(drawnCard.id);
        const landEl = (drawFromRect && placedRect)
          ? animateCardFlight(drawnCard, drawFromRect, placedRect, { duration: 300, keepAlive: true })
          : null;
        emitAnimEvent('draw_place', pid, drawnCard, drawnCard.id);
        pushHostSync();
        await delay(305);
        if (!isAlive(token)) { removeElSafe(landEl); return; }
        state.hiddenFieldCardIds = [];
        state.highlightedIds = [drawnCard.id];
        renderField();
        removeElSafe(landEl);
        await delay(120);
        if (!isAlive(token)) return;
        state.highlightedIds = [];
      }
    } else if (isTripleSameMonth) {
      const targetRect = getFieldCardRect(matches[0].id);
      clearDrawnPreview();
      const landEl = (drawFromRect && targetRect)
        ? animateCardFlight(drawnCard, drawFromRect, targetRect, { duration: 280, rotate: 4, keepAlive: true })
        : null;
      state.highlightedIds = matches.map(function (c) { return c.id; });
      renderField();
      emitAnimEvent('draw_match', pid, drawnCard, matches[0].id);
      pushHostSync();
      await delay(285);
      if (!isAlive(token)) { removeElSafe(landEl); return; }
      if (targetRect) spawnCaptureRing(targetRect);
      await delay(130);
      if (!isAlive(token)) { removeElSafe(landEl); return; }

      const capDest = getCapturedDestRect(pid);
      const capturedIds = matches.map(function (c) { return c.id; });
      removeCardsFromField(capturedIds);
      state.highlightedIds = [];
      renderField();
      removeElSafe(landEl);
      if (targetRect && capDest) {
        animateCardFlight(drawnCard, targetRect, capDest, { duration: 250, fadeOut: true });
        animateCardFlight(matches[0], targetRect, capDest, { duration: 280, fadeOut: true, rotate: -5 });
      }
      await delay(250);
      if (!isAlive(token)) return;
      player.captured.push(drawnCard);
      matches.forEach(function (m) { player.captured.push(m); });
      renderAll();
      pushHostSync();
      await delay(80);
      if (!isAlive(token)) return;
    } else {
      const chosen = targetFieldCard || matches[0];
      const targetRect = getFieldCardRect(chosen.id);
      clearDrawnPreview();
      const landEl = (drawFromRect && targetRect)
        ? animateCardFlight(drawnCard, drawFromRect, targetRect, { duration: 280, rotate: 4, keepAlive: true })
        : null;
      state.highlightedIds = [chosen.id];
      renderField();
      emitAnimEvent('draw_match', pid, drawnCard, chosen.id);
      pushHostSync();
      await delay(285);
      if (!isAlive(token)) { removeElSafe(landEl); return; }
      if (targetRect) spawnCaptureRing(targetRect);
      await delay(130);
      if (!isAlive(token)) { removeElSafe(landEl); return; }

      const capDest = getCapturedDestRect(pid);
      removeCardsFromField([chosen.id]);
      state.highlightedIds = [];
      renderField();
      removeElSafe(landEl);
      if (targetRect && capDest) {
        animateCardFlight(drawnCard, targetRect, capDest, { duration: 250, fadeOut: true });
        animateCardFlight(chosen, targetRect, capDest, { duration: 280, fadeOut: true, rotate: -5 });
      }
      await delay(250);
      if (!isAlive(token)) return;
      player.captured.push(drawnCard, chosen);
      renderAll();
      pushHostSync();
      await delay(80);
      if (!isAlive(token)) return;
    }

    await finishTurn(pid, token);
  }

  function hasNewOrImprovedYaku(prevMap, yakuList) {
    return yakuList.some(function (y) {
      return !prevMap[y.id] || y.points > prevMap[y.id];
    });
  }

  function buildYakuMap(yakuList) {
    const map = {};
    yakuList.forEach(function (y) { map[y.id] = y.points; });
    return map;
  }

  async function finishTurn(pid, token) {
    if (!isAlive(token)) return;
    const player = state.players[pid];

    if (state.mode === 'koikoi') {
      const yaku = Rules.evaluateKoiKoiYaku(player.captured, state.ruleOpts, getAllCapturedCards());
      const triggered = yaku.list.length > 0 && hasNewOrImprovedYaku(player.achievedYakuMap, yaku.list);
      player.achievedYakuMap = buildYakuMap(yaku.list);

      if (triggered) {
        if (player.hand.length === 0) {
          triggerSound('clapper');
          showCallout('勝負');
          pushHostSync();
          await delay(900);
          if (!isAlive(token)) return;
          settleKoiKoiRound(pid, yaku);
          return;
        }

        if (pid === 0) {
          triggerSound('clapper');
          state.phase = 'KOIKOI_CHOICE';
          openKoiKoiModal(yaku, state.players[0], state.players[1]);
          pushHostSync();
          return;
        } else if (!player.isAI && net.role === 'host') {
          triggerSound('clapper');
          state.phase = 'KOIKOI_CHOICE';
          const scoreInfo = Rules.calculateKoiKoiFinalScore(
            yaku.totalBase,
            player.calledKoiKoi,
            state.players[0].calledKoiKoi,
            state.ruleOpts
          );
          state.guestKoiKoiModal = {
            seatId: pid,
            yakuList: yaku.list,
            finalPoints: scoreInfo.finalPoints,
            bonuses: scoreInfo.bonuses
          };
          setTurnBanner(player.name + ' 已成役，等待抉择…', false);
          pushHostSync();
          return;
        } else {
          const opp = state.players.find(function (p) { return p.id !== pid; }) || state.players[0];
          const wantsKoiKoi = AI.decideKoiKoi(
            yaku.totalBase,
            player.hand.length,
            opp.captured,
            opp.calledKoiKoi,
            state.ruleOpts,
            player.hand,
            getFieldCards(),
            player.captured,
            {
              isFinalRound: state.currentRound >= state.totalRounds,
              scoringMode: state.scoringMode,
              aiScore: player.score,
              oppScore: opp.score,
              aiCalledKoiKoi: player.calledKoiKoi
            }
          );
          triggerSound('clapper');
          if (wantsKoiKoi) {
            player.calledKoiKoi = true;
            state.lastKoiKoiCaller = pid;
            renderAll();
            showCallout('こいこい');
            await delay(1050);
            if (!isAlive(token)) return;
          } else {
            showCallout('勝負');
            await delay(950);
            if (!isAlive(token)) return;
            settleKoiKoiRound(pid, yaku);
            return;
          }
        }
      }

      const allHandsEmpty = state.players.every(function (p) { return p.hand.length === 0; });
      if (allHandsEmpty) {
        settleKoiKoiDraw();
        return;
      }
    } else {
      // 六百间：四光 / 七短达成瞬间立即结束整场游戏（イチコロ）
      if (state.mode === 'roppyakken') {
        const ropCheck = Rules.evaluateRoppyakkenYaku(player.captured);
        if (ropCheck.ichikoro) {
          triggerSound('clapper');
          showCallout('イチコロ！');
          pushHostSync();
          await delay(900);
          if (!isAlive(token)) return;
          settleRoppyakkenRound();
          return;
        }
      }

      const allHandsEmpty = state.players.every(function (p) { return p.hand.length === 0; });
      if (allHandsEmpty) {
        triggerSound('clapper');
        pushHostSync();
        await delay(500);
        if (!isAlive(token)) return;
        if (state.mode === 'mushi') {
          settleMushiRound();
        } else if (state.mode === 'roppyakken') {
          settleRoppyakkenRound();
        } else {
          settleHanaAwaseRound();
        }
        return;
      }
    }

    state.currentPlayer = (state.currentPlayer + 1) % state.players.length;
    beginTurn(token);
  }

  // =========================================================================
  // Koi-Koi & Hana-Awase Settlements (Shared Local + Online Sync!)
  // =========================================================================
  function openKoiKoiModal(yaku, me, opp) {
    const scoreInfo = Rules.calculateKoiKoiFinalScore(
      yaku.totalBase,
      me.calledKoiKoi,
      opp.calledKoiKoi,
      state.ruleOpts
    );
    renderKoiKoiModalContent(yaku.list, scoreInfo.finalPoints, scoreInfo.bonuses);
  }

  function renderKoiKoiModalContent(yakuList, finalPoints, bonuses) {
    dom.koikoiYakuList.innerHTML = yakuList.map(function (item) {
      return '<div class="yaku-item">'
        + '<span class="yaku-item-name">' + item.name + '</span>'
        + '<span class="yaku-item-pts">' + item.points + ' 文</span>'
        + '</div>';
    }).join('');

    const bonusText = bonuses && bonuses.length > 0 ? '（' + bonuses.join('，') + '）' : '';
    dom.koikoiTotalRow.innerHTML =
      '<span>当前结算得分 ' + bonusText + '</span>'
      + '<strong style="color: var(--gold-soft); font-size: 18px;">' + finalPoints + ' 文</strong>';

    if (state.koikoiPeeking) {
      dom.koikoiModal.classList.add('hidden');
      if (dom.koikoiPeekBar) dom.koikoiPeekBar.classList.remove('hidden');
    } else {
      dom.koikoiModal.classList.remove('hidden');
      if (dom.koikoiPeekBar) dom.koikoiPeekBar.classList.add('hidden');
    }
  }

  function handlePlayerKoiKoiChoice(continueGame) {
    state.koikoiPeeking = false;
    if (dom.koikoiPeekBar) dom.koikoiPeekBar.classList.add('hidden');
    if (continueGame) recordLocalKoiKoiCall();
    if (net.role === 'guest') {
      dom.koikoiModal.classList.add('hidden');
      sendGuestAction({ type: 'KOIKOI_CHOICE', continueGame: Boolean(continueGame) });
      return;
    }
    if (state.phase !== 'KOIKOI_CHOICE' || state.currentPlayer !== 0) return;
    dom.koikoiModal.classList.add('hidden');
    applyKoiKoiChoiceForPlayer(0, continueGame);
  }

  function applyKoiKoiChoiceForPlayer(pid, continueGame) {
    const token = state.sessionToken;
    const player = state.players[pid];
    state.guestKoiKoiModal = null;

    if (continueGame) {
      player.calledKoiKoi = true;
      state.lastKoiKoiCaller = pid;
      renderAll();
      showCallout('こいこい');
      state.phase = 'ANIMATING';
      pushHostSync();
      setTimeout(function () {
        if (!isAlive(token)) return;
        state.currentPlayer = (pid + 1) % 2;
        beginTurn(token);
      }, 950);
    } else {
      const yaku = Rules.evaluateKoiKoiYaku(player.captured, state.ruleOpts, getAllCapturedCards());
      showCallout('勝負');
      state.phase = 'ANIMATING';
      pushHostSync();
      setTimeout(function () {
        if (!isAlive(token)) return;
        settleKoiKoiRound(pid, yaku);
      }, 800);
    }
  }

  function applyKoiKoiScoreDelta(winnerId, pts) {
    const winner = state.players[winnerId];
    const loser = state.players[(winnerId + 1) % 2];
    const deltas = [0, 0];

    if (state.scoringMode === 'chips') {
      winner.score += pts;
      loser.score -= pts;
      deltas[winnerId] = pts;
      deltas[loser.id] = -pts;
      if (loser.score <= 0) state.matchEndedEarly = true;
    } else {
      winner.score += pts;
      deltas[winnerId] = pts;
      deltas[loser.id] = 0;
    }
    return deltas;
  }

  function buildFinalBanner() {
    const ranked = state.players.slice().sort(function (a, b) { return b.score - a.score; });
    const topScore = ranked[0].score;
    const winners = ranked.filter(function (p) { return p.score === topScore; });
    let endReason;
    if (state.mode === 'roppyakken') {
      endReason = state.scoringMode === 'chips' ? '筹码归零 · 决胜' : '达成 600 点 · 决胜';
    } else if (state.matchEndedEarly) {
      endReason = state.scoringMode === 'chips' ? '筹码归零 · 提前决胜' : '达成目标 · 提前决胜';
    } else {
      endReason = '全 ' + state.totalRounds + ' 局结束';
    }
    return winners.length === 1
      ? endReason + ' · ' + winners[0].name + ' 获胜！'
      : endReason + ' · 平局！';
  }

  function settleKoiKoiInstant(winnerId, lucky) {
    state.phase = 'ROUND_END';
    const winner = state.players[winnerId];
    const deltas = applyKoiKoiScoreDelta(winnerId, lucky.points);
    state.oya = winnerId;
    renderAll();

    const luckyId = lucky.name && lucky.name.indexOf('四对') >= 0 ? 'kuttsuki' : 'teshi';
    finalizeKoiKoiSettlement(
      winner.name + ' 胜出',
      '第 ' + state.currentRound + ' 月 · 配牌役',
      [{ id: luckyId, name: lucky.name + '（' + lucky.desc + '）', points: lucky.points }],
      deltas,
      null,
      { winnerId: winnerId, finalPoints: lucky.points, counterKoi: false, yakuIds: [luckyId] }
    );
  }

  function settleKoiKoiRound(winnerId, yaku, customReason) {
    state.phase = 'ROUND_END';
    const winner = state.players[winnerId];
    const loser = state.players[(winnerId + 1) % 2];
    const scoreInfo = Rules.calculateKoiKoiFinalScore(
      yaku.totalBase,
      winner.calledKoiKoi,
      loser.calledKoiKoi,
      state.ruleOpts
    );

    const deltas = applyKoiKoiScoreDelta(winnerId, scoreInfo.finalPoints);
    state.oya = winnerId;
    renderAll();

    const bonusNote = scoreInfo.bonuses.length > 0
      ? '翻倍项：' + scoreInfo.bonuses.join(' · ') + ' → 合计 ' + scoreInfo.finalPoints + ' 文'
      : null;

    const reasonPrefix = customReason ? (customReason + ' · ') : '';
    finalizeKoiKoiSettlement(
      winner.name + ' 胜出',
      '第 ' + state.currentRound + ' 月 · ' + reasonPrefix + '合计 ' + scoreInfo.finalPoints + ' 文',
      yaku.list,
      deltas,
      bonusNote,
      {
        winnerId: winnerId,
        finalPoints: scoreInfo.finalPoints,
        counterKoi: Boolean(loser.calledKoiKoi),
        yakuIds: expandKoiKoiYakuIds(yaku.list)
      }
    );
  }

  function settleKoiKoiDraw() {
    // 1. Someone called Koi-Koi earlier, then cards ran out without a new yaku
    if (state.lastKoiKoiCaller !== null) {
      if (state.ruleOpts.koikoiExhaustRule === 'last_caller') {
        const callerId = state.lastKoiKoiCaller;
        const yaku = Rules.evaluateKoiKoiYaku(
          state.players[callerId].captured,
          state.ruleOpts,
          getAllCapturedCards()
        );
        if (yaku.list.length > 0) {
          settleKoiKoiRound(callerId, yaku, '牌尽·上一成役者胜');
          return;
        }
      }
      state.phase = 'ROUND_END';
      renderAll();
      finalizeKoiKoiSettlement(
        '流局',
        '第 ' + state.currentRound + ' 月 · 喊来来后未再成役',
        [],
        [0, 0],
        '喊「こいこい」后至牌尽未再成新役，依当前规则判流局（0 文，亲位不变）。'
      );
      return;
    }

    // 2. Nobody formed any yaku all round -> check 亲权 / 子权 / 流局0文
    const drawRule = state.ruleOpts.koikoiNoYakuDrawRule || 'none';
    if (drawRule === 'oya' || drawRule === 'ko') {
      state.phase = 'ROUND_END';
      const winnerId = drawRule === 'oya' ? state.oya : (state.oya + 1) % 2;
      const winner = state.players[winnerId];
      const ruleLabel = drawRule === 'oya' ? '亲权（流局亲家胜）' : '子权（流局子家胜）';
      const deltas = applyKoiKoiScoreDelta(winnerId, 6);
      state.oya = winnerId;
      renderAll();
      finalizeKoiKoiSettlement(
        winner.name + ' 胜出',
        '第 ' + state.currentRound + ' 月 · ' + (drawRule === 'oya' ? '亲权' : '子权'),
        [{ name: ruleLabel, points: 6 }],
        deltas,
        '双方均未成役直至牌尽，依「' + (drawRule === 'oya' ? '亲权' : '子权') + '」规则判 ' + winner.name + ' 得 6 文。',
        { winnerId: winnerId, finalPoints: 6, counterKoi: false, yakuIds: [] }
      );
      return;
    }

    state.phase = 'ROUND_END';
    renderAll();
    finalizeKoiKoiSettlement(
      '流局',
      '第 ' + state.currentRound + ' 月',
      [],
      [0, 0],
      '山札与手札均已出尽，双方均未成役，本局流局（0 文，亲位保持不变）。'
    );
  }

  function buildCapturedForSettlement() {
    const order = ['hikari', 'tane', 'tanzaku', 'kasu'];
    return state.players.map(function (p) {
      const groups = Rules.groupCapturedCards(p.captured || []);
      const ordered = [];
      order.forEach(function (k) {
        groups[k].forEach(function (c) {
          ordered.push({ id: c.id, name: c.name, month: c.month, type: c.type });
        });
      });
      return { id: p.id, name: p.name, cards: ordered };
    });
  }

  function finalizeKoiKoiSettlement(title, subtitle, yakuList, deltas, note, statsMeta) {
    const isFinal = state.matchEndedEarly || state.currentRound >= state.totalRounds;
    const meta = statsMeta || { winnerId: -1, finalPoints: 0, counterKoi: false, yakuIds: [] };
    state.lastSettlement = {
      kind: 'koikoi',
      roundKey: Date.now() + '_' + state.currentRound,
      winnerId: meta.winnerId,
      finalPoints: meta.finalPoints,
      counterKoi: meta.counterKoi,
      yakuIds: meta.yakuIds || [],
      title: title,
      subtitle: subtitle,
      yakuList: yakuList,
      note: note,
      isFinal: isFinal,
      finalBanner: isFinal ? buildFinalBanner() : null,
      capturedBySeat: buildCapturedForSettlement(),
      standings: state.players.map(function (p, i) {
        return {
          id: p.id,
          name: p.name,
          isNextOya: p.id === state.oya,
          delta: deltas[i] || 0,
          score: p.score
        };
      })
    };

    showSettlementUI(state.lastSettlement, true);
    pushHostSync();
  }

  function settleHanaAwaseRound() {
    state.phase = 'ROUND_END';
    const capturedLists = state.players.map(function (p) { return p.captured; });
    const details = Rules.calculateHanaAwaseSettlement(capturedLists, state.ruleOpts);

    let bestPid = state.oya;
    let bestDelta = -Infinity;

    state.players.forEach(function (p, i) {
      p.score += details[i].totalDelta;
      if (state.scoringMode === 'chips' && p.score <= 0) state.matchEndedEarly = true;
      if (details[i].totalDelta > bestDelta) {
        bestDelta = details[i].totalDelta;
        bestPid = i;
      }
    });
    // 花合庄家判定：按设定「顺序轮换」或「胜者做庄」
    state.oya = state.ruleOpts.hanaOyaRule === 'winner'
      ? bestPid
      : ((state.oya + 1) % state.players.length);
    renderAll();

    const rainHolder = details[0] ? details[0].ameshimaNagareHolder : -1;
    const rainNote = rainHolder >= 0
      ? ('本局 ' + state.players[rainHolder].name + ' 集齐雨岛（11月全4张），触发「雨流」，三家出来役全部作废，仅按札点结算！')
      : null;

    const isFinal = state.matchEndedEarly || state.currentRound >= state.totalRounds;
    state.lastSettlement = {
      kind: 'hanaawase',
      roundKey: Date.now() + '_' + state.currentRound,
      bestPid: bestPid,
      rainHolder: rainHolder,
      title: state.players[bestPid].name + ' 本局居首',
      subtitle: '第 ' + state.currentRound + ' 月 · 三人花合（' + (state.ruleOpts.hanaScorePreset === 'traditional' ? '传统版' : '平衡版') + '）' + (rainHolder >= 0 ? ' · 雨流' : ''),
      note: rainNote,
      isFinal: isFinal,
      finalBanner: isFinal ? buildFinalBanner() : null,
      capturedBySeat: buildCapturedForSettlement(),
      rows: state.players.map(function (p, i) {
        const d = details[i];
        let yakuText = '—';
        if (d.yakuList.length > 0) {
          const raw = d.yakuList.map(function (y) { return y.name + '(+' + y.points + ')'; }).join('、');
          yakuText = d.yakuCancelledByRain ? ('<s style="opacity:.55">' + raw + '</s>（雨流）') : raw;
        }
        return {
          id: p.id,
          name: p.name,
          isNextOya: p.id === state.oya,
          cardPts: d.cardPts,
          cardDelta: d.cardDelta,
          yakuText: yakuText,
          yakuIds: d.yakuCancelledByRain ? [] : d.yakuList.map(function (y) { return y.id; }),
          yakuDelta: d.yakuDelta,
          totalDelta: d.totalDelta,
          score: p.score
        };
      })
    };

    showSettlementUI(state.lastSettlement, true);
    pushHostSync();
  }

  function settleMushiRound() {
    state.phase = 'ROUND_END';

    // 流れ込み（虫花札流归规则）：
    // 1. 场上残留的 11 月雨札（非鬼札）归持有其他 11 月雨札者
    // 2. 场上残留的其他半端札（因鬼札配对余下）归持有鬼札(11_kasu)者
    const leftover = getFieldCards();
    const rainHolder = state.players.findIndex(function (p) {
      return p.captured.some(function (c) { return c.month === 11 && c.id !== '11_kasu'; });
    });
    const oniHolder = state.players.findIndex(function (p) {
      return p.captured.some(function (c) { return c.id === '11_kasu'; });
    });

    const nagareNotes = [];
    if (leftover.length > 0) {
      leftover.forEach(function (c) {
        if (c.month === 11 && c.id !== '11_kasu' && rainHolder >= 0) {
          state.players[rainHolder].captured.push(c);
          nagareNotes.push(c.name + ' 流归 ' + state.players[rainHolder].name);
        } else if (oniHolder >= 0) {
          state.players[oniHolder].captured.push(c);
          nagareNotes.push(c.name + ' 流归 ' + state.players[oniHolder].name);
        }
      });
      removeCardsFromField(leftover.map(function (c) { return c.id; }));
    }

    const capturedLists = state.players.map(function (p) { return p.captured; });
    const details = Rules.calculateMushiSettlement(capturedLists);

    let winnerId = state.oya;
    if (details[0].totalDelta > details[1].totalDelta) winnerId = 0;
    else if (details[1].totalDelta > details[0].totalDelta) winnerId = 1;

    state.players.forEach(function (p, i) {
      if (state.scoringMode === 'chips') {
        p.score += details[i].totalDelta;
        if (p.score <= 0) state.matchEndedEarly = true;
      } else {
        p.score += details[i].totalDelta;
        if (p.score >= 100) state.matchEndedEarly = true;
      }
    });
    state.oya = winnerId;
    renderAll();

    const isFinal = state.matchEndedEarly || state.currentRound >= state.totalRounds;
    state.lastSettlement = {
      kind: 'mushi',
      roundKey: Date.now() + '_' + state.currentRound,
      title: details[0].totalDelta === details[1].totalDelta ? '本局平手' : (state.players[winnerId].name + ' 胜出'),
      subtitle: '第 ' + state.currentRound + ' 月 · 虫花札（基准 115 点）',
      note: nagareNotes.length > 0 ? ('流归：' + nagareNotes.join('，')) : null,
      isFinal: isFinal,
      finalBanner: isFinal ? buildFinalBanner() : null,
      capturedBySeat: buildCapturedForSettlement(),
      rows: state.players.map(function (p, i) {
        const d = details[i];
        return {
          id: p.id,
          name: p.name,
          isNextOya: p.id === state.oya,
          cardPts: d.cardPts,
          cardDelta: d.cardDelta,
          yakuText: d.yakuList.length > 0
            ? d.yakuList.map(function (y) { return y.name + '(+' + y.points + ')'; }).join('、')
            : '—',
          yakuIds: d.yakuList.map(function (y) { return y.id; }),
          yakuDelta: d.yakuDelta,
          totalDelta: d.totalDelta,
          score: p.score
        };
      })
    };

    showSettlementUI(state.lastSettlement, true);
    pushHostSync();
  }

  function settleRoppyakkenRound() {
    state.phase = 'ROUND_END';
    const capturedLists = state.players.map(function (p) { return p.captured; });
    const res = Rules.calculateRoppyakkenSettlement(capturedLists);

    const deltas = [0, 0];
    let title = '本局平手';
    let note = null;

    if (res.ichikoroHolder >= 0) {
      const w = res.ichikoroHolder;
      const l = 1 - w;
      state.matchEndedEarly = true;
      state.oya = w;
      if (state.scoringMode === 'chips') {
        state.players[w].score += 600;
        state.players[l].score -= 600;
        deltas[w] = 600;
        deltas[l] = -600;
      } else {
        state.players[w].score += 600;
        deltas[w] = 600;
      }
      title = state.players[w].name + ' · 一击必杀！';
      note = state.players[w].name + ' 达成「' + res.ichikoroYaku.name + '」，依六百间规则直接赢得整场优胜！';
    } else if (res.fuke) {
      title = '吹消（フケ · 无胜负）';
      note = state.players[res.fukeHolder].name + ' 除雨·桐外牌点仅 ' + res.details[res.fukeHolder].nonRainKiriPts + ' 点（≤30点），触发「フケ」，本局无胜负不计分！';
    } else if (res.winnerId >= 0) {
      const w = res.winnerId;
      const l = 1 - w;
      state.oya = w;
      if (state.scoringMode === 'chips') {
        state.players[w].score += res.diff;
        state.players[l].score -= res.diff;
        deltas[w] = res.diff;
        deltas[l] = -res.diff;
        if (state.players[l].score <= 0) state.matchEndedEarly = true;
      } else {
        state.players[w].score += res.diff;
        deltas[w] = res.diff;
        if (state.players[w].score >= 600) state.matchEndedEarly = true;
      }
      title = state.players[w].name + ' 胜出（+' + res.diff + ' 点）';
    }

    renderAll();

    // 六百间不设局数上限，一直打到达成 600 点 / 筹码归零 / 一击必杀为止
    const isFinal = state.matchEndedEarly;
    state.lastSettlement = {
      kind: 'roppyakken',
      roundKey: Date.now() + '_' + state.currentRound,
      ichikoroHolder: res.ichikoroHolder,
      fukeHolder: res.fukeHolder,
      title: title,
      subtitle: '第 ' + state.currentRound + ' 局 · 六百间结算',
      note: note,
      isFinal: isFinal,
      finalBanner: isFinal ? buildFinalBanner() : null,
      capturedBySeat: buildCapturedForSettlement(),
      rows: state.players.map(function (p, i) {
        const d = res.details[i];
        return {
          id: p.id,
          name: p.name,
          isNextOya: p.id === state.oya,
          cardPts: d.cardPts,
          yakuText: d.yakuList.length > 0
            ? d.yakuList.map(function (y) { return y.name + '(+' + y.points + ')'; }).join('、')
            : '—',
          yakuIds: d.yakuList.map(function (y) { return y.id; }),
          rawTotal: d.rawTotal,
          delta: deltas[i],
          score: p.score
        };
      })
    };

    showSettlementUI(state.lastSettlement, true);
    pushHostSync();
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildVerticalSettlementTable(players, metricRows) {
    let headCells = '<th class="v-label-col">项目</th>';
    players.forEach(function (p) {
      headCells += '<th class="v-player-col">' + escapeHtml(p.name)
        + (p.isNextOya ? '<span class="v-oya-tag">下局亲</span>' : '')
        + '</th>';
    });
    let bodyRows = '';
    metricRows.forEach(function (m) {
      let cells = '<th class="v-row-label">' + m.label + '</th>';
      players.forEach(function (p) {
        const res = m.render(p);
        const cls = res.cls ? (' class="' + res.cls + '"') : '';
        cells += '<td' + cls + '>' + res.html + '</td>';
      });
      bodyRows += '<tr' + (m.rowCls ? (' class="' + m.rowCls + '"') : '') + '>' + cells + '</tr>';
    });
    return '<table class="settlement-table vertical-table">'
      + '<thead><tr>' + headCells + '</tr></thead>'
      + '<tbody>' + bodyRows + '</tbody></table>';
  }

  function showSettlementUI(info, isController) {
    recordRoundStats(info);
    const colTitle = state.scoringMode === 'chips' ? '剩余筹码' : '累计';
    let html = '';

    if (info.kind === 'hanaawase' || info.kind === 'mushi') {
      const basePts = info.kind === 'mushi' ? 115 : 88;
      const footNote = info.kind === 'mushi'
        ? '虫花札共 40 张总札点 230（基准 115 点），出来役分由对手支付，率先累计 100 点或打满局数决胜。'
        : '花合总札点 264（每人基准 88 点），出来役由其余两家各支付对应点数。';
      html = buildVerticalSettlementTable(info.rows, [
        {
          label: '札点<small>基准' + basePts + '</small>',
          render: function (r) {
            const cardDeltaStr = (r.cardDelta >= 0 ? '+' : '') + r.cardDelta;
            return { cls: 'v-num', html: r.cardPts + ' <small class="v-sub">(' + cardDeltaStr + ')</small>' };
          }
        },
        {
          label: '出来役',
          render: function (r) {
            return { cls: 'v-yaku', html: r.yakuText };
          }
        },
        {
          label: '役收支',
          render: function (r) {
            const yakuDeltaStr = (r.yakuDelta >= 0 ? '+' : '') + r.yakuDelta;
            return { cls: 'v-num', html: yakuDeltaStr };
          }
        },
        {
          label: '本局净得',
          rowCls: 'v-highlight-row',
          render: function (r) {
            const cls = r.totalDelta > 0 ? 'delta-pos' : (r.totalDelta < 0 ? 'delta-neg' : 'delta-zero');
            const deltaStr = (r.totalDelta > 0 ? '+' : '') + r.totalDelta;
            return { cls: 'v-num ' + cls, html: deltaStr };
          }
        },
        {
          label: colTitle,
          rowCls: 'v-total-row',
          render: function (r) {
            return { cls: 'v-num v-total-val', html: String(r.score) + ' 点' };
          }
        }
      ])
        + (info.note ? ('<p class="settlement-note" style="color: var(--gold-soft);">' + escapeHtml(info.note) + '</p>') : '')
        + '<p class="settlement-note">' + footNote + '</p>';
    } else if (info.kind === 'roppyakken') {
      html = buildVerticalSettlementTable(info.rows, [
        {
          label: '札点',
          render: function (r) { return { cls: 'v-num', html: String(r.cardPts) }; }
        },
        {
          label: '出来役',
          render: function (r) { return { cls: 'v-yaku', html: r.yakuText }; }
        },
        {
          label: '本局合计',
          render: function (r) { return { cls: 'v-num', html: String(r.rawTotal) }; }
        },
        {
          label: '本局净得',
          rowCls: 'v-highlight-row',
          render: function (r) {
            const cls = r.delta > 0 ? 'delta-pos' : (r.delta < 0 ? 'delta-neg' : 'delta-zero');
            const deltaStr = r.delta > 0 ? ('+' + r.delta) : String(r.delta);
            return { cls: 'v-num ' + cls, html: deltaStr };
          }
        },
        {
          label: colTitle,
          rowCls: 'v-total-row',
          render: function (r) { return { cls: 'v-num v-total-val', html: String(r.score) + ' 点' }; }
        }
      ])
        + (info.note ? ('<p class="settlement-note" style="color: var(--gold-soft);">' + escapeHtml(info.note) + '</p>') : '')
        + '<p class="settlement-note">六百间按双方合计分差计入胜者累计分，率先达 600 点（或四光/七短一击必杀）获胜。</p>';
    } else {
      if (info.yakuList && info.yakuList.length > 0) {
        html += '<div class="yaku-list">' + info.yakuList.map(function (item) {
          return '<div class="yaku-item">'
            + '<span class="yaku-item-name">' + item.name + '</span>'
            + '<span class="yaku-item-pts">' + item.points + ' 文</span>'
            + '</div>';
        }).join('') + '</div>';
      }
      if (info.note) html += '<p class="settlement-note">' + escapeHtml(info.note) + '</p>';

      html += buildVerticalSettlementTable(info.standings, [
        {
          label: '本局得分',
          rowCls: 'v-highlight-row',
          render: function (s) {
            const cls = s.delta > 0 ? 'delta-pos' : (s.delta < 0 ? 'delta-neg' : 'delta-zero');
            const deltaStr = s.delta > 0 ? '+' + s.delta : String(s.delta);
            return { cls: 'v-num ' + cls, html: deltaStr + ' 文' };
          }
        },
        {
          label: colTitle,
          rowCls: 'v-total-row',
          render: function (s) {
            return { cls: 'v-num v-total-val', html: s.score + ' 文' };
          }
        }
      ]);
    }

    if (info.isFinal) {
      dom.settlementTitle.textContent = info.finalBanner;
      dom.settlementSubtitle.textContent = info.title + '（' + info.subtitle + '）';
      dom.btnNextRound.textContent = '再来一局';
      dom.btnReturnMenu.classList.remove('hidden');
    } else {
      dom.settlementTitle.textContent = info.title;
      dom.settlementSubtitle.textContent = info.subtitle;
      dom.btnNextRound.textContent = state.mode === 'roppyakken'
        ? ('进入第 ' + (state.currentRound + 1) + ' 局')
        : ('进入第 ' + (state.currentRound + 1) + ' 月');
      dom.btnReturnMenu.classList.add('hidden');
    }

    dom.btnNextRound.classList.toggle('hidden', !isController);
    dom.settlementWaitHost.classList.toggle('hidden', isController);
    if (!isController) dom.btnReturnMenu.classList.remove('hidden');

    dom.settlementBody.innerHTML = html;
    if (info.capturedBySeat && info.capturedBySeat.length > 0) {
      const isCompactMobile = window.innerWidth <= 720 || window.innerHeight <= 540;
      const capSection = document.createElement('div');
      capSection.className = 'settlement-captured-section' + (isCompactMobile ? ' is-collapsed' : '');
      info.capturedBySeat.forEach(function (entry) {
        const rowEl = document.createElement('div');
        rowEl.className = 'settlement-cap-row';
        const headEl = document.createElement('div');
        headEl.className = 'settlement-cap-header';
        headEl.innerHTML = '<strong>' + escapeHtml(entry.name) + '</strong><span>' + (entry.cards ? entry.cards.length : 0) + ' 张</span>';
        const areaEl = document.createElement('div');
        areaEl.className = 'captured-area settlement-captured';
        renderCapturedArea(areaEl, entry.cards || [], state.mode, state.ruleOpts);
        rowEl.appendChild(headEl);
        rowEl.appendChild(areaEl);
        capSection.appendChild(rowEl);
      });

      const toggleWrap = document.createElement('div');
      toggleWrap.className = 'settlement-cap-toggle-wrap';
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'btn-ghost btn-sm settlement-cap-toggle';
      toggleBtn.textContent = isCompactMobile ? '查看本局取札 ▾' : '收起本局取札 ▴';
      toggleBtn.addEventListener('click', function () {
        const collapsed = capSection.classList.toggle('is-collapsed');
        toggleBtn.textContent = collapsed ? '查看本局取札 ▾' : '收起本局取札 ▴';
      });
      toggleWrap.appendChild(toggleBtn);
      dom.settlementBody.appendChild(toggleWrap);
      dom.settlementBody.appendChild(capSection);
    }
    dom.settlementModal.classList.remove('hidden');
  }

  function handleNextRoundClick() {
    if (net.role === 'guest') return;
    const isMatchOver = state.matchEndedEarly || (state.mode !== 'roppyakken' && state.currentRound >= state.totalRounds);
    if (isMatchOver) {
      if (net.role === 'host') {
        const seatCfg = state.players.map(function (p) {
          return { id: p.id, name: p.name, isAI: p.isAI };
        });
        startMatch(true, seatCfg);
      } else {
        startMatch(false);
      }
    } else {
      state.currentRound += 1;
      startRound();
    }
  }

  // =========================================================================
  // Rendering
  // =========================================================================
  function renderCapturedArea(capEl, capturedCards, mode, ruleOpts) {
    capEl.innerHTML = '';
    const groups = Rules.groupCapturedCards(capturedCards);
    const order = ['hikari', 'tane', 'tanzaku', 'kasu'];
    const hasSake = capturedCards.some(function (c) { return c.id === '9_tane'; });
    const sakeCountsAsKasu = (mode === 'koikoi' && ruleOpts && ruleOpts.koikoiSakeAsKasu && hasSake);
    const effectiveKasuCount = groups.kasu.length + (sakeCountsAsKasu ? 1 : 0);

    let hasAny = false;

    order.forEach(function (key) {
      if (groups[key].length === 0) return;
      hasAny = true;
      const groupEl = document.createElement('div');
      groupEl.className = 'cap-group';
      if (groups[key].length >= 7) groupEl.classList.add('dense');
      groups[key].forEach(function (card) {
        const cardEl = Cards.renderCardElement(card, { upright: true });
        cardEl.title = card.name;
        groupEl.appendChild(cardEl);
      });
      capEl.appendChild(groupEl);

      if (mode === 'koikoi' && key === 'kasu' && effectiveKasuCount > 0) {
        capEl.appendChild(createKasuCountBadge(effectiveKasuCount, sakeCountsAsKasu, mode));
      }
    });

    if (mode === 'koikoi' && groups.kasu.length === 0 && effectiveKasuCount > 0) {
      hasAny = true;
      capEl.appendChild(createKasuCountBadge(effectiveKasuCount, true, mode));
    }

    if (!hasAny) {
      const empty = document.createElement('span');
      empty.className = 'cap-empty-placeholder';
      empty.textContent = '未取札';
      capEl.appendChild(empty);
    }

    if (mode !== 'koikoi' && capturedCards && capturedCards.length > 0) {
      const pts = mode === 'roppyakken'
        ? capturedCards.reduce(function (acc, c) { return acc + Rules.getRoppyakkenCardPts(c); }, 0)
        : capturedCards.reduce(function (acc, c) { return acc + (c.hanaPts || 0); }, 0);
      capEl.title = '当前已取札点：' + pts + ' 点';
    } else {
      capEl.removeAttribute('title');
    }

    // Dynamically tighten card overlap so captured cards ALWAYS stay in a single fixed row/column without wrapping or jumping
    if (!capEl.classList.contains('settlement-captured')) {
      capEl.style.removeProperty('--cap-overlap');
      requestAnimationFrame(function () {
        fitCapturedPile(capEl, mode);
      });
    }
  }

  function fitCapturedPile(capEl, mode) {
    if (!capEl || !capEl.isConnected) return;
    const groups = capEl.querySelectorAll('.cap-group');
    if (groups.length === 0) return;

    const isPortraitMobile = window.matchMedia && window.matchMedia('(orientation: portrait) and (max-width: 720px)').matches;
    const isVertical3POpp = isPortraitMobile && mode === 'hanaawase' && capEl.classList.contains('opponent-captured');

    if (isVertical3POpp) {
      const availH = Math.max(40, capEl.clientHeight - 4);
      groups.forEach(function (g) {
        const cards = g.querySelectorAll('.hf-card');
        if (cards.length <= 1) {
          g.style.removeProperty('--vcap-overlap');
          return;
        }
        const cardH = cards[0].getBoundingClientRect().height || 31;
        const maxStep = Math.floor((availH - cardH) / (cards.length - 1));
        const defaultStep = Math.round(cardH * 0.34);
        const step = Math.max(4, Math.min(defaultStep, maxStep));
        g.style.setProperty('--vcap-overlap', Math.round(step - cardH) + 'px');
      });
      return;
    }

    // Horizontal single-row fit: measure available width and tighten --cap-overlap if needed
    const availW = capEl.clientWidth;
    if (availW <= 0) return;
    const firstCard = capEl.querySelector('.hf-card');
    if (!firstCard) return;
    const cardW = firstCard.getBoundingClientRect().width || 30;
    const style = getComputedStyle(capEl);
    const gap = parseFloat(style.columnGap || style.gap) || 6;
    const badge = capEl.querySelector('.kasu-count-badge');
    const badgeW = badge ? (badge.getBoundingClientRect().width + 8) : 0;

    let totalOverlapCards = 0;
    groups.forEach(function (g) {
      const n = g.querySelectorAll('.hf-card').length;
      if (n > 1) totalOverlapCards += (n - 1);
    });
    if (totalOverlapCards === 0) return;

    const fixedW = groups.length * (cardW + 6) + Math.max(0, groups.length - 1) * gap + badgeW + 6;
    const isPlayer = capEl.classList.contains('player-captured');
    const defaultOverlap = isPortraitMobile ? (isPlayer ? -16 : -15) : (isPlayer ? -28 : -24);
    const defaultStep = Math.max(4, cardW + defaultOverlap);
    const neededW = fixedW + totalOverlapCards * defaultStep;

    if (neededW > availW) {
      const maxStep = Math.floor((availW - fixedW) / totalOverlapCards);
      const step = Math.max(3, Math.min(defaultStep, maxStep));
      capEl.style.setProperty('--cap-overlap', Math.round(step - cardW) + 'px');
    } else {
      capEl.style.removeProperty('--cap-overlap');
    }
  }

  function createKasuCountBadge(count, includesSake, mode) {
    const badge = document.createElement('span');
    badge.className = 'kasu-count-badge';
    if (includesSake) badge.classList.add('includes-sake');
    if (mode === 'koikoi' && count >= 10) badge.classList.add('ready-yaku');
    badge.textContent = String(count);
    badge.title = includesSake ? ('素札 ' + count + ' 张（含菊上杯）') : ('素札 ' + count + ' 张');
    return badge;
  }

  function attachPlayableHoverFieldMatch(handCardEl, matchedCards) {
    const matchedIds = (matchedCards || []).map(function (c) { return c.id; });
    handCardEl.addEventListener('mouseenter', function () {
      if (!state.highlightPlayable || matchedIds.length === 0) return;
      matchedIds.forEach(function (cid) {
        const fe = dom.fieldArea.querySelector('.hf-card[data-card-id="' + cid + '"]');
        if (fe) fe.classList.add('hint-match-field');
      });
    });
    handCardEl.addEventListener('mouseleave', function () {
      const fieldEls = dom.fieldArea.querySelectorAll('.hf-card.hint-match-field');
      fieldEls.forEach(function (fe) { fe.classList.remove('hint-match-field'); });
    });
  }

  function renderAll() {
    applyDeckColor();
    dom.hudRoundLabel.textContent = state.mode === 'roppyakken'
      ? ('第 ' + state.currentRound + ' 局 · 目标600点')
      : ('第 ' + state.currentRound + ' 月 / ' + state.totalRounds);
    renderSeats();
    renderDeckAndCounts();
    renderField();
  }

  function updateRoleBadge(el, orderOffset, numPlayers, isHidden) {
    if (!el) return;
    el.classList.toggle('hidden', Boolean(isHidden));
    el.classList.remove('is-naka', 'is-ko');

    if (orderOffset === 0) {
      el.textContent = '亲';
      el.title = '亲（第 1 顺位先手）';
    } else if (numPlayers === 3 && orderOffset === 1) {
      el.classList.add('is-naka');
      el.textContent = '中';
      el.title = '中 / 胴二（第 2 顺位）';
    } else if (numPlayers === 3) {
      el.classList.add('is-ko');
      el.textContent = '尾';
      el.title = '尾 / 末家（第 3 顺位）';
    } else {
      el.classList.add('is-ko');
      el.textContent = '子';
      el.title = '子（后手）';
    }
  }

  function renderSeats() {
    const unit = state.mode === 'koikoi' ? ' 文' : ' 点';
    const numPlayers = state.players.length;
    const fieldMonths = {};
    getFieldCards().forEach(function (c) { fieldMonths[c.month] = true; });

    state.players.forEach(function (player) {
      const seatEl = document.getElementById('seat-' + player.id);
      const nameEl = document.getElementById('name-' + player.id);
      const scoreEl = document.getElementById('score-' + player.id);
      const oyaEl = document.getElementById('oya-' + player.id);
      const kkEl = document.getElementById('koikoi-badge-' + player.id);
      const handEl = document.getElementById('hand-' + player.id);
      const capEl = document.getElementById('captured-' + player.id);
      if (!seatEl) return;

      seatEl.classList.toggle('active-turn', state.currentPlayer === player.id && state.phase !== 'ROUND_END' && state.phase !== 'OYA_DRAW');
      nameEl.textContent = player.name;
      scoreEl.textContent = player.score + unit;
      const offset = (player.id - state.oya + numPlayers) % numPlayers;
      updateRoleBadge(oyaEl, offset, numPlayers, state.phase === 'OYA_DRAW');
      kkEl.classList.toggle('hidden', !player.calledKoiKoi);

      handEl.innerHTML = '';
      if (player.id !== 0) {
        player.hand.forEach(function () {
          handEl.appendChild(Cards.renderCardElement(null, { faceDown: true }));
        });
      } else {
        const canInteract = state.currentPlayer === 0
          && (state.phase === 'PLAY_HAND' || state.phase === 'PICK_FIELD_FOR_HAND');
        player.hand.forEach(function (card) {
          const el = Cards.renderCardElement(card);
          if (canInteract) {
            el.classList.add('playable');
            const matchedCards = (state.highlightPlayable && state.phase === 'PLAY_HAND')
              ? Rules.getMatchingFieldCards(getFieldCards(), card, state.mode, false)
              : [];
            if (matchedCards.length > 0) {
              el.classList.add('hint-playable');
              attachPlayableHoverFieldMatch(el, matchedCards);
            }
            el.addEventListener('click', function () {
              onPlayerHandCardClick(card);
            });
          }
          if (state.pendingHandCard && state.pendingHandCard.id === card.id) {
            el.classList.add('selected-hand');
          }
          handEl.appendChild(el);
        });
      }

      renderCapturedArea(capEl, player.captured, state.mode, state.ruleOpts);
    });
  }

  function renderDeckAndCounts() {
    dom.deckCount.textContent = '山札 ' + state.deck.length;
    dom.deckStack.classList.toggle('empty', state.deck.length === 0);
  }

  function renderFieldSlotsGeneric(slots, isPicking, matchingTargets, highlightedIds) {
    dom.fieldArea.innerHTML = '';
    dom.fieldArea.classList.toggle('picking-mode', isPicking);

    (slots || []).forEach(function (slot) {
      const slotEl = document.createElement('div');
      slotEl.className = 'field-slot';

      if (!slot || !slot.cards || slot.cards.length === 0) {
        slotEl.classList.add('empty');
        dom.fieldArea.appendChild(slotEl);
        return;
      }

      if (slot.cards.length >= 3) slotEl.classList.add('triple-stack');

      slot.cards.forEach(function (card) {
        const el = Cards.renderCardElement(card);
        if (isPicking && matchingTargets.indexOf(card.id) >= 0) {
          el.classList.add('pick-target');
          el.addEventListener('click', function () { onFieldCardClick(card); });
        }
        if (highlightedIds.indexOf(card.id) >= 0) el.classList.add('just-matched');
        if (state.hiddenFieldCardIds && state.hiddenFieldCardIds.indexOf(card.id) >= 0) {
          el.classList.add('anim-hidden-dest');
        }
        slotEl.appendChild(el);
      });

      dom.fieldArea.appendChild(slotEl);
    });
  }

  function renderField() {
    const isPicking = state.currentPlayer === 0
      && (state.phase === 'PICK_FIELD_FOR_HAND' || state.phase === 'PICK_FIELD_FOR_DRAW');
    renderFieldSlotsGeneric(state.fieldSlots, isPicking, state.matchingTargets, state.highlightedIds);
  }

  function showPreviewCard(card, caption) {
    state.previewInfo = { card: card, caption: caption || '翻札' };
    renderPreviewSlot(card, caption || '翻札');
  }

  function renderPreviewSlot(card, caption) {
    dom.drawnPreviewSlot.innerHTML = '';
    const label = document.createElement('span');
    label.className = 'drawn-preview-label';
    label.textContent = caption || '翻札';
    dom.drawnPreviewSlot.appendChild(label);
    dom.drawnPreviewSlot.appendChild(Cards.renderCardElement(card));
    dom.drawnPreviewSlot.classList.remove('hidden');
  }

  function clearDrawnPreview() {
    state.previewInfo = null;
    dom.drawnPreviewSlot.classList.add('hidden');
    dom.drawnPreviewSlot.innerHTML = '';
  }

  function setTurnBanner(text, isAction) {
    state.turnBannerText = text;
    state.turnBannerIsAction = Boolean(isAction);
    dom.turnBanner.textContent = text;
    dom.turnBanner.classList.toggle('is-action', Boolean(isAction));
  }

  function showCallout(text) {
    if (net.role === 'host') {
      state.lastCalloutSeq += 1;
      state.lastCalloutText = text;
    }
    dom.tableCallout.textContent = text;
    dom.tableCallout.classList.remove('hidden');
    void dom.tableCallout.offsetWidth;
    clearTimeout(showCallout._timer);
    showCallout._timer = setTimeout(function () {
      dom.tableCallout.classList.add('hidden');
    }, 1150);
  }

  // =========================================================================
  // Online Multiplayer (2P Koi-Koi & 3P Hana-Awase)
  // =========================================================================
  function apiUrl(path) {
    const base = (net.serverBase || '').replace(/\/+$/, '');
    return base + path;
  }

  function wsUrl(path) {
    const base = (net.serverBase || window.location.origin || '').replace(/\/+$/, '');
    const wsBase = base.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
    return wsBase + path;
  }

  function closeNetWebSocket() {
    if (net.wsPingTimer) {
      clearInterval(net.wsPingTimer);
      net.wsPingTimer = null;
    }
    if (net.wsReconnectTimer) {
      clearTimeout(net.wsReconnectTimer);
      net.wsReconnectTimer = null;
    }
    if (net.ws) {
      const oldWs = net.ws;
      net.ws = null;
      try { oldWs.onclose = null; oldWs.onmessage = null; oldWs.close(1000, 'leave'); } catch (e) {}
    }
  }

  function stopNetPolling() {
    if (net.pollTimer) {
      clearInterval(net.pollTimer);
      net.pollTimer = null;
    }
    closeNetWebSocket();
  }

  function sendLeaveBestEffort() {
    if (net.role === 'offline' || !net.roomId || !net.token) return;
    if (net.ws && net.ws.readyState === 1) {
      try { net.ws.send(JSON.stringify({ type: 'leave' })); } catch (e) {}
    }
    fetch(apiUrl('/api/room/leave'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomId: net.roomId, token: net.token })
    }).catch(function () {});
  }

  function resetOnlineState() {
    sendLeaveBestEffort();
    stopNetPolling();
    net.role = 'offline';
    net.useWebSocket = false;
    net.serverBase = '';
    net.roomId = '';
    net.token = '';
    net.mySeatId = 0;
    net.guestSeats = [];
    net.matchStarted = false;
    net.lastActionId = 0;
    net.lastGuestSeq = 0;
    net.guestPendingHandCard = null;
    net.guestMatchingTargets = [];
    net.guestLatestSnapshot = null;

    dom.hudOnlineTag.classList.add('hidden');
    if (dom.btnQuickChat) dom.btnQuickChat.classList.add('hidden');
    if (dom.quickChatMenu) dom.quickChatMenu.classList.add('hidden');
    dom.hostRoomInfo.classList.add('hidden');
    dom.hostSetupFields.classList.remove('hidden');
    dom.btnHostStartAiFill.classList.add('hidden');
  }

  // Build perspective-rotated privacy-safe snapshot for any remote Guest seat (1 or 2)
  function buildSnapshotForSeat(seatId) {
    const numPlayers = state.players.length;
    const me = state.players[seatId];
    if (!me) return null;

    const curPlayer = state.players[state.currentPlayer];
    const isMyTurn = state.currentPlayer === seatId;

    let banner = state.turnBannerText;
    let isAction = false;
    if (state.phase === 'OYA_DRAW') {
      banner = '抽牌定庄';
      isAction = true;
    } else if (state.phase === 'PLAY_HAND') {
      banner = isMyTurn ? '你的回合 · 请出牌' : ('等待 ' + curPlayer.name + ' 出牌…');
      isAction = isMyTurn;
    } else if (state.phase === 'PICK_FIELD_FOR_DRAW') {
      banner = isMyTurn ? '翻出同月双牌 · 请选择配对场札' : ('等待 ' + curPlayer.name + ' 选择场札…');
      isAction = isMyTurn;
    } else if (state.phase === 'KOIKOI_CHOICE') {
      banner = isMyTurn ? '已成役 · 请抉择' : (curPlayer.name + ' 已成役，等待抉择…');
      isAction = isMyTurn;
    }

    // Opponents in cyclic turn order starting after seatId
    const opponents = [];
    for (let offset = 1; offset < numPlayers; offset++) {
      const oppSeat = (seatId + offset) % numPlayers;
      const opp = state.players[oppSeat];
      opponents.push({
        seatId: opp.id,
        name: opp.name,
        score: opp.score,
        handCount: opp.hand.length,
        captured: opp.captured,
        calledKoiKoi: opp.calledKoiKoi,
        isOya: state.oya === opp.id,
        orderOffset: (opp.id - state.oya + numPlayers) % numPlayers,
        isActiveTurn: state.currentPlayer === opp.id
      });
    }

    return {
      mode: state.mode,
      seatId: seatId,
      numPlayers: numPlayers,
      totalRounds: state.totalRounds,
      currentRound: state.currentRound,
      scoringMode: state.scoringMode,
      ruleOpts: state.ruleOpts,
      phase: state.phase,
      isMyTurn: isMyTurn,
      oyaIsMe: state.oya === seatId,
      myOrderOffset: (seatId - state.oya + numPlayers) % numPlayers,
      bannerText: banner,
      bannerIsAction: isAction,
      me: {
        seatId: me.id,
        name: me.name,
        score: me.score,
        hand: me.hand,
        captured: me.captured,
        calledKoiKoi: me.calledKoiKoi
      },
      opponents: opponents,
      deckCount: state.deck.length,
      fieldSlots: state.fieldSlots,
      matchingTargets: isMyTurn && state.phase === 'PICK_FIELD_FOR_DRAW' ? state.matchingTargets : [],
      highlightedIds: state.highlightedIds,
      previewInfo: state.previewInfo,
      calloutSeq: state.lastCalloutSeq,
      calloutText: state.lastCalloutText,
      chatSeq: state.lastChatSeq,
      chatSeatId: state.lastChatSeatId,
      chatText: state.lastChatText,
      soundSeq: state.lastSoundSeq,
      soundType: state.lastSoundType,
      animEvent: state.lastAnimEvent,
      koikoiModal: (state.guestKoiKoiModal && state.guestKoiKoiModal.seatId === seatId) ? state.guestKoiKoiModal : null,
      settlement: state.lastSettlement,
      oyaData: state.phase === 'OYA_DRAW' ? {
        poolCount: state.oyaPool.length,
        picks: state.oyaPicks,
        resolved: state.oyaResolved,
        tie: state.oyaTie,
        winnerId: state.oyaWinnerId,
        players: state.players.map(function (p) {
          return {
            id: p.id,
            name: p.name,
            card: state.oyaResolved && state.oyaPicks[p.id] !== undefined
              ? state.oyaPool[state.oyaPicks[p.id]]
              : null
          };
        })
      } : null
    };
  }

  function pushHostSync() {
    if (net.role !== 'host' || !net.roomId || !net.token) return;
    if (state.players.length < 2) return;
    const snapshots = {};
    state.players.forEach(function (p) {
      if (p.id > 0 && !p.isAI) {
        const snap = buildSnapshotForSeat(p.id);
        if (snap) snapshots[String(p.id)] = snap;
      }
    });
    if (net.ws && net.ws.readyState === 1) {
      try {
        net.ws.send(JSON.stringify({
          type: 'host_sync',
          started: true,
          snapshots: snapshots
        }));
        return;
      } catch (e) {}
    }
    fetch(apiUrl('/api/room/host_sync'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomId: net.roomId,
        token: net.token,
        started: true,
        snapshots: snapshots
      })
    }).catch(function () {});
  }

  function renderHostRoster(guests) {
    const maxP = net.onlineMode === 'hanaawase' ? 3 : 2;
    let html = '<div class="roster-item ready"><span>席位 1 · ' + escapeHtml(net.hostName) + '</span><span class="roster-badge">房主 · 已就绪</span></div>';
    for (let sid = 1; sid < maxP; sid++) {
      const g = (guests || []).find(function (x) { return x.seatId === sid; });
      if (g && g.joined && !g.left) {
        html += '<div class="roster-item ready"><span>席位 ' + (sid + 1) + ' · ' + escapeHtml(g.name) + '</span><span class="roster-badge">已加入</span></div>';
      } else {
        html += '<div class="roster-item"><span>席位 ' + (sid + 1) + '</span><span class="roster-badge">等待好友加入…</span></div>';
      }
    }
    dom.hostRoster.innerHTML = html;
  }

  const PUBLIC_RELAY_URL = 'https://hanafuda.cosinite.top';

  function resolveDefaultRelayBase() {
    try {
      const origin = window.location.origin || '';
      if (origin === PUBLIC_RELAY_URL) return '';
      // If user opened directly from a non-localhost web/FRP share link with ?room=, use same origin
      const host = window.location.hostname || '';
      const isLocalShell = !host || host === 'localhost' || host === '127.0.0.1' || window.location.protocol === 'file:';
      if (!isLocalShell && new URLSearchParams(window.location.search).get('room')) return '';
    } catch (e) {}
    return PUBLIC_RELAY_URL;
  }

  async function hostCreateRoom() {
    net.hostName = dom.inputHostName.value.trim() || '房主';
    const usePublic = net.serverMode !== 'local';
    net.serverBase = usePublic ? (window.location.origin === PUBLIC_RELAY_URL ? '' : PUBLIC_RELAY_URL) : '';
    try {
      const res = await fetch(apiUrl('/api/room/create'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostName: net.hostName, mode: net.onlineMode })
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || '创建失败');

      net.role = 'host';
      net.mySeatId = 0;
      net.roomId = data.roomId;
      net.token = data.hostToken;
      net.lastActionId = 0;
      net.matchStarted = false;
      net.guestSeats = [];

      let shareUrl;
      if (usePublic || data.relay) {
        shareUrl = PUBLIC_RELAY_URL + '/?room=' + data.roomId;
        if (dom.hostLinkLabel) dom.hostLinkLabel.textContent = '好友直连链接（公网免穿透，手机/电脑均可加入）';
        if (dom.hostTunnelTip) dom.hostTunnelTip.classList.add('hidden');
      } else {
        const lanHost = (data.lanIps && data.lanIps.length > 0) ? data.lanIps[0] : '127.0.0.1';
        shareUrl = 'http://' + lanHost + ':' + data.port + '/?room=' + data.roomId;
        if (dom.hostLinkLabel) dom.hostLinkLabel.textContent = '局域网直连链接（同一 Wi-Fi / 局域网）';
        if (dom.hostTunnelTip) dom.hostTunnelTip.classList.remove('hidden');
        dom.hostPortCode.textContent = String(data.port);
        dom.hostTunnelRoom.textContent = data.roomId;
      }

      dom.hostRoomModeTag.textContent = (MODE_LABELS[net.onlineMode] || '来来') + ' · ' + (net.onlineMode === 'hanaawase' ? '3人' : '2人');
      dom.hostRoomCode.textContent = data.roomId;
      dom.hostLanUrl.value = shareUrl;
      dom.hostWaitStatus.textContent = net.onlineMode === 'hanaawase'
        ? '等待好友加入房间（1/3）…'
        : '等待好友加入房间（1/2）…';
      const initMaxP = net.onlineMode === 'hanaawase' ? 3 : 2;
      if (net.allowAiFillOption) {
        dom.btnHostStartAiFill.textContent = '补 ' + (initMaxP - 1) + ' 名 AI 立即开局';
        dom.btnHostStartAiFill.classList.remove('hidden');
      } else {
        dom.btnHostStartAiFill.classList.add('hidden');
      }
      renderHostRoster([]);

      dom.hostSetupFields.classList.add('hidden');
      dom.hostRoomInfo.classList.remove('hidden');

      net.useWebSocket = Boolean(data.ws && typeof WebSocket !== 'undefined');
      if (net.useWebSocket) {
        connectRoomWebSocket('host');
      } else {
        startHostPolling();
      }
    } catch (err) {
      alert(usePublic
        ? '连接公网联机服务器失败，请检查网络或确认 hanafuda.cosinite.top 已部署生效。'
        : '当前环境无法开启本地局域网房主服务（手机端请选择「公网中转」，PC 端请使用桌面程序启动）。');
    }
  }

  function launchOnlineMatchFromHost(allowAiFill) {
    if (net.role !== 'host' || net.matchStarted) return;
    net.matchStarted = true;
    const maxP = net.onlineMode === 'hanaawase' ? 3 : 2;
    const seatCfg = [{ id: 0, name: net.hostName, isAI: false }];

    for (let sid = 1; sid < maxP; sid++) {
      const g = net.guestSeats.find(function (x) { return x.seatId === sid && x.joined && !x.left; });
      if (g) {
        seatCfg.push({ id: sid, name: g.name, isAI: false });
      } else if (allowAiFill) {
        const aiLabel = maxP === 2 ? '电脑 (AI)' : ((sid === 1 ? '东家' : '西家') + ' (AI)');
        seatCfg.push({ id: sid, name: aiLabel, isAI: true });
      }
    }

    startMatch(true, seatCfg);
  }

  function handleHostPollData(data) {
    if (!data || net.role !== 'host') return;
    if (data.guests) {
      net.guestSeats = data.guests;
      if (!net.matchStarted) {
        renderHostRoster(net.guestSeats);
        const joinedCount = 1 + net.guestSeats.filter(function (g) { return g.joined && !g.left; }).length;
        const maxP = data.maxPlayers || (net.onlineMode === 'hanaawase' ? 3 : 2);
        dom.hostWaitStatus.textContent = '当前人数：' + joinedCount + ' / ' + maxP;

        const missing = maxP - joinedCount;
        if (net.allowAiFillOption && missing > 0) {
          dom.btnHostStartAiFill.textContent = '补 ' + missing + ' 名 AI 立即开局';
          dom.btnHostStartAiFill.classList.remove('hidden');
        } else {
          dom.btnHostStartAiFill.classList.add('hidden');
        }

        if (joinedCount >= maxP) {
          dom.hostWaitStatus.textContent = '人数已齐，正在进入抽牌定庄…';
          setTimeout(function () { launchOnlineMatchFromHost(false); }, 450);
        }
      } else {
        net.guestSeats.forEach(function (g) {
          if (g.joined && g.left) {
            setTurnBanner(g.name + ' 已离开房间', false);
          }
        });
      }
    }
    if (data.actions && data.actions.length > 0) {
      data.actions.forEach(function (item) {
        if (item.id > net.lastActionId) {
          net.lastActionId = item.id;
          processGuestActionOnHost(item.seatId, item.action);
        }
      });
    }
  }

  function handleGuestStateData(data) {
    if (!data || net.role !== 'guest') return;
    if (data.hostLeft) {
      setTurnBanner(net.hostName + ' 已解散房间', false);
      stopNetPolling();
      return;
    }
    if (!net.guestLatestSnapshot && data.roster) {
      const joined = data.roster.filter(function (r) { return r.joined; }).length;
      setTurnBanner('已入座（' + joined + '/' + data.maxPlayers + ' 人），等待房主开局…', false);
    }
    if (data.snapshot && data.seq > net.lastGuestSeq) {
      net.lastGuestSeq = data.seq;
      net.guestLatestSnapshot = data.snapshot;
      renderGuestSnapshot(data.snapshot);
    }
  }

  function connectRoomWebSocket(role) {
    closeNetWebSocket();
    if (net.role !== role || !net.roomId || !net.token) return;
    const url = wsUrl('/api/room/ws?room=' + encodeURIComponent(net.roomId)
      + '&role=' + encodeURIComponent(role)
      + '&token=' + encodeURIComponent(net.token));
    let sock;
    try {
      sock = new WebSocket(url);
    } catch (e) {
      if (role === 'host') startHostPolling();
      else startGuestPolling();
      return;
    }
    net.ws = sock;

    sock.onopen = function () {
      if (net.ws !== sock) return;
      if (net.wsPingTimer) clearInterval(net.wsPingTimer);
      net.wsPingTimer = setInterval(function () {
        if (net.ws === sock && sock.readyState === 1) {
          try { sock.send(JSON.stringify({ type: 'ping' })); } catch (e) {}
        }
      }, 25000);
      if (role === 'host' && net.matchStarted) {
        pushHostSync();
      }
    };

    sock.onmessage = function (evt) {
      if (net.ws !== sock) return;
      let msg;
      try { msg = JSON.parse(evt.data); } catch (e) { return; }
      if (!msg) return;
      if (role === 'host') {
        if (msg.type === 'host_state' || msg.type === 'host_actions') {
          handleHostPollData(msg);
        }
      } else if (role === 'guest') {
        if (msg.type === 'guest_state') {
          handleGuestStateData(msg);
        }
      }
    };

    sock.onclose = function () {
      if (net.ws !== sock) return;
      net.ws = null;
      if (net.wsPingTimer) { clearInterval(net.wsPingTimer); net.wsPingTimer = null; }
      if (net.role === role && net.useWebSocket) {
        net.wsReconnectTimer = setTimeout(function () {
          if (net.role === role && net.useWebSocket) connectRoomWebSocket(role);
        }, 1500);
      }
    };
  }

  function startHostPolling() {
    stopNetPolling();

    net.pollTimer = setInterval(async function () {
      if (net.role !== 'host') return;
      try {
        const url = apiUrl('/api/room/host_poll?room=' + encodeURIComponent(net.roomId)
          + '&token=' + encodeURIComponent(net.token)
          + '&afterActionId=' + net.lastActionId);
        const res = await fetch(url);
        const data = await res.json();
        if (!data.ok) return;
        handleHostPollData(data);
      } catch (e) {}
    }, 280);
  }

  function processGuestActionOnHost(seatId, action) {
    if (!action || net.role !== 'host') return;

    if (action.type === 'QUICK_CHAT' && action.text) {
      const txt = String(action.text).slice(0, 16);
      state.lastChatSeq += 1;
      state.lastChatSeatId = seatId;
      state.lastChatText = txt;
      showSeatChatBubble(seatId, txt);
      pushHostSync();
      return;
    }

    if (action.type === 'OYA_PICK' && state.phase === 'OYA_DRAW') {
      handleOyaPick(seatId, Number(action.index));
      return;
    }

    if (state.currentPlayer !== seatId) return;

    if (action.type === 'PLAY_HAND' && state.phase === 'PLAY_HAND') {
      const guest = state.players[seatId];
      if (!guest) return;
      const card = guest.hand.find(function (c) { return c.id === action.cardId; });
      if (!card) return;
      const fieldCards = getFieldCards();
      const target = action.targetFieldCardId
        ? fieldCards.find(function (f) { return f.id === action.targetFieldCardId; })
        : null;
      executeHandAndDrawTurn(seatId, card, target, state.sessionToken);
      return;
    }

    if (action.type === 'PICK_FIELD_FOR_DRAW' && state.phase === 'PICK_FIELD_FOR_DRAW' && state.pendingDrawnCard) {
      if (state.matchingTargets.indexOf(action.targetFieldCardId) < 0) return;
      const target = getFieldCards().find(function (f) { return f.id === action.targetFieldCardId; });
      if (!target) return;
      const drawn = state.pendingDrawnCard;
      state.pendingDrawnCard = null;
      state.matchingTargets = [];
      resolveDrawnCardMatch(seatId, drawn, target, state.sessionToken);
      return;
    }

    if (action.type === 'KOIKOI_CHOICE' && state.phase === 'KOIKOI_CHOICE') {
      applyKoiKoiChoiceForPlayer(seatId, Boolean(action.continueGame));
    }
  }

  // =========================================================================
  // Guest Client Side (Works for both 2P Koi-Koi & 3P Hana-Awase)
  // =========================================================================
  async function guestJoinRoom() {
    const guestName = dom.inputGuestName.value.trim();
    const serverUrl = dom.inputServerUrl.value.trim().replace(/\/+$/, '');
    const roomId = dom.inputRoomCode.value.trim();

    dom.joinErrorMsg.classList.add('hidden');
    if (!roomId) {
      dom.joinErrorMsg.textContent = '请输入 4 位房间号';
      dom.joinErrorMsg.classList.remove('hidden');
      return;
    }

    net.serverBase = serverUrl || resolveDefaultRelayBase();
    try {
      const res = await fetch(apiUrl('/api/room/join'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: roomId, guestName: guestName })
      });
      const data = await res.json();
      if (!data.ok) {
        dom.joinErrorMsg.textContent = data.error || '加入房间失败';
        dom.joinErrorMsg.classList.remove('hidden');
        return;
      }

      net.role = 'guest';
      net.onlineMode = data.mode;
      net.roomId = data.roomId;
      net.token = data.guestToken;
      net.mySeatId = data.seatId;
      net.hostName = data.hostName || '房主';
      net.lastGuestSeq = 0;
      net.lastPlayedSoundSeq = 0;
      net.lastShownCalloutSeq = 0;
      net.lastShownChatSeq = 0;
      net.lastPlayedAnimSeq = 0;
      net.guestPendingHandCard = null;
      net.guestMatchingTargets = [];
      net.guestLatestSnapshot = null;

      state.mode = data.mode;
      dom.onlineModal.classList.add('hidden');
      dom.menuScreen.classList.add('hidden');
      dom.gameTable.classList.remove('hidden');
      dom.gameTable.dataset.mode = data.mode;
      dom.seat2.classList.toggle('hidden', data.mode !== 'hanaawase');
      dom.hudModeName.textContent = MODE_LABELS[data.mode] || '来来';
      dom.hudOnlineTag.classList.remove('hidden');
      dom.hudOnlineTag.textContent = '联机 · 房' + net.roomId;
      if (dom.btnQuickChat) dom.btnQuickChat.classList.remove('hidden');
      setTurnBanner('已加入房间，等待房主开局…', false);

      net.useWebSocket = Boolean(data.ws && typeof WebSocket !== 'undefined');
      if (net.useWebSocket) {
        connectRoomWebSocket('guest');
      } else {
        startGuestPolling();
      }
    } catch (err) {
      dom.joinErrorMsg.textContent = '连接房主服务器失败，请检查地址与 HTTPS/穿透设置：' + err.message;
      dom.joinErrorMsg.classList.remove('hidden');
    }
  }

  function startGuestPolling() {
    stopNetPolling();
    net.pollTimer = setInterval(async function () {
      if (net.role !== 'guest') return;
      try {
        const url = apiUrl('/api/room/guest_poll?room=' + encodeURIComponent(net.roomId)
          + '&token=' + encodeURIComponent(net.token)
          + '&afterSeq=' + net.lastGuestSeq);
        const res = await fetch(url);
        const data = await res.json();
        if (!data.ok) {
          setTurnBanner('房间已关闭或连接断开', false);
          stopNetPolling();
          return;
        }
        handleGuestStateData(data);
      } catch (e) {}
    }, 260);
  }

  function sendGuestAction(action) {
    if (net.role !== 'guest') return;
    if (net.ws && net.ws.readyState === 1) {
      try {
        net.ws.send(JSON.stringify({ type: 'action', action: action }));
        return;
      } catch (e) {}
    }
    fetch(apiUrl('/api/room/action'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomId: net.roomId, token: net.token, action: action })
    }).catch(function () {});
  }

  function onGuestHandCardClick(card) {
    const snap = net.guestLatestSnapshot;
    if (!snap || !snap.isMyTurn || snap.phase !== 'PLAY_HAND') return;

    if (net.guestPendingHandCard && net.guestPendingHandCard.id === card.id) {
      net.guestPendingHandCard = null;
      net.guestMatchingTargets = [];
      renderGuestSnapshot(snap);
      return;
    }

    const fieldCards = getFieldCardsFromSlots(snap.fieldSlots);
    const matches = Rules.getMatchingFieldCards(fieldCards, card, snap.mode, false);
    const isTripleSameMonth = matches.length === 3 && matches.every(function (m) { return m.month === card.month; });
    const needsPick = matches.length >= 2 && !isTripleSameMonth && !(matches.length === 2 && areAllKasu(matches) && matches[0].month === matches[1].month);
    if (needsPick) {
      net.guestPendingHandCard = card;
      net.guestMatchingTargets = matches.map(function (c) { return c.id; });
      setTurnBanner('请选择一张场札配对', true);
      renderGuestSnapshot(snap);
      return;
    }

    net.guestPendingHandCard = null;
    net.guestMatchingTargets = [];
    const targetId = matches.length > 0 ? matches[0].id : null;
    sendGuestAction({ type: 'PLAY_HAND', cardId: card.id, targetFieldCardId: targetId });
  }

  function onGuestFieldCardClick(fieldCard) {
    const snap = net.guestLatestSnapshot;
    if (!snap || !snap.isMyTurn) return;

    if (net.guestPendingHandCard && net.guestMatchingTargets.indexOf(fieldCard.id) >= 0) {
      const cardId = net.guestPendingHandCard.id;
      net.guestPendingHandCard = null;
      net.guestMatchingTargets = [];
      sendGuestAction({ type: 'PLAY_HAND', cardId: cardId, targetFieldCardId: fieldCard.id });
    } else if (snap.phase === 'PICK_FIELD_FOR_DRAW' && snap.matchingTargets.indexOf(fieldCard.id) >= 0) {
      sendGuestAction({ type: 'PICK_FIELD_FOR_DRAW', targetFieldCardId: fieldCard.id });
    }
  }

  function renderGuestSnapshot(snap) {
    state.mode = snap.mode;
    state.totalRounds = snap.totalRounds;
    state.currentRound = snap.currentRound;
    state.scoringMode = snap.scoringMode;
    state.ruleOpts = snap.ruleOpts;
    applyDeckColor();

    const unit = snap.mode === 'koikoi' ? ' 文' : ' 点';
    dom.gameTable.dataset.mode = snap.mode;
    dom.hudModeName.textContent = MODE_LABELS[snap.mode] || '来来';
    dom.seat2.classList.toggle('hidden', snap.opponents.length < 2);

    if (!snap.isMyTurn || snap.phase !== 'PLAY_HAND') {
      net.guestPendingHandCard = null;
      net.guestMatchingTargets = [];
    }

    if (snap.soundSeq > net.lastPlayedSoundSeq) {
      net.lastPlayedSoundSeq = snap.soundSeq;
      if (snap.soundType === 'slap') Audio.playSlap();
      else if (snap.soundType === 'flip') Audio.playFlip();
      else if (snap.soundType === 'clapper') Audio.playClapper();
    }
    if (snap.calloutSeq > net.lastShownCalloutSeq && snap.calloutText) {
      net.lastShownCalloutSeq = snap.calloutSeq;
      showCallout(snap.calloutText);
    }
    if (snap.chatSeq > net.lastShownChatSeq && snap.chatText) {
      net.lastShownChatSeq = snap.chatSeq;
      if (snap.chatSeatId === snap.seatId) {
        showSeatChatBubble(0, snap.chatText);
      } else {
        const oppIdx = snap.opponents.findIndex(function (o) { return o.seatId === snap.chatSeatId; });
        if (oppIdx >= 0) showSeatChatBubble(oppIdx + 1, snap.chatText);
      }
    }

    dom.hudRoundLabel.textContent = snap.mode === 'roppyakken'
      ? ('第 ' + snap.currentRound + ' 局 · 目标600点')
      : ('第 ' + snap.currentRound + ' 月 / ' + snap.totalRounds);
    dom.hudScoringLabel.textContent = snap.scoringMode === 'chips' ? '筹码对赌' : '积分累加';

    if (!net.guestPendingHandCard) {
      setTurnBanner(snap.bannerText, snap.bannerIsAction);
    }

    // Render Opponents (1 opponent in Koi-Koi, 2 opponents in Hana-Awase!)
    const totalSeats = snap.numPlayers || (snap.opponents.length + 1);
    snap.opponents.forEach(function (opp, idx) {
      const domSeatIdx = idx + 1; // 1 or 2
      const seatEl = document.getElementById('seat-' + domSeatIdx);
      seatEl.classList.toggle('active-turn', opp.isActiveTurn && snap.phase !== 'ROUND_END' && snap.phase !== 'OYA_DRAW');
      document.getElementById('name-' + domSeatIdx).textContent = opp.name;
      document.getElementById('score-' + domSeatIdx).textContent = opp.score + unit;
      updateRoleBadge(document.getElementById('oya-' + domSeatIdx), opp.orderOffset, totalSeats, snap.phase === 'OYA_DRAW');
      document.getElementById('koikoi-badge-' + domSeatIdx).classList.toggle('hidden', !opp.calledKoiKoi);

      const handEl = document.getElementById('hand-' + domSeatIdx);
      handEl.innerHTML = '';
      for (let i = 0; i < opp.handCount; i++) {
        handEl.appendChild(Cards.renderCardElement(null, { faceDown: true }));
      }
      renderCapturedArea(document.getElementById('captured-' + domSeatIdx), opp.captured, snap.mode, snap.ruleOpts);
    });

    // Render Me at Seat 0
    const seat0 = document.getElementById('seat-0');
    seat0.classList.toggle('active-turn', snap.isMyTurn && snap.phase !== 'ROUND_END' && snap.phase !== 'OYA_DRAW');
    document.getElementById('name-0').textContent = snap.me.name;
    document.getElementById('score-0').textContent = snap.me.score + unit;
    updateRoleBadge(document.getElementById('oya-0'), snap.myOrderOffset, totalSeats, snap.phase === 'OYA_DRAW');
    document.getElementById('koikoi-badge-0').classList.toggle('hidden', !snap.me.calledKoiKoi);

    const guestFieldCards = getFieldCardsFromSlots(snap.fieldSlots);
    const hand0 = document.getElementById('hand-0');
    hand0.innerHTML = '';
    const canPlayHand = snap.isMyTurn && snap.phase === 'PLAY_HAND';
    snap.me.hand.forEach(function (card) {
      const el = Cards.renderCardElement(card);
      if (canPlayHand) {
        el.classList.add('playable');
        const guestMatched = (state.highlightPlayable && !net.guestPendingHandCard)
          ? Rules.getMatchingFieldCards(guestFieldCards, card, snap.mode, false)
          : [];
        if (guestMatched.length > 0) {
          el.classList.add('hint-playable');
          attachPlayableHoverFieldMatch(el, guestMatched);
        }
        el.addEventListener('click', function () {
          onGuestHandCardClick(card);
        });
      }
      if (net.guestPendingHandCard && net.guestPendingHandCard.id === card.id) {
        el.classList.add('selected-hand');
      }
      hand0.appendChild(el);
    });
    renderCapturedArea(document.getElementById('captured-0'), snap.me.captured, snap.mode, snap.ruleOpts);

    // Deck & preview
    dom.deckCount.textContent = '山札 ' + snap.deckCount;
    dom.deckStack.classList.toggle('empty', snap.deckCount === 0);
    if (snap.previewInfo && snap.previewInfo.card) {
      renderPreviewSlot(snap.previewInfo.card, snap.previewInfo.caption);
    } else {
      dom.drawnPreviewSlot.classList.add('hidden');
      dom.drawnPreviewSlot.innerHTML = '';
    }

    // Field
    const isPickingHand = Boolean(net.guestPendingHandCard);
    const isPickingDraw = snap.isMyTurn && snap.phase === 'PICK_FIELD_FOR_DRAW';
    const targets = isPickingHand ? net.guestMatchingTargets : (isPickingDraw ? snap.matchingTargets : []);
    renderFieldSlotsGeneric(snap.fieldSlots, isPickingHand || isPickingDraw, targets, snap.highlightedIds || []);

    // Replay card flight & capture ring animations on Guest screen!
    if (snap.animEvent && snap.animEvent.seq > net.lastPlayedAnimSeq) {
      net.lastPlayedAnimSeq = snap.animEvent.seq;
      const ev = snap.animEvent;
      let domActor = 0;
      if (ev.actorSeatId !== snap.seatId) {
        const oppIdx = snap.opponents.findIndex(function (o) { return o.seatId === ev.actorSeatId; });
        domActor = oppIdx >= 0 ? (oppIdx + 1) : 1;
      }
      const targetRect = ev.targetCardId ? getFieldCardRect(ev.targetCardId) : null;
      if (ev.kind === 'hand_place' && ev.card && targetRect) {
        const fromRect = getHandSourceRect(domActor, ev.card.id);
        const destEl = dom.fieldArea && dom.fieldArea.querySelector('.hf-card[data-card-id="' + ev.targetCardId + '"]');
        if (fromRect && destEl) {
          destEl.classList.add('anim-hidden-dest');
          animateCardFlight(ev.card, fromRect, targetRect, { duration: 240 });
          setTimeout(function () { destEl.classList.remove('anim-hidden-dest'); }, 245);
        }
      } else if (ev.kind === 'hand_match' && ev.card && targetRect) {
        const fromRect = getHandSourceRect(domActor, ev.card.id);
        if (fromRect) animateCardFlight(ev.card, fromRect, targetRect, { duration: 240, rotate: -4 });
        setTimeout(function () { spawnCaptureRing(targetRect); }, 230);
      } else if (ev.kind === 'draw_place' && ev.card && targetRect) {
        const fromRect = dom.deckStack ? dom.deckStack.getBoundingClientRect() : null;
        const destEl = dom.fieldArea && dom.fieldArea.querySelector('.hf-card[data-card-id="' + ev.targetCardId + '"]');
        if (fromRect && destEl) {
          destEl.classList.add('anim-hidden-dest');
          animateCardFlight(ev.card, fromRect, targetRect, { duration: 280 });
          setTimeout(function () { destEl.classList.remove('anim-hidden-dest'); }, 285);
        }
      } else if (ev.kind === 'draw_match' && ev.card && targetRect) {
        const fromRect = dom.deckStack ? dom.deckStack.getBoundingClientRect() : null;
        if (fromRect) animateCardFlight(ev.card, fromRect, targetRect, { duration: 260, rotate: 4 });
        setTimeout(function () { spawnCaptureRing(targetRect); }, 250);
      }
    }

    // Oya-gime Modal
    if (snap.phase === 'OYA_DRAW' && snap.oyaData) {
      renderOyaModalFromData({
        poolCount: snap.oyaData.poolCount,
        myId: snap.seatId,
        picks: snap.oyaData.picks,
        resolved: snap.oyaData.resolved,
        tie: snap.oyaData.tie,
        winnerId: snap.oyaData.winnerId,
        canConfirm: false,
        players: snap.oyaData.players,
        onPick: function (idx) { sendGuestAction({ type: 'OYA_PICK', index: idx }); }
      });
    } else {
      dom.oyaModal.classList.add('hidden');
    }

    // Koi-Koi Decision Modal
    if (snap.koikoiModal && snap.phase === 'KOIKOI_CHOICE' && snap.isMyTurn) {
      renderKoiKoiModalContent(snap.koikoiModal.yakuList, snap.koikoiModal.finalPoints, snap.koikoiModal.bonuses);
    } else {
      state.koikoiPeeking = false;
      dom.koikoiModal.classList.add('hidden');
      if (dom.koikoiPeekBar) dom.koikoiPeekBar.classList.add('hidden');
    }

    // Settlement Modal (Supports BOTH Koi-Koi & 3P Hana-Awase!)
    if (snap.phase === 'ROUND_END' && snap.settlement) {
      showSettlementUI(snap.settlement, false);
    } else {
      dom.settlementModal.classList.add('hidden');
    }
  }

  // =========================================================================
  // Unified Settings Modal (General / Rules Config / Guide / 12-Month Gallery)
  // =========================================================================
  let monthsGalleryBuilt = false;
  let tutorialBuilt = false;

  function switchSettingsTab(tabName) {
    dom.settingsTabs.forEach(function (b) {
      b.classList.toggle('active', b.dataset.stab === tabName);
    });
    dom.stabGeneral.classList.toggle('hidden', tabName !== 'general');
    dom.stabRulesCfg.classList.toggle('hidden', tabName !== 'rules_cfg');
    dom.stabGuide.classList.toggle('hidden', tabName !== 'guide');
    dom.stabMonths.classList.toggle('hidden', tabName !== 'months');
    dom.stabStats.classList.toggle('hidden', tabName !== 'stats');
    if (dom.stabAchievements) dom.stabAchievements.classList.toggle('hidden', tabName !== 'achievements');
    dom.stabTutorial.classList.toggle('hidden', tabName !== 'tutorial');
    if (dom.stabAbout) dom.stabAbout.classList.toggle('hidden', tabName !== 'about');

    if (tabName === 'guide') {
      renderGuideSubtab(state.mode);
    } else if (tabName === 'months' && !monthsGalleryBuilt) {
      buildMonthsGallery();
    } else if (tabName === 'stats') {
      renderStatsTab();
    } else if (tabName === 'achievements') {
      renderAchievementsTab();
    } else if (tabName === 'tutorial' && !tutorialBuilt) {
      renderBeginnerTutorial();
      tutorialBuilt = true;
    }
  }

  function isRulesLocked() {
    const inGame = !dom.gameTable.classList.contains('hidden');
    return inGame || net.role === 'guest';
  }

  function openSettingsModal(defaultTab) {
    const inGame = !dom.gameTable.classList.contains('hidden');
    const isGuest = net.role === 'guest';
    const rulesLocked = isRulesLocked();

    // Sync non-rule toggles (always viewable & editable in menu and mid-game!)
    dom.themeButtons.forEach(function (b) {
      b.classList.toggle('selected', b.dataset.theme === state.tableTheme);
    });
    if (dom.cardFaceButtons) {
      dom.cardFaceButtons.forEach(function (b) {
        b.classList.toggle('selected', b.dataset.cardface === state.cardFaceStyle);
      });
    }
    dom.deckColorButtons.forEach(function (b) {
      b.classList.toggle('selected', b.dataset.deckcolor === state.deckColorMode);
    });
    if (dom.handLayoutButtons) {
      dom.handLayoutButtons.forEach(function (b) {
        b.classList.toggle('selected', b.dataset.handlayout === state.handLayout);
      });
    }
    dom.highlightButtons.forEach(function (b) {
      b.classList.toggle('selected', (b.dataset.highlight === 'on') === state.highlightPlayable);
    });
    if (dom.randomFlipButtons) {
      dom.randomFlipButtons.forEach(function (b) {
        b.classList.toggle('selected', (b.dataset.randflip === 'on') === state.randomFlipCards);
      });
    }
    dom.soundButtons.forEach(function (b) {
      b.classList.toggle('selected', (b.dataset.sound === 'on') === state.soundEnabled);
    });
    if (dom.bgmButtons) {
      dom.bgmButtons.forEach(function (b) {
        b.classList.toggle('selected', (b.dataset.bgm === 'on') === state.bgmEnabled);
      });
    }
    applyCustomBgFromStorage();
    syncCustomBackUI();

    // Sync rule toggles & segmented rule selects (viewable, but locked mid-game / for guest!)
    dom.ruleCheckboxes.forEach(function (cb) {
      cb.checked = Boolean(state.ruleOpts[cb.dataset.rule]);
      cb.disabled = rulesLocked;
    });
    syncRuleSelectUI(rulesLocked);
    dom.stabRulesCfg.classList.toggle('rules-readonly', rulesLocked);

    if (isGuest) {
      dom.rulesCfgNote.textContent = '当前为客机联机，对局规则由房主设定且局内不可更改（上方可查看本局规则，非规则设定可自由修改）。';
      dom.rulesCfgNote.classList.remove('hidden');
      dom.rulesCfgFooter.classList.add('hidden');
    } else if (inGame) {
      dom.rulesCfgNote.textContent = '对局进行中：规则相关设定仅供查看、不可更改（返回主菜单可调整）；桌面/牌色/提示/音效等非规则设定可随时更改。';
      dom.rulesCfgNote.classList.remove('hidden');
      dom.rulesCfgFooter.classList.add('hidden');
    } else {
      dom.rulesCfgNote.classList.add('hidden');
      dom.rulesCfgFooter.classList.remove('hidden');
    }

    switchSettingsTab(defaultTab || 'general');
    dom.settingsModal.classList.remove('hidden');
  }

  function renderGuideSubtab(modeName) {
    dom.guideSubtabs.forEach(function (b) {
      b.classList.toggle('active', b.dataset.guide === modeName);
    });

    if (modeName === 'koikoi') {
      dom.guideContent.innerHTML =
        '<h3>基本流程（双人）</h3>'
        + '<p>开局前双方先抽牌定庄（親決め，月份越小者为亲）。每人发 8 张手札、场上 8 张场札、山札 24 张。场上同月三张自动叠放，打出第 4 张可一次全收。</p>'
        + '<p>花见酒/月见酒、雨流、雨三光、菊上杯兼作素、配牌役及各类翻倍规则均可在「争议与翻倍规则」标签中自由开关。</p>'
        + '<h3>来来役种一览</h3>'
        + '<div class="rules-grid">'
        + '<div class="rule-row"><strong>五光</strong><span>10 文</span></div>'
        + '<div class="rule-row"><strong>四光（不含柳）</strong><span>8 文</span></div>'
        + '<div class="rule-row"><strong>雨四光（含柳）</strong><span>7 文</span></div>'
        + '<div class="rule-row"><strong>三光（不含柳）</strong><span>5 文</span></div>'
        + '<div class="rule-row"><strong>雨三光（可选·含柳）</strong><span>4 文</span></div>'
        + '<div class="rule-row"><strong>猪鹿蝶</strong><span>5 文</span></div>'
        + '<div class="rule-row"><strong>花见酒（可选）</strong><span>5 文</span></div>'
        + '<div class="rule-row"><strong>月见酒（可选）</strong><span>5 文</span></div>'
        + '<div class="rule-row"><strong>赤短（松梅樱诗短）</strong><span>5 文</span></div>'
        + '<div class="rule-row"><strong>青短（牡丹菊枫青短）</strong><span>5 文</span></div>'
        + '<div class="rule-row"><strong>种（5张起）</strong><span>1 文起，每多1张+1</span></div>'
        + '<div class="rule-row"><strong>短册（5张起）</strong><span>1 文起，每多1张+1</span></div>'
        + '<div class="rule-row"><strong>素（10张起）</strong><span>1 文起，每多1张+1</span></div>'
        + '</div>';
    } else if (modeName === 'mushi') {
      dom.guideContent.innerHTML =
        '<h3>虫花札（むし · 大阪双人 40 张）</h3>'
        + '<p>去掉 6 月（牡丹）与 7 月（萩）共 <strong>40 张牌</strong>，手 8 · 场 8 · 山 16。打完手牌与山札后，依基准 <strong>115 点</strong>（总点 230 ÷ 2）与出来役净差结算，率先累计达 100 点或打满局数者胜。</p>'
        + '<h3>鬼札（11 月柳雷鼓）与流归规则</h3>'
        + '<p><strong>鬼札</strong>：在手牌或山札翻出时可与场上<strong>任意非 11 月牌</strong>配对（不可配 11 月雨札）；若鬼札留在场上，翻开非 11 月山札时必须立即与鬼札配对；若鬼札为最后一张山札且无配对，归翻出者所有。</p>'
        + '<p><strong>流れ込み（流归）</strong>：牌尽时场上残留的 11 月雨札归持有其他 11 月牌的一方；因鬼札产生的半端余牌归持有鬼札的一方。</p>'
        + '<h3>虫花札出来役</h3>'
        + '<div class="rules-grid">'
        + '<div class="rule-row"><strong>五光</strong><span>+30 点</span></div>'
        + '<div class="rule-row"><strong>三光（表菅原：松鹤·梅莺·樱幕）</strong><span>+25 点</span></div>'
        + '<div class="rule-row"><strong>藤岛（4月全4张）</strong><span>+10 点</span></div>'
        + '<div class="rule-row"><strong>桐岛（12月全4张）</strong><span>+10 点</span></div>'
        + '</div>';
    } else if (modeName === 'roppyakken') {
      dom.guideContent.innerHTML =
        '<h3>六百间（ろっぴゃっけん · 九州双人）</h3>'
        + '<p>完整 48 张牌，手 8 · 场 8 · 山 16。每局打完手牌后计算「札点 + 出来役」，<strong>胜者获得双方分差</strong>，率先累计达 <strong>600 点</strong>（或达成四光/七短一击必杀）即赢得整场！</p>'
        + '<h3>特殊牌点 & 万能「ガジ」 & 吹消（フケ）</h3>'
        + '<p><strong>50 点（6张）</strong>：五张光札 + <strong>2 月梅上莺</strong>；<strong>10 点（19张）</strong>：其余 8 张种札 + 10 张短册 + <strong>12 月桐黄素</strong>；其余 23 张素札为 0 点。</p>'
        + '<p><strong>万能ガジ（11 月柳间道风）</strong>：可按普通 11 月雨札使用，也可作为万能牌配对场上<strong>任意非 0 点牌</strong>（不可配素札）。</p>'
        + '<p><strong>吹消（フケ）</strong>：某方除 11 月雨与 12 月桐外的札点 ≤ 30 点时，本局判无胜负（0 点）。</p>'
        + '<h3>六百间出来役</h3>'
        + '<div class="rules-grid">'
        + '<div class="rule-row"><strong>四光（不含柳） / 七短（含柳）</strong><span>一击必杀（直胜）</span></div>'
        + '<div class="rule-row"><strong>猪鹿蝶 / 铁炮（樱幕·芒月·菊杯）</strong><span>各 +300 点</span></div>'
        + '<div class="rule-row"><strong>雨岛（11月全4张）</strong><span>+200 点</span></div>'
        + '<div class="rule-row"><strong>小三（赤短） / 松桐坊主</strong><span>各 +150 点</span></div>'
        + '<div class="rule-row"><strong>大三（表菅原） / 青短 / 草短</strong><span>各 +100 点</span></div>'
        + '<div class="rule-row"><strong>花见酒 / 月见酒（与铁炮互斥）</strong><span>各 +100 点</span></div>'
        + '<div class="rule-row"><strong>岛（1·2·3·4·8·10·12月全4张）</strong><span>各 +50 点</span></div>'
        + '</div>';
    } else {
      const p = Rules.HANA_SCORE_PRESETS[state.ruleOpts.hanaScorePreset] || Rules.HANA_SCORE_PRESETS.balanced;
      const presetLabel = state.ruleOpts.hanaScorePreset === 'traditional' ? '当前：传统版分值' : '当前：平衡版分值';
      dom.guideContent.innerHTML =
        '<h3>基本流程（三人）</h3>'
        + '<p>开局前三人抽牌定庄，此后每局庄家（亲）按「设定」中的选择依次轮换或由胜者担任。各发 7 张手札、场札 6 张、山札 21 张，打完所有牌后依牌面点数（基准 88 点）与出来役零和结算。</p>'
        + '<h3>牌面点数（总计 264 点，基准 88 点）</h3>'
        + '<div class="rules-grid">'
        + '<div class="rule-row"><strong>光札（5张）</strong><span>各 20 点</span></div>'
        + '<div class="rule-row"><strong>种札（9张）</strong><span>各 10 点</span></div>'
        + '<div class="rule-row"><strong>短册（10张）</strong><span>各 5 点</span></div>'
        + '<div class="rule-row"><strong>素札（24张）</strong><span>各 1 点</span></div>'
        + '</div>'
        + '<h3>出来役（另两位对手各支付 · ' + presetLabel + '）</h3>'
        + '<div class="rules-grid">'
        + '<div class="rule-row"><strong>五光</strong><span>+' + p.goko + ' 点</span></div>'
        + '<div class="rule-row"><strong>四光（不含柳）</strong><span>+' + p.shiko + ' 点</span></div>'
        + '<div class="rule-row"><strong>雨四光（含柳）</strong><span>' + (p.ameshiko > 0 ? ('+' + p.ameshiko + ' 点') : '不计（传统本四光）') + '</span></div>'
        + '<div class="rule-row"><strong>松桐坊主（松鹤·芒月·桐凤）</strong><span>+' + p.matsukiribozu + ' 点</span></div>'
        + '<div class="rule-row"><strong>表菅原（松鹤·梅莺·樱幕）</strong><span>+' + p.omotesugawara + ' 点</span></div>'
        + '<div class="rule-row"><strong>七短（7张及以上短册）</strong><span>+' + p.nanatan + ' 点</span></div>'
        + '<div class="rule-row"><strong>六短（不含柳短）</strong><span>+' + p.rokutan + ' 点</span></div>'
        + '<div class="rule-row"><strong>赤短 / 青短</strong><span>各 +' + p.akatan + ' 点</span></div>'
        + '<div class="rule-row"><strong>猪鹿蝶</strong><span>+' + p.inoshikacho + ' 点</span></div>'
        + '<div class="rule-row"><strong>花见酒 / 月见酒</strong><span>各 +' + p.hanami + ' 点</span></div>'
        + '<div class="rule-row"><strong>草短（藤·菖蒲·萩短）</strong><span>+' + p.kusatan + ' 点</span></div>'
        + '<div class="rule-row"><strong>藤岛 / 桐岛</strong><span>各 +' + p.fujishima + ' 点</span></div>'
        + '<div class="rule-row"><strong>雨岛（可选·+20 / 雨流 / 关）</strong><span>可选</span></div>'
        + '</div>';
    }
  }

  function buildMonthsGallery() {
    monthsGalleryBuilt = true;
    const grid = document.createElement('div');
    grid.className = 'months-grid';
    Cards.MONTHS.forEach(function (m) {
      const box = document.createElement('div');
      box.className = 'month-item';
      const title = document.createElement('div');
      title.className = 'month-item-title';
      title.textContent = m.cn;
      box.appendChild(title);

      const row = document.createElement('div');
      row.className = 'month-cards-row';
      Cards.DECK_DATA.filter(function (c) { return c.month === m.month; }).forEach(function (card) {
        const el = Cards.renderCardElement(card);
        el.title = card.name + ' (' + card.hanaPts + '点)';
        row.appendChild(el);
      });
      box.appendChild(row);
      grid.appendChild(box);
    });
    dom.monthsContent.innerHTML = '';
    dom.monthsContent.appendChild(grid);
  }

  function renderStatsTab() {
    if (!dom.statsContent) return;
    const s = playerStats;
    const koiRate = s.koikoiRounds > 0 ? Math.round((s.koikoiWins / s.koikoiRounds) * 100) + '%' : '—';
    const hanaRate = s.hanaRounds > 0 ? Math.round((s.hanaTops / s.hanaRounds) * 100) + '%' : '—';
    const mushiRate = s.mushiRounds > 0 ? Math.round((s.mushiWins / s.mushiRounds) * 100) + '%' : '—';
    const ropRate = s.ropRounds > 0 ? Math.round((s.ropWins / s.ropRounds) * 100) + '%' : '—';
    const koiUnlocked = KOIKOI_STAT_CATALOG.filter(function (item) { return (s.koikoiYaku[item.id] || 0) > 0; }).length;
    const hanaUnlocked = HANA_STAT_CATALOG.filter(function (item) { return (s.hanaYaku[item.id] || 0) > 0; }).length;
    const mushiUnlocked = MUSHI_STAT_CATALOG.filter(function (item) { return (s.mushiYaku[item.id] || 0) > 0; }).length;
    const ropUnlocked = ROP_STAT_CATALOG.filter(function (item) { return (s.ropYaku[item.id] || 0) > 0; }).length;

    function buildYakuGrid(catalog, map) {
      return catalog.map(function (item) {
        const cnt = map[item.id] || 0;
        const cls = cnt > 0 ? 'stat-yaku-item achieved' : 'stat-yaku-item';
        return '<div class="' + cls + '">'
          + '<div class="stat-yaku-name"><strong>' + item.name + '</strong><small>' + item.pts + '</small></div>'
          + '<span class="stat-yaku-count">' + cnt + ' 次</span>'
          + '</div>';
      }).join('');
    }

    dom.statsContent.innerHTML =
      '<div class="stats-summary-grid">'
      + '<div class="stat-box"><span class="stat-label">来来局数 / 胜率</span><strong>' + s.koikoiRounds + ' 局 · ' + koiRate + '</strong></div>'
      + '<div class="stat-box"><span class="stat-label">来来单局最高</span><strong>' + s.koikoiBestPts + ' 文</strong></div>'
      + '<div class="stat-box"><span class="stat-label">喊来来 / 反杀</span><strong>' + s.koikoiCalls + ' / ' + s.koikoiCounterWins + ' 次</strong></div>'
      + '<div class="stat-box"><span class="stat-label">花合局数 / 居首率</span><strong>' + s.hanaRounds + ' 局 · ' + hanaRate + '</strong></div>'
      + '<div class="stat-box"><span class="stat-label">花合单局最高净得</span><strong>+' + s.hanaBestDelta + ' 点</strong></div>'
      + '<div class="stat-box"><span class="stat-label">虫花札局数 / 胜率</span><strong>' + s.mushiRounds + ' 局 · ' + mushiRate + '</strong></div>'
      + '<div class="stat-box"><span class="stat-label">六百间局数 / 胜率</span><strong>' + s.ropRounds + ' 局 · ' + ropRate + '</strong></div>'
      + '<div class="stat-box"><span class="stat-label">六百间一击必杀 / 最高分差</span><strong>' + s.ropIchikoro + ' 次 · +' + s.ropBestDiff + '</strong></div>'
      + '<div class="stat-box"><span class="stat-label">全模式役种解锁</span><strong>' + (koiUnlocked + hanaUnlocked + mushiUnlocked + ropUnlocked) + ' / ' + (KOIKOI_STAT_CATALOG.length + HANA_STAT_CATALOG.length + MUSHI_STAT_CATALOG.length + ROP_STAT_CATALOG.length) + '</strong></div>'
      + '</div>'
      + '<div class="stats-section-head"><h3>来来 (Koi-Koi) 役种达成次数</h3><span>已达成 ' + koiUnlocked + ' / ' + KOIKOI_STAT_CATALOG.length + '</span></div>'
      + '<div class="stats-yaku-grid">' + buildYakuGrid(KOIKOI_STAT_CATALOG, s.koikoiYaku) + '</div>'
      + '<div class="stats-section-head" style="margin-top: 16px;"><h3>花合 (Hana-Awase) 役种达成次数</h3><span>已达成 ' + hanaUnlocked + ' / ' + HANA_STAT_CATALOG.length + '</span></div>'
      + '<div class="stats-yaku-grid">' + buildYakuGrid(HANA_STAT_CATALOG, s.hanaYaku) + '</div>'
      + '<div class="stats-section-head" style="margin-top: 16px;"><h3>虫花札 (むし) 役种达成次数</h3><span>已达成 ' + mushiUnlocked + ' / ' + MUSHI_STAT_CATALOG.length + '</span></div>'
      + '<div class="stats-yaku-grid">' + buildYakuGrid(MUSHI_STAT_CATALOG, s.mushiYaku) + '</div>'
      + '<div class="stats-section-head" style="margin-top: 16px;"><h3>六百间 (六百間) 役种达成次数</h3><span>已达成 ' + ropUnlocked + ' / ' + ROP_STAT_CATALOG.length + '</span></div>'
      + '<div class="stats-yaku-grid">' + buildYakuGrid(ROP_STAT_CATALOG, s.ropYaku) + '</div>';
  }

  function renderAchievementsTab() {
    if (!dom.achievementsContent) return;
    const total = ACHIEVEMENTS_CATALOG.length;
    const unlockedCount = ACHIEVEMENTS_CATALOG.filter(function (a) { return Boolean(unlockedAchievements[a.id]); }).length;
    const pct = total > 0 ? Math.round((unlockedCount / total) * 100) : 0;
    const tierLabels = { gold: '传说', silver: '稀有', bronze: '进阶' };

    const cardsHtml = ACHIEVEMENTS_CATALOG.map(function (a) {
      const dateStr = unlockedAchievements[a.id];
      const isDone = Boolean(dateStr);
      return '<div class="ach-card tier-' + a.tier + (isDone ? ' unlocked' : '') + '">'
        + '<div class="ach-card-icon">' + (isDone ? a.icon : '🔒') + '</div>'
        + '<div class="ach-card-info">'
        + '<div class="ach-card-head"><strong>' + a.name + '</strong><span class="ach-tier-tag">' + (tierLabels[a.tier] || '成就') + '</span></div>'
        + '<div class="ach-card-desc">' + a.desc + '</div>'
        + (isDone ? ('<div class="ach-card-date">已解锁 · ' + dateStr + '</div>') : '')
        + '</div></div>';
    }).join('');

    dom.achievementsContent.innerHTML =
      '<div class="ach-progress-bar-wrap">'
      + '<strong>成就进度：' + unlockedCount + ' / ' + total + '（' + pct + '%）</strong>'
      + '<div class="ach-progress-track"><div class="ach-progress-fill" style="width:' + pct + '%"></div></div>'
      + '</div>'
      + '<div class="ach-grid">' + cardsHtml + '</div>';
  }

  function renderBeginnerTutorial() {
    if (!dom.tutorialContent) return;
    dom.tutorialContent.innerHTML = '';

    function cardById(id) {
      return Cards.DECK_DATA.find(function (c) { return c.id === id; });
    }

    function createMiniStrip(cardIds) {
      const strip = document.createElement('div');
      strip.className = 'tutorial-card-strip';
      cardIds.forEach(function (id) {
        const cd = cardById(id);
        if (!cd) return;
        const wrap = document.createElement('div');
        wrap.className = 'tutorial-card-item';
        wrap.appendChild(Cards.renderCardElement(cd));
        const cap = document.createElement('span');
        cap.textContent = cd.month + '月·' + cd.name;
        wrap.appendChild(cap);
        strip.appendChild(wrap);
      });
      return strip;
    }

    function addSection(title, paragraphs, comboList) {
      const sec = document.createElement('div');
      sec.className = 'tutorial-section';
      const h = document.createElement('h3');
      h.textContent = title;
      sec.appendChild(h);

      (paragraphs || []).forEach(function (html) {
        const p = document.createElement('p');
        p.innerHTML = html;
        sec.appendChild(p);
      });

      if (comboList && comboList.length) {
        const grid = document.createElement('div');
        grid.className = 'tutorial-combo-grid';
        comboList.forEach(function (item) {
          const box = document.createElement('div');
          box.className = 'tutorial-combo-card';
          const head = document.createElement('div');
          head.className = 'tutorial-combo-head';
          head.innerHTML = '<strong>' + item.name + '</strong><span>' + item.tag + '</span>';
          box.appendChild(head);
          box.appendChild(createMiniStrip(item.ids));
          if (item.desc) {
            const d = document.createElement('div');
            d.className = 'tutorial-combo-desc';
            d.textContent = item.desc;
            box.appendChild(d);
          }
          grid.appendChild(box);
        });
        sec.appendChild(grid);
      }

      dom.tutorialContent.appendChild(sec);
    }

    addSection(
      '第一步：30 秒认识花札（48 张牌 = 12 个月 × 每月 4 张）',
      [
        '花札没有数字花色，靠<strong>植物图案</strong>区分月份（一月松、二月梅、三月樱……十二月桐）。刚开始记不住月份没关系，随时打开「外观与操作 → <strong>可配对牌高亮</strong>」就能自动提示！',
        '全部 48 张牌按稀有度分为 <strong>4 类</strong>，先记住它们的长相：'
      ],
      [
        { name: '光札（共 5 张）', tag: '最稀有 · 20点', ids: ['1_hikari', '3_hikari', '8_hikari', '11_hikari', '12_hikari'], desc: '注意 11 月「柳间道风」带雨伞，传统三光不含它。' },
        { name: '种札（共 9 张）', tag: '动物/酒杯 · 10点', ids: ['2_tane', '6_tane', '7_tane', '9_tane', '10_tane'], desc: '其中 9 月「菊上杯」是花见酒与月见酒的核心王牌！' },
        { name: '短册（共 10 张）', tag: '带纸条 · 5点', ids: ['1_tan', '2_tan', '3_tan', '6_tan', '9_tan', '10_tan'], desc: '写字红条是赤短，蓝条是青短，其余 4 张为素红短。' },
        { name: '素札（共 24 张）', tag: '纯植物 · 1点', ids: ['1_kasu1', '3_kasu1', '8_kasu1', '11_kasu', '12_kasu1'], desc: '数量最多，来来里攒够 10 张即可成「素」役。' }
      ]
    );

    addSection(
      '第二步：每回合只需做 2 件事',
      [
        '<strong>① 抽牌定庄（親決め）</strong>：开局前各抽 1 张暗牌，<strong>月份小者为庄家（亲）</strong>先手出牌（1月松最大，12月桐最小）。',
        '<strong>② 打手牌配对</strong>：点选 1 张手牌。如果场上有<strong>同月份</strong>的牌，就把两张一起收进自己的「已取牌」；如果没有同月牌，则留在场上空位。',
        '<strong>③ 自动翻山札</strong>：手牌结算后，系统自动从左侧「山札」翻开顶牌，同样按同月份配对收取或留在场上。',
        '<strong>特殊爽点</strong>：若场上正好叠着 <strong>3 张同月牌</strong>，打出第 4 张可以<strong>一举全收</strong>！若场上有 2 张同月素札，系统会自动帮你收第一张。'
      ]
    );

    addSection(
      '第三步：新手最该先背的 4 组必杀役（来来模式）',
      [
        '在「来来（Koi-Koi）」中，不用背完所有役种，先盯紧下面这 4 组就足够赢下大多数对局：'
      ],
      [
        { name: '花见酒 / 月见酒', tag: '仅需 2 张 · 各 5 文', ids: ['3_hikari', '9_tane', '8_hikari'], desc: '樱上幕+菊杯 = 花见酒；芒上月+菊杯 = 月见酒。见到这 3 张牌优先抢！' },
        { name: '三光 / 四光 / 五光', tag: '5 ~ 10 文', ids: ['1_hikari', '3_hikari', '8_hikari', '12_hikari'], desc: '任意 3 张不含雨（11月柳）的光札即成三光，4 张四光，5 张五光。' },
        { name: '猪鹿蝶', tag: '3 张 · 5 文', ids: ['7_tane', '10_tane', '6_tane'], desc: '7月萩间猪 + 10月枫间鹿 + 6月牡丹蝴蝶。' },
        { name: '赤短 / 青短', tag: '3 张 · 各 5 文', ids: ['1_tan', '2_tan', '3_tan', '6_tan', '9_tan', '10_tan'], desc: '1·2·3 月带字红短凑赤短；6·9·10 月蓝短凑青短。' }
      ]
    );

    addSection(
      '第四步：何时喊「こいこい（来来）」，何时「勝負（结算）」？',
      [
        '在来来模式里，只要你的已取牌达成任意一组役（或已有役加分），就会弹出抉择：选<strong>「勝負」</strong>立刻拿分结束本局；选<strong>「こいこい」</strong>继续打，争取凑出更大役种，但若被对手先成役，你本局 0 分且对手通常会触发<strong>反杀 ×2 翻倍</strong>！',
        '<strong>建议立刻「勝負」收分</strong>：① 基础分已达 <strong>7 文及以上</strong>（触发 7 文 ×2 翻倍）；② 对手喊过「来来」（此时你结算可触发<strong>反杀 ×2</strong>）；③ 对手已经拿了 2 张光、8 张以上素，或握着菊上杯随时听牌。',
        '<strong>可以大胆喊「こいこい」</strong>：刚凑出 1～2 文小役（如 10 张素、5 张短册）、手里还剩 3 张以上牌，且对手离成役还远，或者你手里正捏着下回合稳收的加分配对牌。'
      ]
    );

    addSection(
      '第五步：花合、其他规则与桌面实用操作',
      [
        '<strong>花合（3 人模式）</strong>：座次依次为<strong>亲 → 中 → 尾</strong>，默认传统<strong>胜者做庄</strong>（亦可在设定中切换为顺序轮换）；没有中途喊「来来」，三人打完所有手牌后按「牌面点数（基准 88 点）+ 出来役」统一零和结算，记牢专属役<strong>松桐坊主（1松·8芒·12桐光）</strong>与<strong>表菅原（1松·2梅莺·3樱幕）</strong>。',
        '<strong>其他规则（虫花札 / 六百间）</strong>：主菜单展开「其他规则」即可体验 40 张牌带万能鬼札的<strong>虫花札</strong>，以及 600 点制、含一击必杀（四光/七短）与吹消机制的<strong>六百间</strong>。',
        '<strong>悬停查牌</strong>：把鼠标停在自己或对手的「光 / 种 / 短 / 素」牌堆上，牌会自动展开并放大，方便随时算对手听什么牌；来来模式「素」旁会实时显示当前素札张数，花合/虫花札/六百间悬停牌堆可查看当前已取札点。',
        '<strong>新手辅助</strong>：对局中随时点右上角<strong>「设定」</strong>（或按 <code>Esc</code> 关闭弹窗），可开启「可配对牌高亮」、切换桌面主题或导入自定义背景与牌背，立即生效。'
      ]
    );
  }

  // =========================================================================
  // Online Lobby Tab Switching & URL Auto-Join (?room=XXXX)
  // =========================================================================
  function switchOnlineTab(tab) {
    dom.onlineTabs.forEach(function (b) {
      b.classList.toggle('active', b.dataset.otab === tab);
    });
    dom.onlineHostPane.classList.toggle('hidden', tab !== 'host');
    dom.onlineJoinPane.classList.toggle('hidden', tab !== 'join');
  }

  function checkAutoJoinFromURL() {
    try {
      const params = new URLSearchParams(window.location.search);
      const room = (params.get('room') || '').trim();
      if (room) {
        dom.inputRoomCode.value = room;
        dom.inputServerUrl.value = '';
        switchOnlineTab('join');
        dom.onlineModal.classList.remove('hidden');
      }
    } catch (e) {}
  }

  // =========================================================================
  // Event Wiring
  // =========================================================================
  dom.modeCards.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.mode = btn.dataset.mode;
      net.onlineMode = state.mode;
      if (dom.otherModesPanel && dom.btnOtherModesToggle && state.mode !== 'mushi' && state.mode !== 'roppyakken') {
        dom.otherModesPanel.classList.add('hidden');
        dom.btnOtherModesToggle.setAttribute('aria-expanded', 'false');
      }
      syncMenuUI();
      saveSettings();
    });
  });

  if (dom.btnOtherModesToggle && dom.otherModesPanel) {
    dom.btnOtherModesToggle.addEventListener('click', function () {
      const willOpen = dom.otherModesPanel.classList.contains('hidden');
      dom.otherModesPanel.classList.toggle('hidden', !willOpen);
      dom.btnOtherModesToggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });
  }

  dom.roundButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.totalRounds = parseInt(btn.dataset.rounds, 10);
      syncMenuUI();
      saveSettings();
    });
  });

  dom.scoringButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (state.mode === 'roppyakken' && btn.dataset.scoring === 'chips') return;
      state.scoringMode = btn.dataset.scoring;
      syncMenuUI();
      saveSettings();
    });
  });

  dom.onlineModeButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      net.onlineMode = btn.dataset.omode;
      dom.onlineModeButtons.forEach(function (b) {
        b.classList.toggle('selected', b.dataset.omode === net.onlineMode);
      });
    });
  });

  dom.onlineServerButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      net.serverMode = btn.dataset.server === 'local' ? 'local' : 'public';
      dom.onlineServerButtons.forEach(function (b) {
        b.classList.toggle('selected', b.dataset.server === net.serverMode);
      });
    });
  });

  dom.onlineAiFillButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      net.allowAiFillOption = btn.dataset.aifill === 'on';
      dom.onlineAiFillButtons.forEach(function (b) {
        b.classList.toggle('selected', (b.dataset.aifill === 'on') === net.allowAiFillOption);
      });
    });
  });

  dom.btnStartGame.addEventListener('click', function () {
    resetOnlineState();
    startMatch(false);
  });

  // Oya-gime confirm / redraw
  dom.btnOyaConfirm.addEventListener('click', function () {
    if (net.role === 'guest') return;
    if (state.phase === 'OYA_DRAW' && state.oyaResolved && !state.oyaTie) {
      startRound();
    }
  });

  dom.btnOyaRedraw.addEventListener('click', function () {
    if (net.role === 'guest') return;
    if (state.phase === 'OYA_DRAW' && state.oyaTie) {
      startOyaDraw();
    }
  });

  // Online Lobby
  dom.btnOpenOnline.addEventListener('click', function () {
    dom.joinErrorMsg.classList.add('hidden');
    net.onlineMode = state.mode;
    dom.onlineModeButtons.forEach(function (b) {
      b.classList.toggle('selected', b.dataset.omode === net.onlineMode);
    });
    switchOnlineTab('host');
    dom.onlineModal.classList.remove('hidden');
  });

  dom.btnCloseOnline.addEventListener('click', function () {
    if (net.role === 'host' && !net.matchStarted) resetOnlineState();
    dom.onlineModal.classList.add('hidden');
  });

  dom.onlineTabs.forEach(function (btn) {
    btn.addEventListener('click', function () { switchOnlineTab(btn.dataset.otab); });
  });

  dom.btnCreateRoom.addEventListener('click', hostCreateRoom);
  dom.btnHostStartAiFill.addEventListener('click', function () { launchOnlineMatchFromHost(true); });
  dom.btnCancelRoom.addEventListener('click', resetOnlineState);

  dom.btnCopyLanUrl.addEventListener('click', function () {
    const val = dom.hostLanUrl.value;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val).then(function () {
        dom.btnCopyLanUrl.textContent = '已复制';
        setTimeout(function () { dom.btnCopyLanUrl.textContent = '复制'; }, 1400);
      }).catch(function () {});
    } else {
      dom.hostLanUrl.select();
      document.execCommand('copy');
    }
  });

  dom.btnJoinRoom.addEventListener('click', guestJoinRoom);

  // Unified Settings Modal (Main menu + In-game)
  dom.btnOpenSettings.addEventListener('click', function () { openSettingsModal('general'); });
  dom.btnInGameSettings.addEventListener('click', function () { openSettingsModal('general'); });
  dom.btnCloseSettings.addEventListener('click', function () { dom.settingsModal.classList.add('hidden'); });
  dom.settingsModal.addEventListener('click', function (e) {
    if (e.target === dom.settingsModal) dom.settingsModal.classList.add('hidden');
  });

  dom.settingsTabs.forEach(function (btn) {
    btn.addEventListener('click', function () { switchSettingsTab(btn.dataset.stab); });
  });

  dom.guideSubtabs.forEach(function (btn) {
    btn.addEventListener('click', function () { renderGuideSubtab(btn.dataset.guide); });
  });

  dom.themeButtons.forEach(function (btn) {
    btn.addEventListener('click', function () { applyTheme(btn.dataset.theme); });
  });

  if (dom.cardFaceButtons) {
    dom.cardFaceButtons.forEach(function (btn) {
      btn.addEventListener('click', function () { applyCardFaceStyle(btn.dataset.cardface); });
    });
  }

  dom.deckColorButtons.forEach(function (btn) {
    btn.addEventListener('click', function () { applyDeckColor(btn.dataset.deckcolor); });
  });

  dom.highlightButtons.forEach(function (btn) {
    btn.addEventListener('click', function () { applyHighlight(btn.dataset.highlight === 'on'); });
  });

  if (dom.randomFlipButtons) {
    dom.randomFlipButtons.forEach(function (btn) {
      btn.addEventListener('click', function () { applyRandomFlip(btn.dataset.randflip === 'on'); });
    });
  }

  dom.soundButtons.forEach(function (btn) {
    btn.addEventListener('click', function () { applySound(btn.dataset.sound === 'on'); });
  });

  if (dom.bgmButtons) {
    dom.bgmButtons.forEach(function (btn) {
      btn.addEventListener('click', function () { applyBgm(btn.dataset.bgm === 'on'); });
    });
  }

  // Android native orientation switcher with 5-second auto-revert to portrait
  let orientRevertTimer = null;
  let orientCountdown = 0;
  let currentOrient = 'portrait';

  function syncOrientationUI(mode) {
    currentOrient = mode === 'landscape' ? 'landscape' : 'portrait';
    if (dom.handLayoutButtons) {
    dom.handLayoutButtons.forEach(function (btn) {
      btn.addEventListener('click', function () { applyHandLayout(btn.dataset.handlayout); });
    });
  }

  if (dom.orientationButtons) {
      dom.orientationButtons.forEach(function (b) {
        b.classList.toggle('selected', b.dataset.orient === currentOrient);
      });
    }
  }

  function clearOrientTimer() {
    if (orientRevertTimer) {
      clearInterval(orientRevertTimer);
      orientRevertTimer = null;
    }
  }

  function revertToPortrait() {
    clearOrientTimer();
    if (dom.orientationConfirmModal) dom.orientationConfirmModal.classList.add('hidden');
    if (window.AndroidOrientation && window.AndroidOrientation.setOrientation) {
      try { window.AndroidOrientation.setOrientation('portrait', true); } catch (e) {}
    }
    syncOrientationUI('portrait');
  }

  function requestOrientationSwitch(target) {
    if (target === currentOrient) return;
    if (target === 'portrait') {
      revertToPortrait();
      return;
    }
    // Switching to landscape: apply temporarily & require confirm within 5 seconds
    if (window.AndroidOrientation && window.AndroidOrientation.setOrientation) {
      try { window.AndroidOrientation.setOrientation('landscape', false); } catch (e) {}
    }
    syncOrientationUI('landscape');
    clearOrientTimer();
    orientCountdown = 5;
    if (dom.orientationConfirmDesc) {
      dom.orientationConfirmDesc.textContent = '已切换为横屏模式（仅适配平板 / Pad），是否保留？（' + orientCountdown + ' 秒后自动切回竖屏）';
    }
    if (dom.btnOrientConfirm) {
      dom.btnOrientConfirm.textContent = '确定保留 (' + orientCountdown + 's)';
    }
    if (dom.orientationConfirmModal) dom.orientationConfirmModal.classList.remove('hidden');

    orientRevertTimer = setInterval(function () {
      orientCountdown -= 1;
      if (orientCountdown <= 0) {
        revertToPortrait();
        return;
      }
      if (dom.orientationConfirmDesc) {
        dom.orientationConfirmDesc.textContent = '已切换为横屏模式（仅适配平板 / Pad），是否保留？（' + orientCountdown + ' 秒后自动切回竖屏）';
      }
      if (dom.btnOrientConfirm) {
        dom.btnOrientConfirm.textContent = '确定保留 (' + orientCountdown + 's)';
      }
    }, 1000);
  }

  if (window.AndroidOrientation) {
    if (dom.orientationPrefRow) dom.orientationPrefRow.classList.remove('hidden');
    try {
      syncOrientationUI(window.AndroidOrientation.getOrientation());
    } catch (e) {
      syncOrientationUI('portrait');
    }
  }

  if (dom.handLayoutButtons) {
    dom.handLayoutButtons.forEach(function (btn) {
      btn.addEventListener('click', function () { applyHandLayout(btn.dataset.handlayout); });
    });
  }

  if (dom.orientationButtons) {
    dom.orientationButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        requestOrientationSwitch(btn.dataset.orient);
      });
    });
  }

  if (dom.btnOrientRevert) {
    dom.btnOrientRevert.addEventListener('click', revertToPortrait);
  }
  if (dom.btnOrientConfirm) {
    dom.btnOrientConfirm.addEventListener('click', function () {
      clearOrientTimer();
      if (dom.orientationConfirmModal) dom.orientationConfirmModal.classList.add('hidden');
      if (window.AndroidOrientation && window.AndroidOrientation.setOrientation) {
        try { window.AndroidOrientation.setOrientation('landscape', true); } catch (e) {}
      }
      syncOrientationUI('landscape');
    });
  }

  // Custom Background & Card Back Image Importers
  if (dom.btnImportBg && dom.inputCustomBg) {
    dom.btnImportBg.addEventListener('click', function () { dom.inputCustomBg.click(); });
    dom.inputCustomBg.addEventListener('change', function () {
      const f = dom.inputCustomBg.files && dom.inputCustomBg.files[0];
      dom.inputCustomBg.value = '';
      compressImageFile(f, 1600, 1000, 0.82, function (dataUrl) {
        try {
          localStorage.setItem(CUSTOM_BG_KEY, dataUrl);
          applyCustomBgFromStorage();
        } catch (err) {
          alert('背景图体积过大无法保存，请换一张较小的图片。');
        }
      });
    });
  }
  if (dom.btnClearBg) {
    dom.btnClearBg.addEventListener('click', function () {
      try { localStorage.removeItem(CUSTOM_BG_KEY); } catch (e) {}
      applyCustomBgFromStorage();
    });
  }

  if (dom.btnImportBack && dom.inputCustomBack) {
    dom.btnImportBack.addEventListener('click', function () { dom.inputCustomBack.click(); });
    dom.inputCustomBack.addEventListener('change', function () {
      const f = dom.inputCustomBack.files && dom.inputCustomBack.files[0];
      dom.inputCustomBack.value = '';
      compressImageFile(f, 320, 520, 0.88, function (dataUrl) {
        Cards.setCustomBackDataUrl(dataUrl);
        syncCustomBackUI();
      });
    });
  }
  if (dom.btnClearBack) {
    dom.btnClearBack.addEventListener('click', function () {
      Cards.setCustomBackDataUrl('');
      syncCustomBackUI();
    });
  }

  // Touch device: long-press & drag magnifier on captured piles (top-level fixed portal, never clipped!)
  (function initTouchCapturedLoupe() {
    const loupeEl = document.createElement('div');
    loupeEl.id = 'cap-loupe';
    loupeEl.className = 'cap-loupe hidden';
    loupeEl.innerHTML = '<div class="cap-loupe-card"><img alt="" draggable="false" /></div><div class="cap-loupe-label"></div>';
    document.body.appendChild(loupeEl);

    const loupeImg = loupeEl.querySelector('img');
    const loupeLabel = loupeEl.querySelector('.cap-loupe-label');

    const CAT_CN = { hikari: '光', tane: '种', tanzaku: '短', kasu: '素' };
    let holdTimer = null;
    let activeArea = null;
    let loupeActive = false;
    let currentCardEl = null;
    let startX = 0;
    let startY = 0;

    function clearLoupe() {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
      loupeActive = false;
      activeArea = null;
      if (currentCardEl) {
        currentCardEl.classList.remove('loupe-target');
        currentCardEl = null;
      }
      loupeEl.classList.add('hidden');
    }

    function findCardAtPoint(x, y, area) {
      if (!area) return null;
      if (document.elementsFromPoint) {
        const els = document.elementsFromPoint(x, y);
        for (let i = 0; i < els.length; i++) {
          const c = els[i].closest ? els[i].closest('.hf-card') : null;
          if (c && area.contains(c)) return c;
        }
      }
      // Fallback: nearest card in the same captured area (smooth scrubbing across gaps/overlaps)
      const cards = area.querySelectorAll('.hf-card');
      let best = null;
      let bestDist = 72;
      for (let i = 0; i < cards.length; i++) {
        const r = cards[i].getBoundingClientRect();
        const cx = r.left + r.width * 0.5;
        const cy = r.top + r.height * 0.5;
        const d = Math.hypot(x - cx, y - cy);
        if (d < bestDist) {
          bestDist = d;
          best = cards[i];
        }
      }
      return best;
    }

    function updateLoupe(cardEl, clientX, clientY) {
      if (!cardEl) return;
      if (currentCardEl !== cardEl) {
        if (currentCardEl) currentCardEl.classList.remove('loupe-target');
        currentCardEl = cardEl;
        currentCardEl.classList.add('loupe-target');

        const cid = cardEl.dataset.cardId;
        const img = cardEl.querySelector('img');
        if (img) loupeImg.src = img.src;

        const cardObj = cid ? Cards.DECK_DATA.find(function (c) { return c.id === cid; }) : null;
        if (cardObj) {
          let extra = CAT_CN[cardObj.type] || '';
          if (state.mode === 'roppyakken') {
            extra += ' · ' + Rules.getRoppyakkenCardPts(cardObj) + '点';
          } else if (state.mode === 'hanaawase' || state.mode === 'mushi') {
            extra += ' · ' + (cardObj.hanaPts || 0) + '点';
          }
          loupeLabel.textContent = cardObj.month + '月 ' + cardObj.name + '（' + extra + '）';
        } else {
          loupeLabel.textContent = cardEl.title || '';
        }
      }

      loupeEl.classList.remove('hidden');
      const lw = loupeEl.offsetWidth || 120;
      const lh = loupeEl.offsetHeight || 205;
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      const left = Math.max(10, Math.min(vw - lw - 10, clientX - lw * 0.5));
      // Opponent cards near top -> show BELOW finger; player cards near bottom -> show ABOVE finger
      let top;
      if (clientY < vh * 0.45) {
        top = Math.min(vh - lh - 10, clientY + 42);
      } else {
        top = Math.max(10, clientY - lh - 42);
      }
      loupeEl.style.left = Math.round(left) + 'px';
      loupeEl.style.top = Math.round(top) + 'px';
    }

    document.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1) { clearLoupe(); return; }
      const area = e.target && e.target.closest ? e.target.closest('.captured-area') : null;
      if (!area) return;
      const t = e.touches[0];
      const initialCard = findCardAtPoint(t.clientX, t.clientY, area);
      if (!initialCard) return;

      activeArea = area;
      startX = t.clientX;
      startY = t.clientY;
      holdTimer = setTimeout(function () {
        holdTimer = null;
        loupeActive = true;
        if (navigator.vibrate) { try { navigator.vibrate(12); } catch (err) {} }
        const cardNow = findCardAtPoint(startX, startY, activeArea) || initialCard;
        updateLoupe(cardNow, startX, startY);
      }, 180);
    }, { passive: true });

    document.addEventListener('touchmove', function (e) {
      if (!activeArea || !e.touches || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (!loupeActive) {
        if (Math.hypot(t.clientX - startX, t.clientY - startY) > 12) {
          clearLoupe();
        }
        return;
      }
      e.preventDefault();
      const card = findCardAtPoint(t.clientX, t.clientY, activeArea);
      if (card) updateLoupe(card, t.clientX, t.clientY);
    }, { passive: false });

    document.addEventListener('touchend', clearLoupe, { passive: true });
    document.addEventListener('touchcancel', clearLoupe, { passive: true });
    document.addEventListener('contextmenu', function (e) {
      if (e.target && e.target.closest && e.target.closest('.captured-area')) {
        e.preventDefault();
      }
    });
  })();

  // Show Windows/Android download links ONLY when opened on the web (hide inside native EXE / Android APK)
  (function initWebDownloadBar() {
    const bar = document.getElementById('menu-download-bar');
    if (!bar) return;
    const isNativeAndroid = Boolean(window.AndroidOrientation || (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()));
    const host = (window.location && window.location.hostname) || '';
    const isLocalDesktop = host === '127.0.0.1' || host === 'localhost' || window.location.protocol === 'file:';
    if (!isNativeAndroid && !isLocalDesktop) {
      bar.classList.remove('hidden');
    }
  })();

  // Global subtle UI click sound for buttons (menus, tabs, settings, dialogs)
  document.addEventListener('click', function (e) {
    const btn = e.target && e.target.closest ? e.target.closest('button') : null;
    if (btn && !btn.disabled && Audio.playUiClick) {
      Audio.playUiClick();
    }
  });

  if (dom.btnQuickChat && dom.quickChatMenu) {
    dom.btnQuickChat.addEventListener('click', function (e) {
      e.stopPropagation();
      dom.quickChatMenu.classList.toggle('hidden');
    });
    document.addEventListener('click', function (e) {
      if (!dom.quickChatMenu.classList.contains('hidden')
        && !dom.quickChatMenu.contains(e.target)
        && e.target !== dom.btnQuickChat) {
        dom.quickChatMenu.classList.add('hidden');
      }
    });
  }
  if (dom.quickChatButtons) {
    dom.quickChatButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        sendQuickChat(btn.dataset.phrase);
      });
    });
  }

  dom.ruleCheckboxes.forEach(function (cb) {
    cb.addEventListener('change', function () {
      if (isRulesLocked()) {
        cb.checked = Boolean(state.ruleOpts[cb.dataset.rule]);
        return;
      }
      state.ruleOpts[cb.dataset.rule] = cb.checked;
      saveSettings();
    });
  });

  function syncRuleSelectUI(isDisabled) {
    dom.ruleSelectGroups.forEach(function (group) {
      const key = group.dataset.ruleSelect;
      const curVal = String(state.ruleOpts[key]);
      group.classList.toggle('is-disabled', Boolean(isDisabled));
      group.querySelectorAll('button').forEach(function (btn) {
        btn.classList.toggle('selected', btn.dataset.val === curVal);
        btn.disabled = Boolean(isDisabled);
      });
    });
  }

  dom.ruleSelectGroups.forEach(function (group) {
    const key = group.dataset.ruleSelect;
    group.querySelectorAll('button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (isRulesLocked()) return;
        const raw = btn.dataset.val;
        state.ruleOpts[key] = key === 'koikoiComboExtra' ? parseInt(raw, 10) : raw;
        syncRuleSelectUI(false);
        saveSettings();
      });
    });
  });

  if (dom.btnResetStats) {
    dom.btnResetStats.addEventListener('click', function () {
      if (!confirm('确定清空所有战绩与役种达成次数统计吗？此操作无法撤销。')) return;
      playerStats = createEmptyStats();
      saveStats();
      renderStatsTab();
    });
  }

  if (dom.btnResetAchievements) {
    dom.btnResetAchievements.addEventListener('click', function () {
      if (!confirm('确定重置全部已解锁的成就吗？此操作无法撤销。')) return;
      unlockedAchievements = {};
      saveAchievements();
      renderAchievementsTab();
    });
  }

  dom.btnResetSettings.addEventListener('click', function () {
    if (isRulesLocked()) return;
    state.ruleOpts = Rules.mergeRuleOpts();
    dom.ruleCheckboxes.forEach(function (cb) {
      cb.checked = Boolean(state.ruleOpts[cb.dataset.rule]);
    });
    syncRuleSelectUI(false);
    saveSettings();
  });

  // Match Modals & Navigation
  dom.btnCallKoikoi.addEventListener('click', function () { handlePlayerKoiKoiChoice(true); });
  dom.btnCallShobu.addEventListener('click', function () { handlePlayerKoiKoiChoice(false); });
  if (dom.btnKoikoiPeek) {
    dom.btnKoikoiPeek.addEventListener('click', function () {
      state.koikoiPeeking = true;
      dom.koikoiModal.classList.add('hidden');
      if (dom.koikoiPeekBar) dom.koikoiPeekBar.classList.remove('hidden');
    });
  }
  if (dom.btnKoikoiReturn) {
    dom.btnKoikoiReturn.addEventListener('click', function () {
      state.koikoiPeeking = false;
      if (dom.koikoiPeekBar) dom.koikoiPeekBar.classList.add('hidden');
      dom.koikoiModal.classList.remove('hidden');
    });
  }
  dom.btnNextRound.addEventListener('click', handleNextRoundClick);
  dom.btnReturnMenu.addEventListener('click', returnToMenu);
  dom.btnMenu.addEventListener('click', function () {
    const isFinished = state.phase === 'ROUND_END' && state.lastSettlement && state.lastSettlement.isFinal;
    if (isFinished || !dom.exitConfirmModal) {
      returnToMenu();
    } else {
      dom.exitConfirmModal.classList.remove('hidden');
    }
  });
  if (dom.btnExitCancel && dom.exitConfirmModal) {
    dom.btnExitCancel.addEventListener('click', function () {
      dom.exitConfirmModal.classList.add('hidden');
    });
  }
  if (dom.btnExitConfirm && dom.exitConfirmModal) {
    dom.btnExitConfirm.addEventListener('click', function () {
      dom.exitConfirmModal.classList.add('hidden');
      returnToMenu();
    });
  }

  function returnToMenu() {
    state.sessionToken += 1;
    state.phase = 'IDLE';
    state.koikoiPeeking = false;
    resetOnlineState();
    dom.oyaModal.classList.add('hidden');
    dom.settlementModal.classList.add('hidden');
    dom.koikoiModal.classList.add('hidden');
    if (dom.exitConfirmModal) dom.exitConfirmModal.classList.add('hidden');
    if (dom.koikoiPeekBar) dom.koikoiPeekBar.classList.add('hidden');
    dom.gameTable.classList.add('hidden');
    dom.menuScreen.classList.remove('hidden');
    syncMenuUI();
  }

  window.addEventListener('beforeunload', sendLeaveBestEffort);

  // Remember online nicknames locally
  const NICKNAME_STORAGE_KEY = 'hanafuda_nicknames_v1';
  try {
    const savedNames = JSON.parse(localStorage.getItem(NICKNAME_STORAGE_KEY) || '{}');
    if (savedNames.host && dom.inputHostName) dom.inputHostName.value = savedNames.host;
    if (savedNames.guest && dom.inputGuestName) dom.inputGuestName.value = savedNames.guest;
  } catch (e) {}
  function persistNicknames() {
    try {
      localStorage.setItem(NICKNAME_STORAGE_KEY, JSON.stringify({
        host: dom.inputHostName ? dom.inputHostName.value.trim() : '',
        guest: dom.inputGuestName ? dom.inputGuestName.value.trim() : ''
      }));
    } catch (e) {}
  }
  if (dom.inputHostName) dom.inputHostName.addEventListener('input', persistNicknames);
  if (dom.inputGuestName) dom.inputGuestName.addEventListener('input', persistNicknames);

  // Esc key closes non-critical modals (Settings, Exit Confirm, Online Lobby when not in active room)
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (dom.exitConfirmModal && !dom.exitConfirmModal.classList.contains('hidden')) {
      dom.exitConfirmModal.classList.add('hidden');
      return;
    }
    if (dom.settingsModal && !dom.settingsModal.classList.contains('hidden')) {
      dom.settingsModal.classList.add('hidden');
      return;
    }
    if (dom.onlineModal && !dom.onlineModal.classList.contains('hidden')) {
      if (net.role === 'host' && !net.matchStarted) resetOnlineState();
      dom.onlineModal.classList.add('hidden');
    }
  });

  // Lightweight heartbeat so native local server stays alive while window is open
  setInterval(function () {
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      fetch('/api/ping').catch(function () {});
    }
  }, 4000);

  applyCardFaceStyle();
  applyHandLayout();
  applyRandomFlip(state.randomFlipCards);
  syncMenuUI();
  checkAutoJoinFromURL();
})(window);
