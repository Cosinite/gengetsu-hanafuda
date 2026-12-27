/* ==========================================================================
   花札 48张完整牌谱与任天堂风格传统矢量牌面 (assets/cards/*.svg)
   ========================================================================== */

(function (global) {
  'use strict';

  const MONTHS = [
    { month: 1,  cn: '一月·松', jp: '松' },
    { month: 2,  cn: '二月·梅', jp: '梅' },
    { month: 3,  cn: '三月·樱', jp: '桜' },
    { month: 4,  cn: '四月·藤', jp: '藤' },
    { month: 5,  cn: '五月·菖蒲', jp: '菖蒲' },
    { month: 6,  cn: '六月·牡丹', jp: '牡丹' },
    { month: 7,  cn: '七月·萩', jp: '萩' },
    { month: 8,  cn: '八月·芒', jp: '芒' },
    { month: 9,  cn: '九月·菊', jp: '菊' },
    { month: 10, cn: '十月·枫', jp: '紅葉' },
    { month: 11, cn: '十一月·柳', jp: '柳' },
    { month: 12, cn: '十二月·桐', jp: '桐' }
  ];

  // Classic 48 cards mapped 1:1 to assets/cards/<id>.svg
  const DECK_DATA = [
    // 1月 松 (Pine)
    { id: '1_hikari', month: 1, type: 'hikari',  tags: ['hikari', 'matsu_crane'], name: '松上鹤', hanaPts: 20 },
    { id: '1_tan',    month: 1, type: 'tanzaku', tags: ['akatan'],                name: '松赤短', hanaPts: 5 },
    { id: '1_kasu1',  month: 1, type: 'kasu',    tags: [],                        name: '松素',   hanaPts: 1 },
    { id: '1_kasu2',  month: 1, type: 'kasu',    tags: [],                        name: '松素',   hanaPts: 1 },

    // 2月 梅 (Plum)
    { id: '2_tane',   month: 2, type: 'tane',    tags: ['ume_uguisu'],            name: '梅上莺', hanaPts: 10 },
    { id: '2_tan',    month: 2, type: 'tanzaku', tags: ['akatan'],                name: '梅赤短', hanaPts: 5 },
    { id: '2_kasu1',  month: 2, type: 'kasu',    tags: [],                        name: '梅素',   hanaPts: 1 },
    { id: '2_kasu2',  month: 2, type: 'kasu',    tags: [],                        name: '梅素',   hanaPts: 1 },

    // 3月 樱 (Cherry)
    { id: '3_hikari', month: 3, type: 'hikari',  tags: ['hikari', 'sakura_maku'], name: '樱上幕', hanaPts: 20 },
    { id: '3_tan',    month: 3, type: 'tanzaku', tags: ['akatan'],                name: '樱赤短', hanaPts: 5 },
    { id: '3_kasu1',  month: 3, type: 'kasu',    tags: [],                        name: '樱素',   hanaPts: 1 },
    { id: '3_kasu2',  month: 3, type: 'kasu',    tags: [],                        name: '樱素',   hanaPts: 1 },

    // 4月 藤 (Wisteria)
    { id: '4_tane',   month: 4, type: 'tane',    tags: [],                        name: '藤上不如归', hanaPts: 10 },
    { id: '4_tan',    month: 4, type: 'tanzaku', tags: ['plain_tan'],             name: '藤短册',     hanaPts: 5 },
    { id: '4_kasu1',  month: 4, type: 'kasu',    tags: [],                        name: '藤素',       hanaPts: 1 },
    { id: '4_kasu2',  month: 4, type: 'kasu',    tags: [],                        name: '藤素',       hanaPts: 1 },

    // 5月 菖蒲 (Iris)
    { id: '5_tane',   month: 5, type: 'tane',    tags: [],                        name: '菖蒲八桥', hanaPts: 10 },
    { id: '5_tan',    month: 5, type: 'tanzaku', tags: ['plain_tan'],             name: '菖蒲短册', hanaPts: 5 },
    { id: '5_kasu1',  month: 5, type: 'kasu',    tags: [],                        name: '菖蒲素',   hanaPts: 1 },
    { id: '5_kasu2',  month: 5, type: 'kasu',    tags: [],                        name: '菖蒲素',   hanaPts: 1 },

    // 6月 牡丹 (Peony)
    { id: '6_tane',   month: 6, type: 'tane',    tags: ['cho'],                   name: '牡丹蝴蝶', hanaPts: 10 },
    { id: '6_tan',    month: 6, type: 'tanzaku', tags: ['aotan'],                 name: '牡丹青短', hanaPts: 5 },
    { id: '6_kasu1',  month: 6, type: 'kasu',    tags: [],                        name: '牡丹素',   hanaPts: 1 },
    { id: '6_kasu2',  month: 6, type: 'kasu',    tags: [],                        name: '牡丹素',   hanaPts: 1 },

    // 7月 萩 (Bush Clover)
    { id: '7_tane',   month: 7, type: 'tane',    tags: ['ino'],                   name: '萩间猪', hanaPts: 10 },
    { id: '7_tan',    month: 7, type: 'tanzaku', tags: ['plain_tan'],             name: '萩短册', hanaPts: 5 },
    { id: '7_kasu1',  month: 7, type: 'kasu',    tags: [],                        name: '萩素',   hanaPts: 1 },
    { id: '7_kasu2',  month: 7, type: 'kasu',    tags: [],                        name: '萩素',   hanaPts: 1 },

    // 8月 芒 (Susuki)
    { id: '8_hikari', month: 8, type: 'hikari',  tags: ['hikari', 'tsuki'],       name: '芒上月', hanaPts: 20 },
    { id: '8_tane',   month: 8, type: 'tane',    tags: [],                        name: '芒上雁', hanaPts: 10 },
    { id: '8_kasu1',  month: 8, type: 'kasu',    tags: [],                        name: '芒素',   hanaPts: 1 },
    { id: '8_kasu2',  month: 8, type: 'kasu',    tags: [],                        name: '芒素',   hanaPts: 1 },

    // 9月 菊 (Chrysanthemum)
    { id: '9_tane',   month: 9, type: 'tane',    tags: ['sake'],                  name: '菊上杯', hanaPts: 10 },
    { id: '9_tan',    month: 9, type: 'tanzaku', tags: ['aotan'],                 name: '菊青短', hanaPts: 5 },
    { id: '9_kasu1',  month: 9, type: 'kasu',    tags: [],                        name: '菊素',   hanaPts: 1 },
    { id: '9_kasu2',  month: 9, type: 'kasu',    tags: [],                        name: '菊素',   hanaPts: 1 },

    // 10月 枫 (Maple)
    { id: '10_tane',  month: 10, type: 'tane',    tags: ['shika'],                name: '枫间鹿', hanaPts: 10 },
    { id: '10_tan',   month: 10, type: 'tanzaku', tags: ['aotan'],                name: '枫青短', hanaPts: 5 },
    { id: '10_kasu1', month: 10, type: 'kasu',    tags: [],                       name: '枫素',   hanaPts: 1 },
    { id: '10_kasu2', month: 10, type: 'kasu',    tags: [],                       name: '枫素',   hanaPts: 1 },

    // 11月 柳 (Willow / Rain)
    { id: '11_hikari', month: 11, type: 'hikari',  tags: ['hikari', 'rain'],      name: '柳间道风', hanaPts: 20 },
    { id: '11_tane',   month: 11, type: 'tane',    tags: [],                      name: '柳上燕',   hanaPts: 10 },
    { id: '11_tan',    month: 11, type: 'tanzaku', tags: ['plain_tan'],           name: '柳短册',   hanaPts: 5 },
    { id: '11_kasu',   month: 11, type: 'kasu',    tags: ['rain_kasu'],           name: '柳雷鼓',   hanaPts: 1 },

    // 12月 桐 (Paulownia)
    { id: '12_hikari', month: 12, type: 'hikari',  tags: ['hikari', 'phoenix'],   name: '桐上凤凰', hanaPts: 20 },
    { id: '12_kasu1',  month: 12, type: 'kasu',    tags: [],                      name: '桐素',     hanaPts: 1 },
    { id: '12_kasu2',  month: 12, type: 'kasu',    tags: ['kiri_yellow'],         name: '桐黄素',   hanaPts: 1 },
    { id: '12_kasu3',  month: 12, type: 'kasu',    tags: [],                      name: '桐素',     hanaPts: 1 }
  ];

  let customBackDataUrl = '';
  try {
    customBackDataUrl = localStorage.getItem('hanafuda_custom_back_v1') || '';
  } catch (e) {}

  function setCustomBackDataUrl(dataUrl) {
    customBackDataUrl = dataUrl || '';
    try {
      if (customBackDataUrl) localStorage.setItem('hanafuda_custom_back_v1', customBackDataUrl);
      else localStorage.removeItem('hanafuda_custom_back_v1');
    } catch (e) {}
    refreshDeckImages();
  }

  function hasCustomBack() {
    return Boolean(customBackDataUrl);
  }

  function getActiveDeckColor() {
    return (document.body && document.body.dataset.deckColor === 'red') ? 'red' : 'black';
  }

  function getActiveCardFace() {
    return (document.body && document.body.dataset.cardFace === 'bnf1902') ? 'bnf1902' : 'classic';
  }

  function getCardImagePath(cardId, deckColor) {
    if (cardId === 'back' && customBackDataUrl) {
      return customBackDataUrl;
    }
    const color = (deckColor === 'red' || deckColor === 'black') ? deckColor : getActiveDeckColor();
    if (getActiveCardFace() === 'bnf1902') {
      return 'assets/cards/bnf1902/' + color + '/' + cardId + '.webp';
    }
    return 'assets/cards/' + color + '/' + cardId + '.svg';
  }

  function refreshDeckImages(deckColor) {
    const color = (deckColor === 'red' || deckColor === 'black') ? deckColor : getActiveDeckColor();
    const imgs = document.querySelectorAll('img.hf-card-img[data-card-img-id]');
    for (let i = 0; i < imgs.length; i++) {
      const id = imgs[i].dataset.cardImgId;
      if (id) {
        const nextSrc = getCardImagePath(id, color);
        if (imgs[i].getAttribute('src') !== nextSrc) {
          imgs[i].setAttribute('src', nextSrc);
        }
      }
    }
  }

  function createDeck() {
    return DECK_DATA.map(function (c) {
      return {
        id: c.id,
        month: c.month,
        type: c.type,
        tags: c.tags.slice(),
        name: c.name,
        hanaPts: c.hanaPts,
        upsideDown: Math.random() < 0.5
      };
    });
  }

  function shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function renderCardElement(card, options) {
    const opts = options || {};
    const el = document.createElement('div');
    el.className = 'hf-card';

    const img = document.createElement('img');
    img.className = 'hf-card-img';
    img.draggable = false;

    if (opts.faceDown) {
      el.classList.add('card-back');
      img.dataset.cardImgId = 'back';
      img.src = getCardImagePath('back');
      img.alt = '花札牌背';
    } else if (card) {
      el.dataset.cardId = card.id;
      el.dataset.month = String(card.month);
      if (card.upsideDown && !opts.upright) {
        el.classList.add('upside-down');
      }
      img.dataset.cardImgId = card.id;
      img.src = getCardImagePath(card.id);
      img.alt = card.name;
    }

    el.appendChild(img);

    if (opts.extraClass) {
      el.classList.add(opts.extraClass);
    }
    return el;
  }

  global.HanafudaCards = {
    MONTHS: MONTHS,
    DECK_DATA: DECK_DATA,
    createDeck: createDeck,
    shuffle: shuffle,
    getActiveDeckColor: getActiveDeckColor,
    getCardImagePath: getCardImagePath,
    setCustomBackDataUrl: setCustomBackDataUrl,
    hasCustomBack: hasCustomBack,
    refreshDeckImages: refreshDeckImages,
    renderCardElement: renderCardElement
  };
})(window);
