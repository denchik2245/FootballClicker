(function () {
  'use strict';

  const players = [
    { id: 'gk', position: 'ВР', role: 'ВРАТАРЬ', name: 'АКИНФЕИЩЕ', x: 50, y: 89, hue: 52, skin: '#bd754c', hair: '#19120d', mark: 'А', image: { folder: 'akinfeev', prefix: 'akinfeev' } },
    { id: 'lb', position: 'ЛЗ', role: 'ЗАЩИТНИК', name: 'ДЗЮБИНАТОР', x: 18, y: 71, hue: 174, skin: '#9f5e3e', hair: '#0f1012', mark: 'Д', image: { folder: 'dzuba', prefix: 'dzuba' } },
    { id: 'cb1', position: 'ЦЗ', role: 'ЗАЩИТНИК', name: 'ЯМАЛИТО', x: 39, y: 74, hue: 18, skin: '#d39163', hair: '#6b321d', mark: 'Я', image: { folder: 'yamal', prefix: 'yamal' } },
    { id: 'cb2', position: 'ЦЗ', role: 'ЗАЩИТНИК', name: 'КЕЙНЫЧ', x: 61, y: 74, hue: 282, skin: '#814b35', hair: '#18100c', mark: 'К', image: { folder: 'kane', prefix: 'kane' } },
    { id: 'rb', position: 'ПЗ', role: 'ЗАЩИТНИК', name: 'АРШАВИНЬО', x: 82, y: 71, hue: 214, skin: '#e2a477', hair: '#b86b25', mark: 'А', image: { folder: 'arshavin', prefix: 'arshavin' } },
    { id: 'cm1', position: 'ЦП', role: 'ПОЛУЗАЩИТНИК', name: 'ХОЛЛАНДЫЧ', x: 28, y: 49, hue: 326, skin: '#a96743', hair: '#2c1712', mark: 'Х', image: { folder: 'holland', prefix: 'holland' } },
    { id: 'cm2', position: 'АП', role: 'ПОЛУЗАЩИТНИК', name: 'МЕССИШВИЛИ', x: 50, y: 55, hue: 44, skin: '#d89567', hair: '#15110e', mark: 'М', image: { folder: 'Messi', prefix: 'Messi' } },
    { id: 'cm3', position: 'ЦП', role: 'ПОЛУЗАЩИТНИК', name: 'БЕЛЛИГОЛОВ', x: 72, y: 49, hue: 258, skin: '#75432e', hair: '#d9b16f', mark: 'Б', image: { folder: 'bellingem', prefix: 'bellingem' } },
    { id: 'lw', position: 'ЛФ', role: 'НАПАДАЮЩИЙ', name: 'НЕЙМАРЫЧ', x: 24, y: 24, hue: 190, skin: '#c17d54', hair: '#f3c65d', mark: 'Н', image: { folder: 'neymar', prefix: 'neymar' } },
    { id: 'st', position: 'НП', role: 'НАПАДАЮЩИЙ', name: 'РОНАЛДО ДЭП', x: 50, y: 17, hue: 8, skin: '#e1a275', hair: '#24130d', mark: 'Р', image: { folder: 'ronaldo', prefix: 'ronaldo' } },
    { id: 'rw', position: 'ПФ', role: 'НАПАДАЮЩИЙ', name: 'МБАППЫЧ', x: 76, y: 24, hue: 104, skin: '#8c563e', hair: '#111111', mark: 'М', image: { folder: 'mbappe', prefix: 'mbappe' } }
  ];

  // goal — реальное количество обычных кликов до следующей ступени.
  const tiers = [
    { id: 'rookie', name: 'НОВИЧОК', rating: 42, goal: 50 },
    { id: 'amateur', name: 'ЛЮБИТЕЛЬ', rating: 50, goal: 200 },
    { id: 'pro', name: 'ПРОФИ', rating: 60, goal: 500 },
    { id: 'star', name: 'ЗВЕЗДА', rating: 72, goal: 1200 },
    { id: 'superstar', name: 'СУПЕРЗВЕЗДА', rating: 84, goal: 2500 },
    { id: 'legend', name: 'ЛЕГЕНДА', rating: 99, goal: null }
  ];

  const leagues = [
    {
      id: 'yard', name: 'Дворовая лига', target: 535,
      opponent: 'ДИКИЕ БУТСЫ', mark: 'ДБ', color: '#ffb600',
      botName: 'Шустрый Коля', botRate: 1.35, adaptChance: 0.58
    },
    {
      id: 'school', name: 'Школьная лига', target: 650,
      opponent: 'ГРОМКИЕ МЯЧИ', mark: 'ГМ', color: '#29c8ff',
      botName: 'Капитан Свисток', botRate: 1.55, adaptChance: 0.62
    },
    {
      id: 'city', name: 'Городская лига', target: 790,
      opponent: 'НЕОНОВЫЕ ТИГРЫ', mark: 'НТ', color: '#ff5a91',
      botName: 'Неоновый Макс', botRate: 1.8, adaptChance: 0.67
    },
    {
      id: 'champion', name: 'Чемпионская лига', target: 930,
      opponent: 'ЗОЛОТЫЕ ЛЬВЫ', mark: 'ЗЛ', color: '#f9da4b',
      botName: 'Золотой Лев', botRate: 2.05, adaptChance: 0.72
    },
    {
      id: 'cosmic', name: 'Космическая лига', target: null,
      opponent: 'КОСМО-РОБОТЫ', mark: 'КР', color: '#a77dff',
      botName: 'Робот 67', botRate: 2.3, adaptChance: 0.76
    }
  ];

  const achievements = [
    { id: 'warmup', clicks: 100, icon: '🔥', name: 'РАЗОГРЕВ', text: 'Сделано 100 кликов' },
    { id: 'fast', clicks: 500, icon: '⚡', name: 'БЫСТРЫЙ ПАЛЕЦ', text: 'Сделано 500 кликов' },
    { id: 'machine', clicks: 1000, icon: '🤖', name: 'КЛИК-МАШИНА', text: 'Сделано 1 000 кликов' },
    { id: 'ultra', clicks: 2500, icon: '💥', name: 'УЛЬТРА-ТЕМП', text: 'Сделано 2 500 кликов' },
    { id: 'legend', clicks: 5000, icon: '👑', name: 'КОРОЛЬ КЛИКОВ', text: 'Сделано 5 000 кликов' }
  ];

  window.F67_DATA = { players, tiers, leagues, achievements };
})();
