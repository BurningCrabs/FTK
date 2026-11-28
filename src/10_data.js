// ===== content: biomes, heroes, abilities, enemies, dialogues =====
const STAT_NAMES = { str: 'Сила', per: 'Чутьё', int: 'Разум', spd: 'Скорость' };

const BIOMES = {
  forest: { name: 'Изумрудная Пуща', cost: 1, colors: [0x4f8a3c, 0x5a9644, 0x467d37], h: [.3, .6], ground: 0x4f8a3c,
    decor: [['pine', 5], ['oak', 3], ['bush', 2], ['grass', 1.5], ['rock', .5]], count: [2, 4],
    groups: [['wolf', 'wolf'], ['bandit', 'wolf'], ['bandit', 'bandit']] },
  plains: { name: 'Золотые Луга', cost: 1, colors: [0xb7bf4e, 0xc7ca58, 0xa8b647], h: [.15, .35], ground: 0xb7bf4e,
    decor: [['wheat', 4], ['grass', 3], ['haystack', .8], ['bush', 1], ['oak', .5], ['rock', .4]], count: [1, 3],
    groups: [['bandit', 'bandit', 'bandit'], ['scarecrow', 'bandit'], ['chief', 'bandit']] },
  swamp: { name: 'Гнилая Топь', cost: 2, colors: [0x4a6b55, 0x3f5f4f, 0x56755a], h: [.02, .14], ground: 0x4a6b55,
    decor: [['deadTree', 3], ['reeds', 4], ['mushroom', 2], ['rock', .5], ['bush', .5]], count: [1, 3],
    groups: [['toad', 'toad'], ['lurker', 'toad'], ['lurker', 'lurker']] },
  frost: { name: 'Седой Кряж', cost: 2, colors: [0xdfe8ee, 0xcfdbe4, 0xeef3f6], h: [.55, 1.1], ground: 0xdfe8ee,
    decor: [['snowPine', 4], ['iceShard', 1.5], ['rock', 2]], count: [0, 2],
    groups: [['snowwolf', 'snowwolf'], ['golem'], ['golem', 'snowwolf']] },
  ash: { name: 'Пепельная Пустошь', cost: 1, colors: [0x4a3f44, 0x55474a, 0x40363b], h: [.3, .7], ground: 0x4a3f44,
    decor: [['ashSpike', 3], ['deadTree', 1.5], ['rock', 1.5], ['lava', 2.2]], count: [0, 2],
    groups: [['imp', 'imp'], ['ashguard', 'imp'], ['ashguard', 'ashguard']] },
};

const HERO_DEFS = [
  { id: 'brand', name: 'Бранд', cls: 'Кузнец', tint: '#e08a4a', hp: 36, armor: 2, focus: 2, main: 'str', hpGain: 7,
    stats: { str: 76, per: 55, int: 45, spd: 55 }, abilities: ['smash', 'sweep', 'guard'],
    model: { body: 0x8a5230, legs: 0x3b3028, skin: 0xe0a37a, hat: 'helm', hatColor: 0x9aa3ad, weapon: 'hammer', shield: 0x7a5a3a, belt: 0x3b3028 } },
  { id: 'iva', name: 'Ива', cls: 'Следопыт', tint: '#8cc06c', hp: 28, armor: 1, focus: 3, main: 'per', hpGain: 5,
    stats: { str: 50, per: 80, int: 55, spd: 76 }, abilities: ['shot', 'venom', 'volley'],
    model: { body: 0x3f7a3a, legs: 0x4a3a2c, skin: 0xe8b48c, hat: 'hood', hatColor: 0x2f5a30, weapon: 'bow', belt: 0x6b4a2f } },
  { id: 'miron', name: 'Мирон', cls: 'Книжник', tint: '#72a9e3', hp: 24, armor: 0, focus: 4, main: 'int', hpGain: 4,
    stats: { str: 40, per: 60, int: 80, spd: 60 }, abilities: ['spark', 'chain', 'mend'],
    model: { body: 0x3b4f9a, legs: 0x2b2f45, skin: 0xd9a07a, hat: 'wizard', hatColor: 0x2f3f77, weapon: 'staff', gem: 0x72d3e3, belt: 0xe6ad42 } },
];

// target is relative to the user: 'enemy' = one opponent, 'allEnemies' = every opponent
const ABILITIES = {
  smash: { name: 'Удар молота', stat: 'str', slots: 3, dmg: 10, kind: 'phys', target: 'enemy', perfect: { stun: 1 }, desc: 'Один враг. Все слоты: оглушение.' },
  sweep: { name: 'Размах', stat: 'str', slots: 4, dmg: 6, kind: 'phys', target: 'allEnemies', desc: 'Бьёт по всем врагам.' },
  guard: { name: 'Стена щитов', slots: 0, kind: 'buff', target: 'self', status: { type: 'guard', turns: 2, power: 3 }, desc: 'Броня +3 на два раунда. Враги чаще бьют по Бранду.' },
  shot: { name: 'Меткий выстрел', stat: 'per', slots: 3, dmg: 9, kind: 'phys', target: 'enemy', ranged: 0xf1e8d3, perfect: { pierce: true, mult: 1.5 }, desc: 'Один враг. Все слоты: сквозь броню, урон ×1,5.' },
  venom: { name: 'Ядовитая стрела', stat: 'per', slots: 4, dmg: 5, kind: 'phys', target: 'enemy', ranged: 0x8cc06c, status: { type: 'poison', turns: 3, power: 3, need: 3 }, desc: 'Три слота и больше: яд, 3 урона три хода.' },
  volley: { name: 'Залп', stat: 'per', slots: 3, dmg: 5, kind: 'phys', target: 'allEnemies', ranged: 0xf1e8d3, desc: 'Стрелы по всем врагам.' },
  spark: { name: 'Искра', stat: 'int', slots: 2, dmg: 7, kind: 'magic', target: 'enemy', ranged: 0x72d3e3, desc: 'Один враг. Магия не замечает броню.' },
  chain: { name: 'Цепная молния', stat: 'int', slots: 4, dmg: 6, kind: 'magic', target: 'allEnemies', ranged: 0x9fe3ff, perfect: { status: { type: 'weak', turns: 3 } }, desc: 'Все враги, мимо брони. Все слоты: слабость.' },
  mend: { name: 'Исцеление', stat: 'int', slots: 3, heal: 13, kind: 'heal', target: 'ally', perfect: { cleanse: true }, desc: 'Лечит союзника. Все слоты: снимает яд и огонь.' },
  // enemies
  bite: { name: 'Укус', slots: 2, dmg: 6, kind: 'phys', target: 'enemy' },
  bite2: { name: 'Рваная пасть', slots: 3, dmg: 9, kind: 'phys', target: 'enemy' },
  stab: { name: 'Удар кинжалом', slots: 3, dmg: 7, kind: 'phys', target: 'enemy' },
  cleave: { name: 'Рубящий удар', slots: 3, dmg: 11, kind: 'phys', target: 'enemy' },
  reap: { name: 'Жатва', slots: 2, dmg: 6, kind: 'phys', target: 'allEnemies' },
  spit: { name: 'Ядовитый плевок', slots: 2, dmg: 6, kind: 'phys', target: 'enemy', ranged: 0x9acb4a, status: { type: 'poison', turns: 3, power: 2, need: 2 } },
  grasp: { name: 'Хватка из ила', slots: 3, dmg: 11, kind: 'phys', target: 'enemy', perfect: { stun: 1 } },
  curse: { name: 'Проклятие', slots: 3, dmg: 12, kind: 'magic', target: 'enemy', ranged: 0xb06fe3, status: { type: 'weak', turns: 3, need: 2 } },
  miasma: { name: 'Гнилой туман', slots: 3, dmg: 6, kind: 'magic', target: 'allEnemies', ranged: 0x7fa86a, status: { type: 'poison', turns: 2, power: 2, need: 2 } },
  frostbite: { name: 'Ледяные клыки', slots: 2, dmg: 9, kind: 'phys', target: 'enemy' },
  slam: { name: 'Удар глыбой', slots: 4, dmg: 17, kind: 'phys', target: 'enemy', perfect: { stun: 1 } },
  firespit: { name: 'Огненный плевок', slots: 2, dmg: 8, kind: 'magic', target: 'enemy', ranged: 0xff7a2a, status: { type: 'burn', turns: 2, power: 3, need: 2 } },
  ashblade: { name: 'Пепельный клинок', slots: 3, dmg: 14, kind: 'phys', target: 'enemy' },
  beaconblade: { name: 'Клинок погасшего маяка', slots: 4, dmg: 22, kind: 'phys', target: 'enemy' },
  firewave: { name: 'Огненный вал', slots: 3, dmg: 10, kind: 'magic', target: 'allEnemies', ranged: 0xff5a1a, status: { type: 'burn', turns: 2, power: 3, need: 2 } },
  firewave_weak: { name: 'Захлебнувшийся вал', slots: 3, dmg: 6, kind: 'phys', target: 'allEnemies', ranged: 0xb8805a },
};

const ENEMIES = {
  wolf: { name: 'Волк', hp: 14, armor: 0, acc: 65, spd: 70, xp: 5, gold: [2, 5], model: 'wolf', tint: 0x6b6f76, abilities: ['bite'] },
  alpha: { name: 'Вожак стаи', hp: 26, armor: 1, acc: 72, spd: 75, xp: 10, gold: [0, 0], model: 'wolf', tint: 0x3d4046, scale: 1.3, abilities: ['bite2'] },
  bandit: { name: 'Разбойник', hp: 18, armor: 1, acc: 65, spd: 55, xp: 6, gold: [5, 9], model: 'bandit', abilities: ['stab'] },
  chief: { name: 'Главарь', hp: 30, armor: 2, acc: 70, spd: 58, xp: 11, gold: [12, 18], model: 'chief', abilities: ['cleave', 'cleave', 'stab'] },
  scarecrow: { name: 'Пугало-жнец', hp: 26, armor: 0, acc: 68, spd: 50, xp: 9, gold: [4, 8], model: 'scarecrow', abilities: ['reap', 'reap', 'stab'] },
  toad: { name: 'Ядовитая жаба', hp: 22, armor: 1, acc: 68, spd: 45, xp: 9, gold: [3, 7], model: 'toad', abilities: ['spit'] },
  lurker: { name: 'Топляк', hp: 34, armor: 2, acc: 68, spd: 40, xp: 12, gold: [6, 10], model: 'lurker', abilities: ['grasp'] },
  witch: { name: 'Ведьма Мара', hp: 62, armor: 1, acc: 76, spd: 62, xp: 30, gold: [30, 40], model: 'witch', abilities: ['curse', 'miasma'] },
  snowwolf: { name: 'Снежный волк', hp: 26, armor: 1, acc: 72, spd: 78, xp: 12, gold: [4, 8], model: 'wolf', tint: 0xe6eef5, abilities: ['frostbite'] },
  golem: { name: 'Ледяной голем', hp: 56, armor: 4, acc: 66, spd: 30, xp: 22, gold: [10, 16], model: 'golem', abilities: ['slam'] },
  imp: { name: 'Угольный бес', hp: 24, armor: 1, acc: 74, spd: 80, xp: 12, gold: [5, 9], model: 'imp', abilities: ['firespit'] },
  ashguard: { name: 'Пепельный страж', hp: 48, armor: 4, acc: 70, spd: 45, xp: 20, gold: [10, 16], model: 'ashguard', abilities: ['ashblade'] },
  king: { name: 'Пепельный Король', hp: 185, armor: 3, acc: 78, spd: 58, xp: 0, gold: [0, 0], model: 'king', boss: true, abilities: ['beaconblade', 'firewave'] },
};

const SEALS = {
  roots: { name: 'Печать Корней', color: '#8cc06c', effect: 'Корона не затягивает раны Короля' },
  waters: { name: 'Печать Вод', color: '#72a9e3', effect: 'Огненный вал слабее и не поджигает' },
  winds: { name: 'Печать Ветров', color: '#d7e6ee', effect: 'Король не может призвать бесов' },
};

const POI_INFO = {
  town: { name: p => p.townId === 'outpost' ? 'Застава Трёх Сосен' : 'Хлебный Двор', hint: 'Отдых, припасы, кузница', cat: 'service' },
  camp: { name: 'Кострище', hint: 'Привал: лечение и фокус', cat: 'service' },
  shrine: { name: 'Камень Смотрителей', hint: 'Одно благословение', cat: 'service' },
  chest: { name: 'Сундук', hint: 'Добыча под замком', cat: 'event' },
  hermit: { name: 'Роща Хранителя', hint: 'Здесь хранят Печать Корней', cat: 'quest' },
  witch: { name: 'Хижина на сваях', hint: 'Здесь прячут Печать Вод', cat: 'quest' },
  tower: { name: 'Дозорная башня', hint: 'Здесь вмёрзла Печать Ветров', cat: 'quest' },
  gate: { name: 'Врата Пепла', hint: 'Откроются двум печатям', cat: 'quest' },
  boss: { name: 'Погасший маяк', hint: 'Пепельный Король', cat: 'boss' },
  courier: { name: 'Раненый гонец', hint: 'Кому-то нужна помощь', cat: 'event' },
  mill: { name: 'Заброшенная мельница', hint: 'Из-под двери тянет дымом', cat: 'event' },
  wisps: { name: 'Блуждающие огни', hint: 'Огни манят с тропы', cat: 'event' },
  enemy: { name: p => groupName(p.group), hint: 'Враги на пути', cat: 'enemy' },
};
function groupName(g) {
  const c = {};
  g.forEach(id => c[ENEMIES[id].name] = (c[ENEMIES[id].name] || 0) + 1);
  return Object.entries(c).map(([n, k]) => k > 1 ? `${n} ×${k}` : n).join(', ');
}

function shopChoices() {
  return [
    { label: 'Отдохнуть: полное лечение и фокус', cost: { gold: 8 }, if: () => partyHurt(), fx: () => { healAll(1); restoreFocus(); say('Отряд отдохнул.'); }, stay: true },
    { label: 'Купить целебную траву', cost: { gold: 10 }, fx: () => { G.party.herbs++; }, stay: true },
    { label: 'Купить тоник фокуса', cost: { gold: 12 }, fx: () => { G.party.tonics++; }, stay: true },
    { label: () => `Заточить оружие: урон +2 (ступень ${G.party.wpn + 1})`, cost: () => ({ gold: 30 + G.party.wpn * 25 }), if: () => G.party.wpn < 2, fx: () => { G.party.wpn++; say('Оружие заточено.'); }, stay: true },
    { label: () => `Укрепить доспехи: броня +1 (ступень ${G.party.arm + 1})`, cost: () => ({ gold: 35 + G.party.arm * 25 }), if: () => G.party.arm < 2, fx: () => { G.party.arm++; say('Доспехи укреплены.'); }, stay: true },
  ];
}

const DIALOGS = {
  outpost: {
    speaker: 'Капитан Рада', role: 'Застава Трёх Сосен', tint: '#e08a4a', start: 'a', nodes: {
      a: {
        fx: ctx => { ctx.first = !G.flags.metRada; G.flags.metRada = true; },
        text: ctx => ctx.first
          ? 'Трое. Всё, что осталось от гарнизона. Маяк на востоке молчит девятую ночь, и с каждым рассветом Гниль подбирается ближе. Врата Пепла открываются только печатям старых Смотрителей: Корней, Вод и Ветров. Двух хватит, чтобы войти. Третья отнимет у Короля ещё одну силу. Если успеете.'
          : 'Застава держится. Что вам нужно?',
        choices: () => [{ label: 'Где искать печати?', to: 'b' }, ...shopChoices(), { label: 'В путь', end: true }],
      },
      b: {
        text: 'Печать Корней хранит отшельник в глубине Пущи, к северу отсюда. Печать Вод утащила на Топь ведьма. Печать Ветров осталась в дозорной башне на Седом Кряже. И не тяните: каждый рассвет добавляет Гнили, а Гниль делает тварей злее.',
        choices: [{ label: 'Понятно', to: 'a' }],
      },
    },
  },
  village: {
    speaker: 'Староста Гнат', role: 'Хлебный Двор', tint: '#e6ad42', start: 'a', nodes: {
      a: {
        fx: ctx => { ctx.first = !G.flags.metGnat; G.flags.metGnat = true; },
        text: ctx => ctx.first
          ? 'Заставские! Значит, маяк и правда погас. У нас пугала по ночам сходят с шестов, а на мельнице засели лихие люди. Берите что нужно. Золото нам скоро будет ни к чему.'
          : 'Чем богаты, тем и рады.',
        choices: () => [{ label: 'Что слышно о печатях?', to: 'b' }, ...shopChoices(), { label: 'Уйти', end: true }],
      },
      b: {
        text: 'Старухи говорят, огоньки на Топи знают, чего боится ведьма. А на Кряже стоит призрак: кто говорил с ним по-доброму, узнавал настоящее имя Короля. Имя сильнее меча, так у нас считают.',
        choices: [{ label: 'Запомним', to: 'a' }],
      },
    },
  },
  camp: {
    speaker: 'Кострище', role: 'Безопасное место', tint: '#e6ad42', start: 'a', nodes: {
      a: {
        text: 'Угли ещё тёплые, рядом сложены сухие дрова. Здесь можно переждать, не опасаясь засады.',
        choices: [
          { label: 'Разбить лагерь: лечение на 60 %, фокус восстановлен, ход заканчивается', fx: () => { healAll(.6); restoreFocus(); G.endTurnAfter = true; say('Отряд отдохнул у костра.'); }, end: true },
          { label: 'Идти дальше', end: true },
        ],
      },
    },
  },
  shrine: {
    speaker: 'Камень Смотрителей', role: 'Одно благословение', tint: '#72d3e3', start: 'a', nodes: {
      a: {
        text: 'На обветренном камне ещё теплится знак маяка. Он откликнется один раз.',
        choices: [
          { label: 'Очистить землю: Гниль −2', if: () => G.rot > 0, fx: ctx => { addRot(-2); ctx.poi.done = true; say('Знак вспыхивает. Гниль отступает.'); }, end: true },
          { label: 'Просить ясности: запас фокуса +1 каждому', fx: ctx => { G.party.heroes.forEach(h => { h.maxFocus++; h.focus++; }); ctx.poi.done = true; say('Мысли становятся острее.'); }, end: true },
          { label: 'Просить стойкости: здоровье +6 каждому', fx: ctx => { G.party.heroes.forEach(h => { h.maxHp += 6; h.hp += 6; }); ctx.poi.done = true; say('Тепло камня остаётся в костях.'); }, end: true },
          { label: 'Не трогать', end: true },
        ],
      },
    },
  },
  chest: {
    speaker: 'Сундук', role: 'Окован железом', tint: '#e6ad42', start: 'a', nodes: {
      a: {
        text: 'Сундук врос в землю, замок цел. Кто-то очень не хотел, чтобы его открыли без ключа.',
        choices: [
          { label: 'Сбить замок', check: { stat: 'str', slots: 3, need: 2 }, ok: 'open', fail: 'trap' },
          { label: 'Вскрыть аккуратно', check: { stat: 'per', slots: 3, need: 2 }, ok: 'open', fail: 'trap' },
          { label: 'Оставить', end: true },
        ],
      },
      open: { fx: ctx => { ctx.loot = chestLoot(ctx.poi); ctx.poi.done = true; }, text: ctx => 'Крышка поддаётся. ' + ctx.loot },
      trap: { fx: ctx => { ctx.hurt = hurtRandom(5); }, text: ctx => `Замок цел, а из щели бьёт игла. ${ctx.hurt}. Сундук можно попробовать открыть снова.` },
    },
  },
  hermit: {
    speaker: 'Хранитель Пущи', role: 'Роща Хранителя', tint: '#8cc06c', start: 'a', nodes: {
      a: {
        text: 'Тише. Корни слышат шаги. Вы пришли за печатью, как и тот, кто когда-то ушёл с её сестрой на восток и вернулся пеплом на ветру. Пуща отдаёт печать тем, кто понимает её, кормит её или может её защитить. Выбирайте.',
        choices: [
          { label: 'Ответить на загадку корней', if: () => !G.flags.riddleFailed, check: { stat: 'int', slots: 4, need: 4 }, ok: 'riddle', fail: 'riddleFail' },
          { label: 'Оставить дар Пуще', cost: { gold: 25 }, to: 'gift' },
          { label: 'Выйти против стражей рощи', to: { fight: { enemies: ['wolf', 'alpha', 'wolf'] }, win: 'trial' } },
          { label: 'Кто ушёл на восток?', to: 'lore' },
          { label: 'Уйти', end: true },
        ],
      },
      lore: { text: 'Смотритель маяка. Он решил удержать огонь Короны голыми руками. Имя его помнит брат. Тот до сих пор стоит на посту в башне на Кряже, хотя давно не отбрасывает тени.', choices: [{ label: 'Вернуться к делу', to: 'a' }] },
      riddle: { fx: ctx => { giveSeal('roots'); ctx.poi.done = true; }, text: '«Чем глубже во тьму, тем выше к свету». Верно, это корень. Возьмите печать. Пока она с вами, Корона не сможет затягивать раны своего хозяина.' },
      riddleFail: { fx: ctx => { G.flags.riddleFailed = true; ctx.hurt = hurtAll(4); }, text: 'Нет. Пуща не любит пустых слов. Корни хлещут по ногам: каждый теряет 4 здоровья.', choices: [{ label: 'Попробовать иначе', to: 'a' }] },
      gift: { fx: ctx => { giveSeal('roots'); ctx.poi.done = true; }, text: 'Монеты уходят в мох, как в воду. Пуща принимает дар. Печать ваша: пока она с вами, Корона не сможет затягивать раны своего хозяина.' },
      trial: { fx: ctx => { giveSeal('roots'); ctx.poi.done = true; }, text: 'Стая отступает в тень. Хранитель кивает: защитить вы сумеете. Печать ваша. Пока она с вами, Корона не сможет затягивать раны своего хозяина.' },
    },
  },
  witch: {
    speaker: 'Ведьма Мара', role: 'Хижина на сваях', tint: '#b06fe3', start: 'a', nodes: {
      a: {
        text: 'Гости! Живые, тёплые, с бьющимися сердцами. Печать Вод лежит у меня в котле, очень уж хорошо на ней настаивается туман. Отдам. Не даром.',
        choices: [
          { label: 'Показать ведьме её отражение в клинке', if: () => G.flags.witchSecret, to: 'mirror' },
          { label: 'Заплатить кровью: каждый теряет треть здоровья', to: 'blood' },
          { label: 'Заплатить золотом', cost: { gold: 40 }, to: 'paid' },
          { label: 'Перехитрить ведьму', check: { stat: 'per', slots: 4, need: 4 }, ok: 'trick', fail: { fight: { enemies: ['toad', 'witch', 'toad'], ambush: 'enemy' }, win: 'beaten' } },
          { label: 'Забрать печать силой', to: { fight: { enemies: ['toad', 'witch', 'toad'] }, win: 'beaten' } },
          { label: 'Уйти', end: true },
        ],
      },
      mirror: { fx: ctx => { giveSeal('waters'); ctx.poi.done = true; }, text: 'Мара видит себя в полированной стали и с визгом закрывает лицо. Огни не солгали. Она швыряет печать вам под ноги и захлопывает дверь. С Печатью Вод огненный вал Короля захлебнётся.' },
      blood: { fx: ctx => { G.party.heroes.forEach(h => { h.hp = Math.max(1, h.hp - Math.ceil(h.maxHp / 3)); }); giveSeal('waters'); ctx.poi.done = true; }, text: 'Три пореза, три капли в котёл. Ведьма облизывает ложку и вылавливает печать. С ней огненный вал Короля захлебнётся, не успев разгореться.' },
      paid: { fx: ctx => { giveSeal('waters'); ctx.poi.done = true; }, text: 'Мара пробует монету на зуб и остаётся довольна. Печать Вод ваша: с ней огненный вал Короля захлебнётся, не успев разгореться.' },
      trick: { fx: ctx => { giveSeal('waters'); G.party.tonics++; ctx.poi.done = true; }, text: 'Пока ведьма торгуется с Брандом, Ива меняет печать в котле на плоский камень. Заодно с полки исчезает тоник. Печать Вод ваша: огненный вал Короля захлебнётся.' },
      beaten: { fx: ctx => { giveSeal('waters'); ctx.poi.done = true; }, text: 'Котёл опрокинут, туман расползается по Топи. Печать Вод лежит в иле, ещё тёплая. С ней огненный вал Короля захлебнётся, не успев разгореться.' },
    },
  },
  tower: {
    speaker: 'Призрак Орвин', role: 'Дозорная башня', tint: '#9fd8ff', start: 'a', nodes: {
      a: {
        text: 'Стой, кто идёт… Нет, не отвечайте. Я спрашиваю это каждую ночь, и отвечает только ветер. Вы за печатью. Она вмёрзла в лёд под башней, и сторожит её тот, кого я сам когда-то вытесал из скалы.',
        choices: [
          { label: 'Достать печать, не разбудив голема', check: { stat: 'per', slots: 3, need: 3 }, ok: 'quiet', fail: { fight: { enemies: ['golem', 'snowwolf'], ambush: 'enemy' }, win: 'smashed' } },
          { label: 'Разбить голема', to: { fight: { enemies: ['golem', 'snowwolf'] }, win: 'smashed' } },
          { label: 'Кого ты ждёшь на этом посту?', if: () => !G.flags.knowsName, to: 'name' },
          { label: 'Уйти', end: true },
        ],
      },
      name: { fx: () => { G.flags.knowsName = true; say('Вы узнали имя Короля: Альдрик.'); }, text: 'Брата. Альдрика. Он был последним Смотрителем маяка. Когда огонь начал гаснуть, он надел Пепельную Корону, чтобы удержать пламя в себе. Корона удержала его. Если увидите его, скажите, что Орвин не оставил пост.', choices: [{ label: 'Мы передадим', to: 'a' }] },
      quiet: { fx: ctx => { giveSeal('winds'); ctx.poi.done = true; }, text: 'Лёд отдаёт печать без единого треска. Голем спит дальше. Пока Печать Ветров с вами, пепел не поднимется по зову Короля: бесы не придут.' },
      smashed: { fx: ctx => { giveSeal('winds'); ctx.poi.done = true; }, text: 'Голем рассыпается на глыбы, и одна из них раскалывается точно по печати. Пока Печать Ветров с вами, пепел не поднимется по зову Короля: бесы не придут.' },
    },
  },
  courier: {
    speaker: 'Раненый гонец', role: 'У обочины', tint: '#e6ad42', start: 'a', nodes: {
      a: {
        text: 'Гонец с перебитой ногой сидит у дороги и прижимает к груди сумку заставы. «Разбойники забрали коня. Донесение уже никому не нужно, но карта… карта вам пригодится».',
        choices: [
          { label: 'Перевязать его: потратить целебную траву', if: () => G.party.herbs > 0, fx: () => { G.party.herbs--; }, to: 'helped' },
          { label: 'Вправить ногу самим', check: { stat: 'int', slots: 2, need: 2 }, ok: 'helped', fail: 'fainted' },
          { label: 'Забрать сумку и уйти', to: 'robbed' },
          { label: 'Пройти мимо', end: true },
        ],
      },
      helped: { fx: ctx => { revealQuestSites(); G.party.tonics++; ctx.poi.done = true; }, text: 'Гонец разворачивает карту и отмечает углём три места: рощу, хижину на сваях и башню. «И вот ещё, из запасов заставы». Вы получаете тоник. Места печатей открыты на карте.' },
      fainted: { fx: ctx => { revealQuestSites(); ctx.poi.done = true; }, text: 'Он вскрикивает и теряет сознание. Вы оставляете ему воды и берёте карту: места печатей открыты.' },
      robbed: { fx: ctx => { addGold(15); addRot(1); ctx.poi.done = true; }, text: 'В сумке жалованье гарнизона: 15 золота. Гонец смотрит вам вслед и молчит. Гниль любит такие поступки: её стало на одну метку больше.' },
    },
  },
  mill: {
    speaker: 'Заброшенная мельница', role: 'Золотые Луга', tint: '#e5583c', start: 'a', nodes: {
      a: {
        text: 'Крылья не крутятся, хотя ветер есть. Из-под двери тянет дымом и жареным мясом: кто-то устроился внутри как дома.',
        choices: [
          { label: 'Выбить дверь', to: { fight: { enemies: ['bandit', 'chief', 'bandit'] }, win: 'won' } },
          { label: 'Сначала заглянуть в окно', check: { stat: 'per', slots: 3, need: 2 }, ok: { fight: { enemies: ['bandit', 'chief', 'bandit'], ambush: 'party' }, win: 'won' }, fail: { fight: { enemies: ['bandit', 'chief', 'bandit'], ambush: 'enemy' }, win: 'won' } },
          { label: 'Уйти', end: true },
        ],
      },
      won: { fx: ctx => { addGold(30); G.party.wpn = Math.min(3, G.party.wpn + 1); ctx.poi.done = true; }, text: 'В сундуке главаря 30 золота и точильный камень с клеймом заставы. Оружие отряда стало острее: урон +2.' },
    },
  },
  wisps: {
    speaker: 'Блуждающие огни', role: 'Гнилая Топь', tint: '#9ff0d0', start: 'a', nodes: {
      a: {
        text: 'Три огонька качаются над трясиной и отплывают ровно на шаг каждый раз, когда вы делаете шаг к ним.',
        choices: [
          { label: 'Идти за огнями', check: { stat: 'per', slots: 3, need: 2 }, ok: 'cart', fail: { fight: { enemies: ['lurker', 'toad'], ambush: 'enemy' }, win: 'mud' } },
          { label: 'Заговорить с огнями', if: () => !G.flags.witchSecret, check: { stat: 'int', slots: 3, need: 2 }, ok: 'secret', fail: 'silent' },
          { label: 'Не сходить с тропы', end: true },
        ],
      },
      cart: { fx: ctx => { addGold(30); G.party.herbs++; ctx.poi.done = true; }, text: 'Огни приводят к затонувшей повозке. В ящике под сиденьем 30 золота и связка целебной травы.' },
      mud: { fx: ctx => { ctx.poi.done = true; }, text: 'Топляки возвращаются в ил. Огни гаснут один за другим, будто им стало неловко.' },
      secret: { fx: () => { G.flags.witchSecret = true; say('Вы узнали слабость ведьмы.'); }, text: 'Огни складываются в лицо. «Мара боится собственного отражения, — шепчут они. — Покажите ей сталь, а не золото».', choices: [{ label: 'Спасибо', to: 'a' }] },
      silent: { text: 'Огни молчат и только качаются, как поплавки.', choices: [{ label: 'Ладно', to: 'a' }] },
    },
  },
  gate: {
    speaker: 'Врата Пепла', role: 'Чёрный камень, три гнезда', tint: '#e5583c', start: 'a', nodes: {
      a: {
        text: () => sealCount() < 2
          ? `В чёрном камне три гнезда. У вас печатей: ${sealCount()} из 3. Врата не дрогнут, пока в них не лягут хотя бы две.`
          : sealCount() === 2
            ? 'Две печати встают в гнёзда. Камень расходится с гулом, в лицо бьёт жар. Третье гнездо пусто: Король сохранит одну из своих сил.'
            : 'Три печати встают в гнёзда. Камень расходится с гулом, и жар за ним кажется слабее, чем должен быть.',
        choices: [
          { label: 'Войти в Пустошь', if: () => sealCount() >= 2, fx: ctx => { ctx.poi.done = true; ctx.enter = true; say('Врата Пепла открыты.'); }, end: true },
          { label: 'Отойти', end: true },
        ],
      },
    },
  },
  king: {
    speaker: 'Пепельный Король', role: 'Погасший маяк', tint: '#ff7a2a', start: 'a', nodes: {
      a: {
        text: 'Ещё трое со свечой против пожара. Я держал этот огонь, когда ваши деды были детьми. Я и есть маяк. Уходите или станете топливом.',
        choices: [
          { label: 'Альдрик. Орвин всё ещё на посту. Он ждёт тебя', if: () => G.flags.knowsName, to: 'named' },
          { label: 'Мы пришли погасить Корону', to: { fight: { enemies: ['king'], boss: true }, win: 'fallen' } },
          { label: 'Отдай огонь добровольно', check: { stat: 'int', slots: 3, need: 3 }, ok: 'doubt', fail: { fight: { enemies: ['king'], boss: true, ambush: 'enemy' }, win: 'fallen' } },
          { label: 'Отступить', end: true },
        ],
      },
      named: {
        fx: () => { G.flags.kingShaken = true; },
        text: '…Орвин? Пост… Я велел ему уходить. Пламя в глазницах дрожит. Корона стискивает его виски, но рука с клинком опускается.',
        choices: [{ label: 'Сейчас!', to: { fight: { enemies: ['king'], boss: true }, win: 'fallen' } }],
      },
      doubt: {
        fx: () => { G.flags.kingDoubt = true; },
        text: 'Он долго молчит. Корона жжёт его за это молчание: по доспеху бегут трещины. «Нет. Она не отпустит». Клинок поднимается, но медленнее, чем мог бы.',
        choices: [{ label: 'К бою', to: { fight: { enemies: ['king'], boss: true }, win: 'fallen' } }],
      },
      fallen: {
        text: 'Корона катится по камням, ещё горячая. Над долиной впервые за девять ночей тихо. Что делать с огнём?',
        choices: [
          { label: 'Разбить Корону молотом', fx: () => { G.ending = 'break'; }, end: true },
          { label: 'Вернуть огонь на маяк', fx: () => { G.ending = 'light'; }, end: true },
          { label: 'Отнести Корону Орвину', if: () => G.flags.knowsName, fx: () => { G.ending = 'orvin'; }, end: true },
        ],
      },
    },
  },
};

const ENDINGS = {
  break: { title: 'Темнота без сторожа', text: 'Бранд бьёт один раз. Огонь гаснет навсегда, и Гнили больше нечем питаться. Долина запомнит темноту и научится жить без маяка.' },
  light: { title: 'Смена караула', text: 'Пламя встаёт над башней чистое, без пепла. Кому-то придётся его беречь. Трое переглядываются: караул принят.' },
  orvin: { title: 'Пост сдал', text: 'Призрак принимает Корону обеими руками. «Пост сдал», говорит он кому-то за вашим плечом, и ветер на Кряже стихает впервые за много зим.' },
};

function enemyDialog(poi) {
  const g = poi.group, power = g.reduce((s, id) => s + ENEMIES[id].xp, 0), ref = 8 + G.party.level * 7;
  const threat = power < ref * .8 ? 'невысокая' : power < ref * 1.5 ? 'серьёзная' : 'смертельная';
  const f = extra => ({ fight: Object.assign({ enemies: g, canFlee: true }, extra), win: 'won' });
  return {
    speaker: groupName(g), role: BIOMES[poi.hex.biome].name, tint: '#e5583c', start: 'a', nodes: {
      a: {
        text: `Враги пока не заметили отряд. Угроза ${threat}.` + (G.rot > 0 ? ` Гниль усиливает их на ${G.rot * 10} %.` : ''),
        choices: [
          { label: 'В бой', to: f({}) },
          { label: 'Устроить засаду: при успехе враги пропустят первый раунд', check: { stat: 'per', slots: 3, need: 2 }, ok: f({ ambush: 'party' }), fail: f({ ambush: 'enemy' }) },
          { label: 'Прокрасться мимо: без боя и без добычи', check: { stat: 'spd', slots: 4, need: 3 }, ok: 'sneak', fail: f({ ambush: 'enemy' }) },
          { label: 'Отступить', end: true },
        ],
      },
      won: { fx: ctx => { ctx.poi.done = true; ctx.enter = true; }, auto: true },
      sneak: { fx: ctx => { ctx.poi.done = true; ctx.enter = true; }, text: 'Вы обходите их по широкой дуге. Когда они оборачиваются, вас уже нет.' },
    },
  };
}
