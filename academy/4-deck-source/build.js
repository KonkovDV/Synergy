// «Синергия» — презентация для заявки в «Академию инноваторов», 11-й поток.
// Структура — по памятке Академии (11 слайдов), оформление — как у презентации «Доброе лицо».
// Экраны — из репозитория «Синергии» (docs/screenshots), рамки телефонов рисует make_phones.js.
const pptxgen = require('pptxgenjs');
const React = require('react');
const RDS = require('react-dom/server');
const sharp = require('sharp');
const QRCode = require('qrcode');
const lu = require('react-icons/lu');
const fs = require('fs');
const path = require('path');
// applyTheme writes the deck's theme colours into the finished file (theme.js)
const { applyTheme } = require('./theme');

const OUT = process.argv[2] || 'sinergiya-academy.pptx';
const ART = (n) => path.join(__dirname, 'art', n + '.png');
const IMG = (n) => path.join(__dirname, 'img', n);
const PHONE = (n) => IMG('phone-' + n + '.png');
const PHONE_RATIO = 1736 / 828; // height / width of the framed phone

// ---------- facts from the product repository (docs/evidence.json), with the last known values as a fallback ----------
const EVIDENCE_PATH = process.env.SYNERGY_EVIDENCE || '/home/user/synergy/docs/evidence.json';
let EV = { tests: 613, apkKb: 5109, viewports: 8 };
try {
  const e = JSON.parse(fs.readFileSync(EVIDENCE_PATH, 'utf8'));
  EV = { tests: e.tests.total, apkKb: e.apk.kb, viewports: e.layout.viewports };
} catch (err) { console.warn('evidence.json not read, using fallback numbers:', err.message); }
const plural = (n, one, few, many) => {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? one : (a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many);
};
const TESTS = `${EV.tests} ${plural(EV.tests, 'автотест', 'автотеста', 'автотестов')}`;
const APK_MB = `${Math.max(1, Math.round(EV.apkKb / 1024))} МБ`;
console.log('evidence', JSON.stringify(EV));

// ---------- the manufacturer's payback (same numbers as the application, block 4) ----------
// the trainer is for bionic (myoelectric) prostheses: Motorica sold 2,7 thousand upper-limb prostheses in 2025
// (IR key figures), 71 % of them bionic (annual report 2025, PDF p. 59) — about 1 900 a year
const LICENSE_RUB = 5000;               // per prosthesis issued with the trainer
const MOTORICA_BIONIC = 1900;           // bionic hand prostheses a year, Motorica 2025
const LICENSE_MLN = MOTORICA_BIONIC * LICENSE_RUB / 1e6; // 9,5
const REV_PER_USER = 1.5;               // mln ₽ revenue per retained user per replacement cycle (our estimate)
const EBITDA_PER_USER = 0.39;           // mln ₽ EBITDA per retained user per cycle (our estimate)
const BE_REV = Math.ceil(LICENSE_MLN / REV_PER_USER);       // 7
const BE_EBITDA = Math.ceil(LICENSE_MLN / EBITDA_PER_USER); // 25
console.log('payback', JSON.stringify({ LICENSE_MLN, BE_REV, BE_EBITDA }));

// ---------- other payers and the revenue plan (2-academy-application/business-model.md) ----------
// prices of centres and funds are hypotheses until the price interviews and the pilot
const CENTRE_K = 120;                    // тыс. ₽ a year per centre: specialist dashboard
const SECOND_MAKER = 200;                // bionic prostheses a year of a second manufacturer in 2029 — plan
const PLAN = {                           // mln ₽ a year, plan, not a fact
  2028: { licences: MOTORICA_BIONIC / 2 * LICENSE_RUB / 1e6, centres: 5 * CENTRE_K / 1e3, funds: 20 * LICENSE_RUB / 1e6 },
  2029: { licences: (MOTORICA_BIONIC + SECOND_MAKER) * LICENSE_RUB / 1e6, centres: 15 * CENTRE_K / 1e3, funds: 50 * LICENSE_RUB / 1e6 },
};
const planTotal = (y) => Object.values(PLAN[y]).reduce((a, b) => a + b, 0);
// one decimal under 100 mln, whole millions above; thousands are summed as integers, so no float noise
const mln = (v) => { const k = Math.round(v * 1000); return (k >= 100000 ? String(Math.round(k / 1000)) : String(Math.round(k / 100) / 10)).replace('.', ','); };
const LIC = mln(LICENSE_MLN);            // '9,5'
console.log('plan', JSON.stringify({ 2028: mln(planTotal(2028)), 2029: mln(planTotal(2029)), share2029: Math.round(PLAN[2029].licences / planTotal(2029) * 100) }));

// ---------- market (slide 5): TAM and SAM by segment, at our prices ----------
const BIONIC_RU = 2400;                  // bionic hand prostheses in Russia, 2024: 19 % of 12,5 thousand (TeDo study, p. 44–45)
const PROSTH_FIRMS = 350;                // prosthetic-orthopaedic firms (Social Fund data, pnp.ru, 04.03.2026)
const MOTORICA_CENTRES = 170;            // Motorica partner prosthetic centres (annual report 2025, PDF p. 14)
const TAM = { lic: BIONIC_RU * LICENSE_RUB / 1e6, centres: PROSTH_FIRMS * CENTRE_K / 1e3 };   // 12 + 42
const SAM = { lic: LICENSE_MLN, centres: MOTORICA_CENTRES * CENTRE_K / 1e3 };                 // 9,5 + 20,4
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
console.log('market', JSON.stringify({ TAM: sum(TAM), SAM: sum(SAM), SOM: planTotal(2028) }));

// ---------- theme ----------
const THEME = {
  name: 'Синергия', headFontFace: 'Manrope', bodyFontFace: 'Manrope',
  colors: {
    dk1: 'F3F1EC', lt1: '0D0B09', dk2: 'B4AC9F', lt2: '17140F',
    accent1: '6FCFDC', accent2: 'F2A541', accent3: 'A6E4EC', accent4: '8F887C',
    accent5: '2E2925', accent6: 'DC8624', hlink: 'A6E4EC', folHlink: 'B4AC9F',
  },
};
const HEX = THEME.colors;
const SERIF = 'Playfair Display';
// chart series: contrast and colour-blind separation checked against the dark surface
const SERIES = { revenue: '2FAFC2', ebitda: 'DC8624', license: '8F887C' };

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = 'Синергия — заявка в Академию инноваторов, 11-й поток';
pres.subject = 'Игра-тренажёр управления бионическим протезом кисти';
pres.author = 'Команда SYNERGY';
pres.company = 'Синергия';
const C = pres.SchemeColor;
const INK = C.text1, INK2 = C.text2, BG = C.background1, CARD = C.background2;
const CYAN = C.accent1, AMBER = C.accent2, CYAN_L = C.accent3, MUTE = C.accent4, LINE = C.accent5, AMBER_D = C.accent6;
const SH = pres.shapes;

// ---------- Russian typesetting for every text box and table cell ----------
// short prepositions and conjunctions stay with the next word, a dash never starts a line,
// signs and thousands stay with their number
const SHORT = 'в|во|с|со|к|ко|у|о|об|и|а|но|на|по|за|от|до|из|не|ни|без|для|при|про|под|над|или';
const RE_SHORT = new RegExp('(?<=^|[\\s«(„"—])(' + SHORT + ') ', 'giu');
function typo(s, serif = false) {
  if (typeof s !== 'string') return s;
  if (!serif) s = s.replace(/ЭМГ-/g, 'ЭМГ‑');
  return s
    .replace(RE_SHORT, '$1 ')
    .replace(/ (—)/g, ' $1')
    .replace(/([≈≥≤№×]) /g, '$1 ')
    .replace(/(\d) (\d{3})(?!\d)/g, '$1 $2')
    .replace(/(\d) (?=[а-яё%₽])/giu, '$1 ')
    .replace(/(?<=^|\s)(им\.|[А-ЯЁ]\.) (?=[А-ЯЁ])/gu, '$1 ');
}
const typoRuns = (t) => Array.isArray(t)
  ? t.map((r) => (r && typeof r === 'object' && 'text' in r) ? Object.assign({}, r, { text: typo(r.text, !!(r.options && r.options.fontFace === SERIF)) }) : typo(r))
  : typo(t);
const _addSlide = pres.addSlide.bind(pres);
pres.addSlide = (o) => {
  const sl = _addSlide(o);
  const at = sl.addText.bind(sl), tb = sl.addTable.bind(sl);
  sl.addText = (t, opts) => at(typoRuns(t), opts);
  sl.addTable = (rows, opts) => tb(rows.map((row) => row.map((c) => (c && typeof c === 'object') ? Object.assign({}, c, { text: typoRuns(c.text) }) : typo(c))), opts);
  return sl;
};

// ---------- geometry ----------
const L = 0.6, R = 12.733, CW = R - L; // content box
const FOOT_Y = 6.98;

// ---------- helpers ----------
const iconCache = {};
async function icon(name, hex, px = 256) {
  const key = name + hex;
  if (iconCache[key]) return iconCache[key];
  if (!lu[name]) throw new Error('no icon ' + name);
  let svg = RDS.renderToStaticMarkup(React.createElement(lu[name], { size: px }));
  svg = svg.replace(/currentColor/g, '#' + hex);
  if (!svg.includes('xmlns=')) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  const buf = await sharp(Buffer.from(svg), { density: 384 }).resize(px, px).png().toBuffer();
  return (iconCache[key] = 'image/png;base64,' + buf.toString('base64'));
}
function T(slide, text, o) {
  slide.addText(text, Object.assign({ isTextBox: true, margin: 0, fontSize: 14, color: INK, valign: 'top' }, o));
}
function box(slide, x, y, w, h, o = {}) {
  slide.addShape(SH.ROUNDED_RECTANGLE, Object.assign({
    x, y, w, h, rectRadius: 0.12,
    fill: { color: CARD }, line: { color: LINE, width: 0.75 },
  }, o));
}
function hline(slide, x, y, w, color = LINE, width = 0.75, o = {}) {
  slide.addShape(SH.LINE, Object.assign({ x, y, w, h: 0, line: { color, width } }, o));
}
function vline(slide, x, y, h, color = LINE, width = 0.75) {
  slide.addShape(SH.LINE, { x, y, w: 0, h, line: { color, width } });
}
// alt text for icons and line-art, so screen readers announce something meaningful
const ICON_ALT = {
  LuActivity: 'Значок: сигнал', LuBadgeCheck: 'Значок: проверено', LuBrainCircuit: 'Значок: модель навыка',
  LuCalendarCheck: 'Значок: план дня', LuChevronRight: 'Стрелка: следующий шаг', LuClipboardCheck: 'Значок: отчёт', LuCoins: 'Значок: монеты',
  LuCpu: 'Значок: телефон считает сам', LuFlaskConical: 'Значок: исследование', LuFactory: 'Значок: производитель', LuGamepad2: 'Значок: игра', LuGlobe: 'Значок: глобус',
  LuGraduationCap: 'Значок: наставник', LuHand: 'Значок: кисть', LuHandshake: 'Значок: партнёрство', LuHeartPulse: 'Значок: самочувствие',
  LuLink: 'Значок: встраивание', LuMegaphone: 'Значок: продвижение', LuPlug: 'Значок: подключение', LuReceipt: 'Значок: чек',
  LuScale: 'Значок: весы', LuShieldCheck: 'Значок: защита', LuSmartphone: 'Значок: телефон', LuStethoscope: 'Значок: специалист',
  LuUserRoundPlus: 'Значок: ищем человека', LuUsers: 'Значок: люди', LuWallet: 'Значок: кошелёк', LuWaves: 'Значок: сигнал мышц',
  LuWifiOff: 'Значок: без интернета',
};
const ART_ALT = {
  hourglass: 'Линейная иллюстрация: песочные часы', key: 'Линейная иллюстрация: ключ', cells: 'Линейная иллюстрация: соты',
  ripple: 'Линейная иллюстрация: капля и круги на воде', scales: 'Линейная иллюстрация: весы', orbit: 'Линейная иллюстрация: атом',
  dawn: 'Линейная иллюстрация: восходящие звёзды', sprout: 'Линейная иллюстрация: росток с корнями',
  tools: 'Линейная иллюстрация: циркуль и штангенциркуль', bridge: 'Линейная иллюстрация: мост',
};
async function ico(slide, name, hex, x, y, s, o = {}) {
  slide.addImage(Object.assign({ data: await icon(name, hex), x, y, w: s, h: s, altText: ICON_ALT[name] || 'Значок' }, o));
}
// icon inside a tinted circle
async function icoCircle(slide, name, colorScheme, hex, x, y, d) {
  slide.addShape(SH.OVAL, { x, y, w: d, h: d, fill: { color: colorScheme, transparency: 84 }, line: { color: colorScheme, width: 0.75, transparency: 55 } });
  const s = d * 0.52;
  await ico(slide, name, hex, x + (d - s) / 2, y + (d - s) / 2, s);
}
function art(slide, name, w, h, o = {}) {
  // art sits top-right, inside the margins
  slide.addImage(Object.assign({ path: ART(name), x: R - w, y: 0.32, w, h, altText: ART_ALT[name] || 'Иллюстрация' }, o));
}
// a phone with a real screen of the game; h is the phone's height in inches
function phone(slide, name, x, y, h, alt, o = {}) {
  slide.addImage(Object.assign({ path: PHONE(name), x, y, w: h / PHONE_RATIO, h, altText: alt }, o));
}
const acc = (t, o = {}) => ({ text: t, options: Object.assign({ fontFace: SERIF, italic: true, bold: false, color: CYAN_L, fontSize: 34 }, o) });
const pl = (t, o = {}) => ({ text: t, options: o });
function head(slide, kicker, titleRuns, src) {
  slide.addText([pl('— ', { color: AMBER }), pl(kicker)], { placeholder: 'kicker' });
  slide.addText(titleRuns, { placeholder: 'title' });
  if (src) slide.addText(src, { placeholder: 'src' });
}
const nb = (s) => s.replace(/(\d)–(\d)/g, '$1–⁠$2').replace(/ (₽|тыс\.|млн|млрд|%|мин|МБ|Гц|мс)/g, ' $1');

// ---------- layouts ----------
pres.defineSlideMaster({
  title: 'Титул',
  background: { path: IMG('bg-title.jpg') },
  objects: [
    { image: { x: R - 1.56, y: 0.45, w: 1.56, h: 0.42, path: IMG('academy-dark.png'), altText: 'Логотип Академии инноваторов' } },
    { placeholder: { options: { name: 'title', type: 'title', x: L, y: 2.02, w: 6.9, h: 2.1, fontSize: 40, bold: true, color: INK, margin: 0, valign: 'top', align: 'left', lineSpacingMultiple: 0.92 }, text: '' } },
  ],
});
pres.defineSlideMaster({
  title: 'Раздел',
  background: { path: IMG('bg.jpg') },
  objects: [
    { image: { x: L, y: 7.0, w: 0.89, h: 0.24, path: IMG('academy-dark.png'), altText: 'Логотип Академии инноваторов' } },
    { text: { text: 'СИНЕРГИЯ ·', options: { x: 10.2, y: FOOT_Y, w: 2.2, h: 0.28, fontSize: 10, bold: true, color: MUTE, align: 'right', valign: 'middle', charSpacing: 2, margin: 0 } } },
    { placeholder: { options: { name: 'kicker', type: 'body', x: L, y: 0.48, w: 10.0, h: 0.28, fontSize: 11, bold: true, color: MUTE, charSpacing: 2.5, margin: 0, valign: 'top', align: 'left' }, text: '' } },
    { placeholder: { options: { name: 'title', type: 'title', x: L, y: 0.8, w: 10.2, h: 1.1, fontSize: 32, bold: true, color: INK, margin: 0, valign: 'top', align: 'left', lineSpacingMultiple: 0.86 }, text: '' } },
    { placeholder: { options: { name: 'src', type: 'body', x: 1.72, y: FOOT_Y, w: 8.4, h: 0.28, fontSize: 10, color: MUTE, margin: 0, valign: 'middle', align: 'left' }, text: '' } },
  ],
  slideNumber: { x: 12.44, y: FOOT_Y, w: 0.35, h: 0.28, fontFace: 'Manrope', fontSize: 10, bold: true, color: HEX.accent4, align: 'left', valign: 'middle', margin: 0 },
});

async function build() {
  // =====================================================================
  // 1. ТИТУЛЬНЫЙ СЛАЙД
  // =====================================================================
  pres.addSection({ title: 'Титульный слайд' });
  let s = pres.addSlide({ masterName: 'Титул', sectionTitle: 'Титульный слайд' });
  s.addShape(SH.OVAL, { x: L, y: 0.57, w: 0.16, h: 0.16, fill: { color: AMBER }, line: { type: 'none' } });
  T(s, 'СИНЕРГИЯ', { x: L + 0.27, y: 0.5, w: 4.0, h: 0.3, fontSize: 14, bold: true, charSpacing: 4, valign: 'middle' });
  T(s, [pl('— ', { color: AMBER }), pl('ЗАЯВКА В АКАДЕМИЮ ИННОВАТОРОВ · 11-Й ПОТОК')], { x: L, y: 1.62, w: 6.9, h: 0.3, fontSize: 11, bold: true, color: MUTE, charSpacing: 2.5 });
  s.addText([acc('Игра-тренажёр', { fontSize: 48, breakLine: true }), pl('для бионического протеза кисти')], { placeholder: 'title' });
  T(s, nb('Человек 5–10 минут в день играет сигналами мышц своего протеза: учится сжимать и раскрывать кисть раздельно, держать силу и менять хват. Специалист видит прогресс в отчёте. Сделана под сигналы протезов «Моторики».'),
    { x: L, y: 4.3, w: 6.75, h: 1.25, fontSize: 16, color: INK2, lineSpacingMultiple: 1.12 });
  const stats = [['6 игр', '50 УРОВНЕЙ'], ['2 сигнала', 'ПРОТЕЗОВ «МОТОРИКИ»'], ['5–10 мин', 'В ДЕНЬ'], ['0 ₽', 'ДЛЯ ПОЛЬЗОВАТЕЛЯ']];
  stats.forEach(([v, lbl], i) => {
    const x = L + i * 1.72;
    hline(s, x, 5.8, 1.5);
    T(s, nb(v), { x, y: 5.92, w: 1.68, h: 0.45, fontSize: 22, bold: true, color: CYAN });
    T(s, lbl, { x, y: 6.39, w: 1.68, h: 0.42, fontSize: 9, bold: true, color: MUTE, charSpacing: 1 });
  });
  T(s, 'Москва · 2027 · konkov-dmitrij@yandex.ru', { x: L, y: FOOT_Y, w: 6, h: 0.28, fontSize: 10, color: MUTE, valign: 'middle' });
  // three real screens: the plan of the day, a game on the signal, the firebird that grows with training
  const ph = 4.55, cph = 5.15;
  s.addShape(SH.OVAL, { x: 8.55, y: 1.65, w: 4.0, h: 4.0, fill: { color: AMBER, transparency: 90 }, line: { type: 'none' }, objectName: 'Свечение' });
  phone(s, 'v5-02-home', 7.85, 1.95, ph, 'Экран игры: главная, план «Тренировка дня» на 10 минут', { rotate: -6 });
  phone(s, 'v5-16-nest', 10.75, 1.95, ph, 'Экран игры: Жар-птица Искра растёт от ежедневных тренировок', { rotate: 6 });
  phone(s, '11-grip-demo', 9.33, 1.3, cph, 'Экран игры «Мастерская»: протез берёт яйцо с нужной силой и кладёт в корзину');
  s.addNotes('«Синергия» — игра-тренажёр для людей с бионическим протезом кисти. Человек 5–10 минут в день играет сигналами мышц своего протеза: учится сжимать и раскрывать кисть раздельно, держать силу и менять хват. План дня собирается по самым слабым навыкам, а специалист видит прогресс в отчёте. Игра сделана под сигналы протезов «Моторики» и бесплатна для пользователя: платит производитель протезов. На экранах — настоящая игра: главная с тренировкой дня, «Мастерская», где протез берёт яйцо с нужной силой, и Жар-птица, которая растёт от тренировок.');

  // =====================================================================
  // 2. ПРОБЛЕМА
  // =====================================================================
  pres.addSection({ title: 'Проблема' });
  s = pres.addSlide({ masterName: 'Раздел', sectionTitle: 'Проблема' });
  head(s, 'ПРОБЛЕМА', [pl('Протез стоит 2–3 млн ₽,'), acc('а учиться управлять им негде', { softBreakBefore: true })],
    'Источники: Соцфонд; отчёт «Моторики» 2025; РБК, 10.09.2026; Biddiss & Chau, 2007; ответы «Моторики», 23.10 и 04.11.2026');
  art(s, 'hourglass', 0.72, 1.47);
  const cols = [
    { lab: 'Государство', icon: 'LuWallet', c: AMBER, h: HEX.accent2, big: '2–3 млн ₽', st: 'цена бионического протеза руки по данным Соцфонда',
      det: nb('97 % рынка протезов рук оплачивает государство. Протез меняют каждые 1–3 года.') },
    { lab: 'Человек с протезом', icon: 'LuHand', c: CYAN, h: HEX.accent1, big: '23 % и 35 %', st: 'взрослых и детей отказываются от электрических протезов рук',
      det: 'Если управлять трудно, протез откладывают и делают дело иначе.' },
    { lab: 'Специалист', icon: 'LuStethoscope', c: CYAN_L, h: HEX.accent3, big: '78', st: 'протезистов и медработников у «Моторики» на 3,6 тыс. протезов в год',
      det: 'При выдаче обучение короткое: кубики, кольца, имитация кухни. Дальше человек один.' },
  ];
  const cw3 = (CW - 0.9) / 3;
  for (let i = 0; i < 3; i++) {
    const c = cols[i], x = L + i * (cw3 + 0.45);
    hline(s, x, 2.22, cw3);
    await ico(s, c.icon, c.h, x, 2.38, 0.26);
    T(s, c.lab, { x: x + 0.36, y: 2.38, w: cw3 - 0.4, h: 0.26, fontSize: 12, bold: true, color: c.c, valign: 'middle' });
    T(s, nb(c.big), { x, y: 2.74, w: cw3, h: 0.62, fontSize: 38, bold: true, color: CYAN });
    T(s, nb(c.st), { x, y: 3.46, w: cw3, h: 0.85, fontSize: 16, bold: true });
    T(s, c.det, { x, y: 4.36, w: cw3, h: 0.9, fontSize: 14, color: INK2 });
  }
  box(s, L, 5.42, CW, 1.3);
  T(s, 'Недостатки прежних игр, по словам «Моторики»', { x: L + 0.25, y: 5.6, w: 2.45, h: 0.95, fontSize: 14, bold: true });
  const why = [
    ['LuGamepad2', 'Мало реиграбельности и однообразные механики'],
    ['LuWaves', 'Дисбаланс каналов: тренируется одна мышца'],
    ['LuSmartphone', nb('Размер 100–150 МБ и слабая подстройка под экраны')],
    ['LuClipboardCheck', 'Тренировку дома специалист не видит'],
  ];
  for (let i = 0; i < 4; i++) {
    const x = L + 2.85 + i * 2.33;
    await ico(s, why[i][0], HEX.accent4, x, 5.62, 0.26);
    T(s, why[i][1], { x: x + 0.38, y: 5.6, w: 1.86, h: 0.98, fontSize: 14, color: INK2 });
  }
  s.addNotes('Бионический протез руки стоит 2–3 млн ₽, смотря по уровню ампутации, и почти всё оплачивает государство. Но протез мало получить: им нужно научиться управлять — сокращать мышцы по очереди, без встречного сигнала, с нужной силой. Специалисты «Моторики» рассказали нам, что при выдаче обучение короткое: кубики, кольца, имитация кухни, а дальше человек тренируется один. Если управлять трудно, протез откладывают: от электрических протезов рук отказываются 23 % взрослых и 35 % детей. Специалистов мало — у «Моторики» 78 протезистов и медработников на 3,6 тыс. протезов в год. Прежние игры для протезов, по словам самой «Моторики», однообразны, тренируют один канал и весят 100–150 МБ, а тренировку дома специалист не видит.');

  // =====================================================================
  // 3. РЕШЕНИЕ
  // =====================================================================
  pres.addSection({ title: 'Решение' });
  s = pres.addSlide({ masterName: 'Раздел', sectionTitle: 'Решение' });
  head(s, 'РЕШЕНИЕ', [pl('Короткая тренировка каждый день'), acc('на сигнале своего протеза', { softBreakBefore: true })],
    'Экраны — версия 7.0 на демо-профиле с синтетическими данными');
  art(s, 'key', 0.6, 1.53);
  const steps = [
    ['v5-02-home', 'План дня', 'Собирается по самым слабым навыкам: 5–10 минут', 'Экран: план «Тренировка дня»'],
    ['11-grip-demo', 'Игра на сигнале', 'Шесть механик: сила хвата, полёт, ритм, код, жесты, две руки', 'Экран игры «Мастерская»: сжатие каналом A'],
    ['v5-09-check-results', 'Проверка навыка', 'Раз в неделю без подсказок; рост виден, если он больше погрешности', 'Экран: метрики недельной проверки навыка'],
    ['v5-05-progress', 'Отчёт специалисту', 'Дни, навыки, перекос каналов, самочувствие — в печать или файл', 'Экран: прогресс неделя к неделе'],
  ];
  const phH = 3.3, phW = phH / PHONE_RATIO, phGap = 0.5, phY = 2.05;
  const ax = 8.95, aw = R - ax; // the column «Что важно»
  for (let k = 0; k < 4; k++) {
    const [shot, ttl, txt, alt] = steps[k];
    const x = L + k * (phW + phGap);
    const capW = k < 3 ? phW + phGap - 0.08 : ax - 0.3 - x;
    phone(s, shot, x, phY, phH, alt);
    T(s, ttl, { x, y: phY + phH + 0.12, w: capW, h: 0.28, fontSize: 13, bold: true });
    T(s, nb(txt), { x, y: phY + phH + 0.44, w: capW, h: 0.95, fontSize: 12, color: INK2 });
    if (k < 3) await ico(s, 'LuChevronRight', HEX.accent4, x + phW + (phGap - 0.22) / 2, phY + phH / 2 - 0.11, 0.22);
  }
  T(s, 'ЧТО ВАЖНО', { x: ax, y: 2.1, w: aw, h: 0.25, fontSize: 11, bold: true, color: MUTE, charSpacing: 2.5 });
  const adv = [
    ['Сигнал протеза', 'Оба сигнала «Моторики»; кисть в игре ведёт себя как протез'],
    ['Офлайн', 'Без аккаунта и серверов: данные остаются на телефоне'],
    [APK_MB, 'Размер APK вместо 100–150 МБ у прежних игр'],
  ];
  adv.forEach(([v, t], i) => {
    const y = 2.5 + i * 1.42;
    hline(s, ax, y, aw);
    T(s, nb(v), { x: ax, y: y + 0.14, w: aw, h: 0.42, fontSize: 22, bold: true, color: CYAN });
    T(s, nb(t), { x: ax, y: y + 0.6, w: aw, h: 0.7, fontSize: 14, color: INK2 });
  });
  s.addNotes('Решение — короткая ежедневная тренировка в виде игры на сигнале своего протеза. Утром человек открывает план дня: он собирается по самым слабым навыкам и занимает 5–10 минут. Шесть игр тренируют разное: силу хвата, плавность, ритм, смену хвата, жесты и работу двумя руками. Раз в неделю — проверка навыка без подсказок; рост засчитывается, только если он больше погрешности измерения. Специалист получает отчёт: дни тренировок, навыки, перекос каналов и самочувствие. Игра работает офлайн, без аккаунта, весит около 5 МБ. Экраны на слайде — из текущей версии на демо-профиле. Игру мы проверили на реальном сигнале мышц и на первых занятиях с добровольцами; проверка с пользователями протезов — задача пилота.');

  // =====================================================================
  // 4. ТЕХНОЛОГИЯ
  // =====================================================================
  pres.addSection({ title: 'Технология' });
  s = pres.addSlide({ masterName: 'Раздел', sectionTitle: 'Технология' });
  head(s, 'ТЕХНОЛОГИЯ', [pl('Игра понимает сигнал протеза'), acc('и ведёт себя как кисть', { softBreakBefore: true })],
    'Поведение кисти — по письменным ответам «Моторики», 04–09.11.2026; метрики игровые, не клинические');
  art(s, 'cells', 1.5, 1.46);
  T(s, nb('Два сигнала «Моторики»: ЭМГ-кнопки 0–255 и поток жестов — 7 состояний 10 раз в секунду'), { x: L, y: 2.0, w: 8.6, h: 0.3, fontSize: 14, color: INK2 });
  // legend
  s.addShape(SH.ROUNDED_RECTANGLE, { x: 9.38, y: 2.06, w: 0.18, h: 0.18, rectRadius: 0.04, fill: { color: CYAN, transparency: 75 }, line: { color: CYAN, width: 1 } });
  T(s, 'наша разработка', { x: 9.62, y: 2.02, w: 1.45, h: 0.26, fontSize: 11, color: INK2, valign: 'middle' });
  s.addShape(SH.ROUNDED_RECTANGLE, { x: 11.08, y: 2.06, w: 0.18, h: 0.18, rectRadius: 0.04, fill: { color: CARD }, line: { color: MUTE, width: 1 } });
  T(s, 'протез и его ПО', { x: 11.32, y: 2.02, w: 1.42, h: 0.26, fontSize: 11, color: INK2, valign: 'middle' });
  const pipe = [['Протез: ЭМГ или жесты', 0], ['Декодер потока', 1], ['Модель кисти', 1], ['Шесть игр', 1], ['Модель навыка', 1], ['План дня', 1], ['Отчёт специалисту', 1]];
  const pw = (CW - 6 * 0.14) / 7;
  pipe.forEach(([t, own], i) => {
    const x = L + i * (pw + 0.14);
    s.addShape(SH.ROUNDED_RECTANGLE, { x, y: 2.5, w: pw, h: 0.86, rectRadius: 0.1,
      fill: own ? { color: CYAN, transparency: 85 } : { color: CARD }, line: own ? { color: CYAN, width: 1, transparency: 20 } : { color: LINE, width: 0.75 } });
    T(s, '0' + (i + 1), { x: x + 0.13, y: 2.58, w: 0.5, h: 0.22, fontSize: 10, bold: true, color: own ? CYAN : MUTE });
    T(s, t, { x: x + 0.13, y: 2.8, w: pw - 0.2, h: 0.5, fontSize: 12, bold: true });
  });
  const devs = [
    ['Декодер жестов', 'Считает время по таймеру протеза, сглаживает пакеты, гасит скорость при потере сигнала', 'эмулятор с джиттером и потерями'],
    ['Модель кисти', 'Как протез: удержание позы и силы, смена хвата, «первая команда» при двух каналах', 'сверка с ответами «Моторики» по номерам'],
    ['Модель навыка', 'Шесть игровых навыков, сложность под 75 % успехов, проверка знает свою погрешность', 'автопилот проходит все 50 уровней'],
    ['Встраивание', 'Запуск из Motorica Start со стороной руки и порогами; драйвер протеза — вместо эмулятора', 'тестовый хост и контракт данных'],
  ];
  const dw = (CW - 3 * 0.25) / 4;
  devs.forEach(([n, d, m], i) => {
    const x = L + i * (dw + 0.25), y = 3.6;
    box(s, x, y, dw, 2.35);
    T(s, n, { x: x + 0.2, y: y + 0.18, w: dw - 0.35, h: 0.3, fontSize: 15, bold: true });
    T(s, nb(d), { x: x + 0.2, y: y + 0.55, w: dw - 0.35, h: 1.25, fontSize: 13, color: INK2 });
    T(s, [pl('Проверка: ', { bold: true }), pl(m)], { x: x + 0.2, y: y + 1.82, w: dw - 0.35, h: 0.45, fontSize: 12, color: CYAN });
  });
  box(s, L, 6.12, CW, 0.62, { fill: { color: CYAN, transparency: 90 }, line: { color: CYAN, width: 0.75, transparency: 55 } });
  await ico(s, 'LuSmartphone', HEX.accent1, L + 0.2, 6.27, 0.32);
  T(s, [pl('Всё на телефоне: ', { bold: true, color: CYAN }), pl(nb('Android, iPhone и браузер · офлайн, без серверов · ')), pl('Проверено: ', { bold: true, color: CYAN }), pl(nb(`${TESTS}, доступность и раскладка на ${EV.viewports} размерах экрана, реальный сигнал мышц`))],
    { x: L + 0.66, y: 6.17, w: CW - 0.85, h: 0.52, fontSize: 14, color: INK, valign: 'middle' });
  s.addNotes('Своя разработка — четыре компонента. Декодер принимает поток распознавания жестов: вероятности семи состояний 10 раз в секунду, с джиттером и потерями. Он считает время по таймеру протеза, плавно ведёт движение между пакетами, гасит скорость при потере сигнала и откатывает одиночную ошибку классификатора. Модель кисти повторяет поведение протеза — так, как его описали специалисты «Моторики» в письменных ответах: человек тренирует то же управление, что потом использует в быту. Модель навыка держит сложность на уровне 75 % успешных попыток и засчитывает рост, только когда он больше погрешности. Встраивание: игра запускается из Motorica Start со стороной руки и порогами протеза. Код проверен автотестами, аудитом доступности и раскладки, а игра — на реальном сигнале мышц: есть видео и замер задержки.');

  // =====================================================================
  // 5. ОБЪЁМ РЫНКА
  // =====================================================================
  pres.addSection({ title: 'Объём рынка' });
  s = pres.addSlide({ masterName: 'Раздел', sectionTitle: 'Объём рынка' });
  head(s, 'ОБЪЁМ РЫНКА', [pl('Протезы рук — 9,8 млрд ₽ в год,'), acc('лицензия — 0,2 % цены протеза', { softBreakBefore: true })],
    'Источники: ТеДо, 2025; отчёт «Моторики» 2025; Соцфонд, 2026. TAM, SAM, SOM — наш расчёт; цена для центров — гипотеза');
  art(s, 'ripple', 1.75, 0.95, { y: 0.55 });
  const cyB = 6.5, cx0 = L + 2.15;
  const circ = [[4.3, CYAN, 90, 45], [2.75, CYAN, 80, 35]];
  circ.forEach(([d, c, tr, ltr]) => s.addShape(SH.OVAL, { x: cx0 - d / 2, y: cyB - d, w: d, h: d, fill: { color: c, transparency: tr }, line: { color: c, width: 1, transparency: ltr } }));
  s.addShape(SH.OVAL, { x: cx0 - 0.95, y: cyB - 1.9, w: 1.9, h: 1.9, fill: { color: AMBER_D }, line: { type: 'none' } });
  T(s, [pl('TAM', { fontSize: 12, bold: true, color: CYAN, breakLine: true }), pl(nb(`≈ ${Math.round(sum(TAM))} млн ₽`), { fontSize: 20, bold: true })], { x: cx0 - 1.4, y: 2.5, w: 2.8, h: 0.7, align: 'center' });
  T(s, [pl('SAM', { fontSize: 12, bold: true, color: CYAN, breakLine: true }), pl(nb(`≈ ${Math.round(sum(SAM))} млн ₽`), { fontSize: 18, bold: true })], { x: cx0 - 1.2, y: 3.9, w: 2.4, h: 0.65, align: 'center' });
  T(s, [pl('SOM', { fontSize: 11, bold: true, color: BG, breakLine: true }), pl(`≈ ${mln(planTotal(2028))}`, { fontSize: 18, bold: true, color: BG, breakLine: true }), pl('млн ₽', { fontSize: 12, bold: true, color: BG })],
    { x: cx0 - 0.8, y: cyB - 1.55, w: 1.6, h: 1.15, align: 'center' });
  const rx = 5.35, rw = R - rx;
  const mk = [
    ['TAM — весь рынок', `≈ ${Math.round(sum(TAM))} млн ₽ в год`, `≈ 2 400 бионических протезов рук × 5 000 ₽ = ${mln(TAM.lic)} млн ₽ и ≈ 350 протезных предприятий × ${CENTRE_K} тыс. ₽ = ${mln(TAM.centres)} млн ₽`],
    ['SAM — доступный сейчас', `≈ ${Math.round(sum(SAM))} млн ₽ в год`, `≈ 1 900 бионических протезов «Моторики» — ${LIC} млн ₽ и её 170 центров-партнёров — ${Math.round(SAM.centres)} млн ₽`],
    ['SOM — цель на 2028 год', `≈ ${mln(planTotal(2028))} млн ₽ в год`, 'Половина бионических протезов «Моторики» с тренажёром, 5 центров и фонды. Это план, а не факт'],
  ];
  mk.forEach(([t, v, f], i) => {
    const y = 2.2 + i * 1.2;
    hline(s, rx, y, rw);
    T(s, t, { x: rx, y: y + 0.14, w: 4.0, h: 0.32, fontSize: 16, bold: true, valign: 'middle' });
    T(s, nb(v), { x: rx + 4.0, y: y + 0.14, w: rw - 4.0, h: 0.32, fontSize: 16, bold: true, color: i === 2 ? AMBER : CYAN, align: 'right', valign: 'middle' });
    T(s, nb(f), { x: rx, y: y + 0.52, w: rw, h: 0.6, fontSize: 14, color: INK2 });
  });
  hline(s, rx, 5.8, rw);
  T(s, nb('Рост: бионические протезы рук — 8,3 млрд ₽ в 2024 году и 22,9 млрд ₽ к 2030 году, +18 % в год. Растёт рынок в основном за счёт повторных продаж, поэтому производителю важно удержание. Дальше — экспорт вместе с производителями.'),
    { x: rx, y: 5.93, w: rw, h: 0.85, fontSize: 13, color: INK2 });
  s.addNotes(`Рынок считаем снизу вверх, по двум сегментам. Тренажёр нужен бионическим протезам, которые управляются сигналами мышц. В 2024 году в России выдали около 2 400 бионических протезов рук, по исследованию ТеДо; при лицензии 5 000 ₽ это ${mln(TAM.lic)} млн ₽ в год. Второй сегмент — около 350 протезно-ортопедических предприятий: при подписке ${CENTRE_K} тыс. ₽ в год это до ${mln(TAM.centres)} млн ₽. Вместе TAM — около ${Math.round(sum(TAM))} млн ₽. Доступно сейчас то, что связано с «Моторикой»: оба сигнала её протезов и запуск из Motorica Start уже поддержаны. Это около 1 900 бионических протезов в год и больше 170 центров-партнёров — около ${Math.round(sum(SAM))} млн ₽. Цель на 2028 год — около ${mln(planTotal(2028))} млн ₽; это план. Рынок бионических протезов рук растёт на 18 % в год, в основном за счёт повторных продаж. Цена для центров — гипотеза.`);

  // =====================================================================
  // 6. КОНКУРЕНТЫ
  // =====================================================================
  pres.addSection({ title: 'Конкуренты' });
  s = pres.addSlide({ masterName: 'Раздел', sectionTitle: 'Конкуренты' });
  head(s, 'КОНКУРЕНТЫ', [pl('Игры для протезов есть, '), acc('тренажёра навыка с отчётом — нет')],
    'App Store, RuStore (Motorica Start 3.3.16, Attilan), сайты Ottobock и Coapt — декабрь 2026; отчёт «Моторики» 2025');
  art(s, 'scales', 1.5, 1.39);
  const bNone = { type: 'none' };
  const bLine = { type: 'solid', pt: 0.75, color: HEX.accent5 };
  const colsT = ['Синергия', 'Игры для Motorica Start: Fluxara Drift, Sushi Dash', 'Attilan — приложение «Моторики»', 'Ottobock Myo\u00A0Plus', 'Coapt Control Companion'];
  const rowsT = [
    ['Тренирует управление на сигнале протеза', '+', '+', '—', '+', '+'],
    ['Тренировка дома, в виде игры', '+', '+', '—', '±', '±'],
    ['План по слабым навыкам и проверка навыка', '+', '—', '—', '±', '—'],
    ['Отчёт специалисту о тренировках дома', '+', '—', '±', '—', '—'],
    ['Сделано для протезов «Моторики»', '+', '+', '+', '—', '—'],
  ];
  const ownFill = { color: CYAN, transparency: 86 };
  const cell = (t, ci, ri) => {
    const isOwn = ci === 1;
    const o = { valign: 'middle', align: ci === 0 ? 'left' : 'center', fontSize: 14, color: INK2,
      border: [bNone, bNone, bLine, bNone], margin: [0.02, 0.08, 0.02, ci === 0 ? 0 : 0.08] };
    if (isOwn) o.fill = ownFill;
    if (ri === 0) { // header
      o.fontSize = isOwn ? 15 : 12; o.bold = true; o.color = isOwn ? CYAN : INK2; o.valign = 'bottom';
      o.margin = [0.02, 0.08, 0.08, ci === 0 ? 0 : 0.08];
    } else if (ci > 0) {
      if (t === '+') { o.fontSize = 20; o.bold = true; o.color = CYAN; }
      else if (t === '—') { o.fontSize = 16; o.color = MUTE; }
      else if (t === '±') { o.fontSize = 18; o.color = AMBER; }
    } else { o.color = INK; }
    return { text: t, options: o };
  };
  const tbl = [[cell('Что умеет', 0, 0)].concat(colsT.map((t, i) => cell(t, i + 1, 0)))]
    .concat(rowsT.map((r, ri) => r.map((t, ci) => cell(t, ci, ri + 1))));
  tbl[0][0].options.color = MUTE;
  s.addTable(tbl, { x: L, y: 2.02, w: CW, colW: [3.53, 1.6, 1.85, 1.85, 1.65, 1.65], rowH: [0.86, 0.6, 0.6, 0.6, 0.6, 0.6], fontFace: 'Manrope', autoPage: false });
  T(s, [pl('+', { bold: true, color: CYAN }), pl(' есть   '), pl('±', { color: AMBER }), pl(' частично   '), pl('—', { color: MUTE }), pl(' нет или не найдено')], { x: L, y: 6.0, w: 4.4, h: 0.3, fontSize: 12, color: INK2, valign: 'middle' });
  T(s, [pl('Как мы с ними работаем: ', { bold: true, color: INK }), pl('игры развлекают, Attilan сопровождает, мы тренируем навык и показываем его специалисту. Геймификацию реабилитации «Моторика» называет будущей функцией Attilan — «Синергия» может стать её готовым модулем.')],
    { x: L, y: 6.34, w: CW, h: 0.5, fontSize: 12, color: INK2, valign: 'middle' });
  s.addNotes('С чем сравнивают. В приложении «Моторики» Motorica Start с 11 ноября 2026 года можно управлять играми Fluxara Drift и Sushi Dash — это игры на сигнале протеза, но без модели навыка и отчёта. Attilan — приложение «Моторики» для сопровождения: каталог, видеоуроки, упражнения и связь со специалистом; мониторинг использования там запланирован на 2028 год. В годовом отчёте «Моторика» называет будущей функцией Attilan и геймификацию реабилитации. «Синергия» встраивается в чужое приложение как офлайн-модуль, поэтому может стать этой геймификацией раньше. Ottobock и Coapt дают тренировку на сигнале для своих систем; с протезами «Моторики» они не работают. В открытых источниках мы не нашли продукта, который связывает сигнал протеза, модель навыка и отчёт специалисту. С приложением производителя мы не конкурируем: игра встраивается в него. Слабое место у нас одно — пилота с пользователями протезов ещё не было, пока только первые занятия с добровольцами.');

  // =====================================================================
  // 7. БИЗНЕС-МОДЕЛЬ
  // =====================================================================
  pres.addSection({ title: 'Бизнес-модель' });
  s = pres.addSlide({ masterName: 'Раздел', sectionTitle: 'Бизнес-модель' });
  head(s, 'БИЗНЕС-МОДЕЛЬ', [pl('Платят производители и центры, '), acc('пользователю — бесплатно')],
    '97 %, 40 % и 135 млн ₽ — отчёт «Моторики» 2025; 350 — Соцфонд; цены для центров и фондов — гипотезы');
  art(s, 'orbit', 1.42, 1.42);
  const share2029 = Math.round(PLAN[2029].licences / planTotal(2029) * 100);
  const bm = [
    ['Сегменты', 'LuFactory', ['Производители протезов: «Моторика» — ≈ 40 % рынка', 'Протезные предприятия (≈ 350 в России) и центры реабилитации', 'Благотворительные фонды: у «Моторики» их больше 30']],
    ['Модель монетизации', 'LuCoins', ['Лицензия: 5 000 ₽ за протез с тренажёром или сумма за год', `Центрам — кабинет специалиста, ≈ ${CENTRE_K} тыс. ₽ в год`, 'Доработки по этапам; модуль для протезов других марок']],
    ['Каналы привлечения', 'LuHandshake', ['Пилот через партнёров Академии и пилотное тестирование МИК', 'Motorica Start: запись для каталога игр готова', '170 центров-партнёров «Моторики»: отчёт экономит время']],
    ['Доходы и расходы', 'LuReceipt', [`План на 2029 год: ≈ ${share2029} % выручки — лицензии производителей`, 'Серверов нет: лишний пользователь почти ничего не стоит', 'Расходы до договора — инструменты, магазины приложений, юрист']],
  ];
  const bw4 = (CW - 3 * 0.25) / 4;
  for (let i = 0; i < 4; i++) {
    const [ttl, ic, items] = bm[i], x = L + i * (bw4 + 0.25), y = 2.05;
    box(s, x, y, bw4, 3.6);
    await icoCircle(s, ic, CYAN, HEX.accent1, x + 0.18, y + 0.18, 0.44);
    T(s, ttl, { x: x + 0.72, y: y + 0.18, w: bw4 - 0.85, h: 0.44, fontSize: 15, bold: true, valign: 'middle' });
    items.forEach((t, k) => {
      const iy = y + 0.82 + k * 0.92;
      s.addShape(SH.OVAL, { x: x + 0.2, y: iy + 0.02, w: 0.26, h: 0.26, fill: { color: CARD }, line: { color: CYAN, width: 0.75 } });
      T(s, String(k + 1), { x: x + 0.2, y: iy + 0.02, w: 0.26, h: 0.26, fontSize: 10, bold: true, color: CYAN, align: 'center', valign: 'middle' });
      T(s, nb(t), { x: x + 0.58, y: iy, w: bw4 - 0.72, h: 0.86, fontSize: 13, color: INK2 });
    });
  }
  // where the money comes from: one strip under the four columns
  box(s, L, 5.9, CW, 0.86);
  await ico(s, 'LuWallet', HEX.accent2, L + 0.2, 6.15, 0.36);
  T(s, 'Откуда деньги', { x: L + 0.7, y: 5.98, w: 1.75, h: 0.7, fontSize: 14, bold: true, color: AMBER, valign: 'middle' });
  const flow = [
    'Протезы рук на 97 % оплачивает государство — производитель платит лицензию из их цены',
    'Центр — из своего бюджета или платных услуг: закупка до 600 тыс. ₽ без конкурса',
    'Фонды: с ними «Моторика» привлекла 135 млн ₽ в 2025 году; лицензия ребёнку — 5 000 ₽',
  ];
  const fx0 = L + 2.75, fw = (R - 0.2 - fx0) / 3;
  flow.forEach((t, i) => {
    const x = fx0 + i * fw;
    vline(s, x - 0.14, 6.04, 0.58);
    T(s, nb(t), { x, y: 5.98, w: fw - 0.3, h: 0.7, fontSize: 12, color: INK, valign: 'middle' });
  });
  s.addNotes(`Платят производители протезов и центры, а не человек: протезы рук на 97 % оплачивает государство, а лишних денег у людей с инвалидностью нет. Первый плательщик — производитель. Протез меняют раз в 1–3 года, и основная доля продаж приходится на повторных пациентов. По электронному сертификату человек сам выбирает продавца, поэтому отказ от протеза — потерянная следующая продажа. «Моторика» сама называет рост LTV клиентов фактором роста выручки, а геймификацию реабилитации — будущей функцией своей платформы Attilan. Лицензия — 5 000 ₽ за бионический протез с тренажёром, около 0,2 % его цены, или фиксированная сумма в год. Центры платят за кабинет специалиста — около ${CENTRE_K} тыс. ₽ в год; государственный центр может купить его без конкурса. Фонды: с ними «Моторика» привлекла 135 млн ₽ в 2025 году; лицензия ребёнку — 5 000 ₽. Каналы: пилот через партнёров Академии и пилотное тестирование МИК, каталог игр Motorica Start и больше 170 центров-партнёров «Моторики». Серверов нет, поэтому лишний пользователь почти ничего не стоит. Цены для центров и фондов — гипотезы, их проверяем в разговорах со специалистами и на пилоте.`);

  // =====================================================================
  // 8. БИЗНЕС-МОДЕЛЬ: ОКУПАЕМОСТЬ И ПЛАН
  // =====================================================================
  s = pres.addSlide({ masterName: 'Раздел', sectionTitle: 'Бизнес-модель' });
  head(s, 'БИЗНЕС-МОДЕЛЬ · ОКУПАЕМОСТЬ ДЛЯ ПРОИЗВОДИТЕЛЯ', [pl('Лицензия окупается,'), acc(`если удержать ${BE_REV} человек в год`, { softBreakBefore: true })],
    nb(`Расчёт: лицензия ${LIC} млн ₽ в год; удержанный пользователь — ≈ 1,5 млн ₽ выручки и ≈ 0,39 млн ₽ EBITDA за цикл`));
  art(s, 'dawn', 1.75, 0.99, { y: 0.5 });
  const share = (n) => (n / MOTORICA_BIONIC * 100).toFixed(n / MOTORICA_BIONIC * 100 < 1 ? 2 : 1).replace('.', ',').replace(/0$/, '');
  const kpi = [
    [nb(`${LIC} млн ₽`), 'лицензия в год на 1 900 бионических протезов «Моторики»'],
    [`${BE_REV} ${plural(BE_REV, 'человек', 'человека', 'человек')}`, nb(`окупают её по выручке — ${share(BE_REV)} % этих протезов`)],
    [`${BE_EBITDA} ${plural(BE_EBITDA, 'человек', 'человека', 'человек')}`, nb(`окупают по прибыли — ${share(BE_EBITDA)} % протезов`)],
    ['23 % и 35 %', 'взрослых и детей отказываются от протезов — есть кого удержать'],
  ];
  kpi.forEach(([v, t], i) => {
    const y = 2.08 + i * 0.97;
    hline(s, L, y, 3.4);
    T(s, v, { x: L, y: y + 0.1, w: 3.5, h: 0.42, fontSize: 24, bold: true, color: CYAN });
    T(s, t, { x: L, y: y + 0.52, w: 3.4, h: 0.42, fontSize: 13, color: INK2 });
  });
  const chX = 4.45, chY = 2.45, chW = R - chX, chH = 3.35;
  T(s, [pl('Эффект для производителя, млн ₽ в год', { bold: true, color: INK }), pl(' · по числу удержанных пользователей', { color: MUTE })], { x: chX, y: 2.02, w: chW, h: 0.3, fontSize: 14, valign: 'middle' });
  const N = 61, NMAX = 60, YMAX = 90;
  const labels = Array.from({ length: N }, (_, n) => (n % 10 === 0 ? String(n) : ''));
  const LAY = { x: 0.07, y: 0.04, w: 0.72, h: 0.8 };
  s.addChart(pres.charts.LINE, [
    { name: 'Выручка производителя с удержанных', labels, values: labels.map((_, n) => +(REV_PER_USER * n).toFixed(2)) },
    { name: 'Прибыль производителя (EBITDA)', labels, values: labels.map((_, n) => +(EBITDA_PER_USER * n).toFixed(2)) },
    { name: 'Стоимость лицензии', labels, values: labels.map(() => LICENSE_MLN) },
  ], {
    x: chX, y: chY, w: chW, h: chH, layout: LAY,
    chartColors: [SERIES.revenue, SERIES.ebitda, SERIES.license], lineSize: 2.5, lineDataSymbol: 'none',
    showLegend: false, showValue: false, showTitle: false,
    valAxisMinVal: 0, valAxisMaxVal: YMAX, valAxisMajorUnit: 15, valAxisLabelFormatCode: '0',
    valAxisLabelColor: HEX.accent4, valAxisLabelFontFace: '+mn-lt', valAxisLabelFontSize: 11, valAxisLineShow: false,
    catAxisLabelColor: HEX.dk2, catAxisLabelFontFace: '+mn-lt', catAxisLabelFontSize: 11, catAxisLineShow: true, catAxisLineColor: HEX.accent5,
    catAxisLabelFrequency: 1, catAxisLabelRotate: 0, catAxisMajorTickMark: 'none',
    showCatAxisTitle: true, catAxisTitle: 'удержанных пользователей в год', catAxisTitleColor: HEX.accent4, catAxisTitleFontSize: 11, catAxisTitleFontFace: '+mn-lt',
    valGridLine: { color: HEX.accent5, size: 0.75 }, catGridLine: { style: 'none' },
    plotArea: { fill: { color: HEX.lt1, transparency: 100 } }, chartArea: { fill: { color: HEX.lt1, transparency: 100 } },
    altText: `Линейный график: выручка и прибыль производителя растут с числом удержанных пользователей; лицензия ${LIC} млн ₽ окупается при ${BE_REV} удержанных по выручке и ${BE_EBITDA} по прибыли`,
  });
  // direct labels at the line ends and the two break-even points, positioned on the manual plot layout
  const pX = chX + LAY.x * chW, pW = LAY.w * chW, pY = chY + LAY.y * chH, pH = LAY.h * chH;
  const xOf = (n) => pX + (n + 0.5) * (pW / N); // line charts put points in the middle of each category band
  const yOf = (v) => pY + pH - (v / YMAX) * pH;
  const endX = xOf(NMAX) + 0.12, endW = R - endX;
  T(s, 'выручка', { x: endX, y: yOf(REV_PER_USER * NMAX) - 0.12, w: endW, h: 0.24, fontSize: 11, bold: true, color: INK, valign: 'middle' });
  T(s, 'прибыль', { x: endX, y: yOf(EBITDA_PER_USER * NMAX) - 0.12, w: endW, h: 0.24, fontSize: 11, bold: true, color: INK, valign: 'middle' });
  T(s, 'лицензия', { x: endX, y: yOf(LICENSE_MLN) - 0.12, w: endW, h: 0.24, fontSize: 11, bold: true, color: INK2, valign: 'middle' });
  // the break-even points carry their number only: the KPI column on the left says what each one means
  for (const [n, label, up] of [[LICENSE_MLN / REV_PER_USER, String(BE_REV), true], [LICENSE_MLN / EBITDA_PER_USER, String(BE_EBITDA), false]]) {
    const cx = xOf(n), cy = yOf(LICENSE_MLN), d = 0.13;
    s.addShape(SH.OVAL, { x: cx - d / 2, y: cy - d / 2, w: d, h: d, fill: { color: HEX.dk1 }, line: { color: BG, width: 1.5 }, objectName: 'Точка окупаемости ' + label });
    T(s, label, { x: cx - 0.3, y: up ? cy - 0.36 : cy + 0.1, w: 0.6, h: 0.26, fontSize: 12, bold: true, color: INK, align: 'center', valign: 'middle' });
  }
  box(s, L, 6.02, CW, 0.72);
  await ico(s, 'LuCalendarCheck', HEX.accent2, L + 0.2, 6.2, 0.34);
  T(s, [pl('План выручки: ', { bold: true, color: AMBER }), pl(nb(`2027 — пилот и первый договор · 2028 — ≈ ${mln(planTotal(2028))} млн ₽, из них ${mln(PLAN[2028].licences)} — лицензии на половину бионических протезов «Моторики» · 2029 — ≈ ${mln(planTotal(2029))} млн ₽: два производителя, 15 центров, фонды. До пилота внешние инвестиции не нужны.`))],
    { x: L + 0.7, y: 6.08, w: CW - 0.9, h: 0.6, fontSize: 13, color: INK, valign: 'middle' });
  s.addNotes(`Почему производителю выгодно. Тренажёр нужен бионическим протезам: в 2025 году «Моторика» продала около 1 900 таких протезов рук, лицензия на них — ${LIC} млн ₽ в год. Основная доля продаж протезов, по её отчёту, приходится на повторных пациентов. Удержанный пользователь возвращается за заменой протеза и приносит около 1,5 млн ₽ выручки и около 0,39 млн ₽ прибыли до вычета процентов, налогов и амортизации. Значит, лицензия окупается по выручке, если тренажёр удержит ${BE_REV} человек в год, и по прибыли — если ${BE_EBITDA}. Это ${share(BE_REV)} и ${share(BE_EBITDA)} % бионических протезов «Моторики», а отказываются от электрических протезов рук 23 % взрослых и 35 % детей. Если производителю удобнее фиксированная сумма, например 5 млн ₽ в год, она окупается по выручке при четырёх удержанных пользователях. План выручки: в 2027 году — пилот и первый договор; в 2028-м — около ${mln(planTotal(2028))} млн ₽, из них ${mln(PLAN[2028].licences)} — лицензии на половину бионических протезов «Моторики»; в 2029-м — около ${mln(planTotal(2029))} млн ₽: два производителя, 15 центров и фонды. Это план; удержание пользователей должен показать пилот.`);

  // =====================================================================
  // 9. ДИНАМИКА РАЗВИТИЯ
  // =====================================================================
  pres.addSection({ title: 'Динамика развития' });
  s = pres.addSlide({ masterName: 'Раздел', sectionTitle: 'Динамика развития' });
  head(s, 'ДИНАМИКА РАЗВИТИЯ', [pl('MVP готов за два месяца,'), acc('следующий шаг — пилот', { softBreakBefore: true })],
    'Сделано — на 15 декабря 2026 года; остальное — план');
  art(s, 'sprout', 1.06, 1.42);
  const ms = [
    ['Октябрь 2026', 'сделано', 'Две ЭМГ-кнопки, первые игры, Жар-птица и план дня'],
    ['Ноябрь 2026', 'сделано', 'Поток жестов, 6 игр и 50 уровней, ответы специалистов «Моторики»'],
    ['Декабрь 2026', 'сделано', `Версия 7.0, ${TESTS}. Реальный сигнал мышц, первые занятия, консультант`],
    ['Январь 2027', 'план', 'Заявка на программу для ЭВМ, площадка и протокол пилота'],
    ['Март — апрель 2027', 'план', 'Пилот: 10–20 новых пользователей, 4–6 недель на сигнале протеза'],
    ['Май 2027 · демодень', 'цель', 'Отчёт пилота, письмо о намерениях или первый договор'],
    ['2028', 'цель', 'Половина протезов первого производителя с тренажёром'],
  ];
  const axY = 4.2, cxs = ms.map((_, i) => 2.05 + i * ((11.28 - 2.05) / 6)), mcw = 2.85, mch = 1.5;
  hline(s, L, axY, CW, LINE, 1.5);
  hline(s, L, axY, cxs[2] - L, CYAN, 1.5);
  for (let i = 0; i < ms.length; i++) {
    const [d, st, t] = ms[i], cx = cxs[i], up = i % 2 === 0;
    const x = cx - mcw / 2, y = up ? axY - 0.38 - mch : axY + 0.38;
    const done = st === 'сделано', demo = i === 5;
    vline(s, cx, up ? y + mch : axY + 0.1, up ? axY - 0.1 - (y + mch) : y - axY - 0.1, done ? CYAN : LINE, 1);
    s.addShape(SH.OVAL, { x: cx - 0.1, y: axY - 0.1, w: 0.2, h: 0.2, fill: { color: done ? CYAN : BG }, line: { color: demo ? AMBER : CYAN, width: 1.5 } });
    box(s, x, y, mcw, mch, demo ? { line: { color: AMBER, width: 0.75, transparency: 30 } } : {});
    T(s, d, { x: x + 0.18, y: y + 0.14, w: mcw - 0.36, h: 0.28, fontSize: 14, bold: true, color: done ? CYAN : (demo ? AMBER : INK) });
    T(s, st.toUpperCase(), { x: x + 0.18, y: y + 0.44, w: mcw - 0.36, h: 0.2, fontSize: 10, bold: true, color: done ? CYAN : MUTE, charSpacing: 1.5 });
    T(s, nb(t), { x: x + 0.18, y: y + 0.68, w: mcw - 0.3, h: 0.78, fontSize: 13, color: INK2 });
  }
  box(s, L, 6.18, CW, 0.58, { fill: { color: AMBER, transparency: 90 }, line: { color: AMBER, width: 0.75, transparency: 50 } });
  await ico(s, 'LuUsers', HEX.accent2, L + 0.2, 6.3, 0.32);
  T(s, [pl('Где мы сейчас: ', { bold: true, color: AMBER }), pl('игра проверена на реальном сигнале мышц и на первых занятиях с добровольцами, есть клинический консультант. Пользователей и выручки пока нет — поэтому первый запрос к Академии — пилот.')],
    { x: L + 0.66, y: 6.22, w: CW - 0.85, h: 0.5, fontSize: 13, color: INK, valign: 'middle' });
  s.addNotes(`За два месяца — от первой версии до самостоятельного продукта. В октябре 2026 года появились две ЭМГ-кнопки, первые игры, Жар-птица и план дня. В ноябре — поток распознавания жестов по спецификации «Моторики», шесть игр и 50 уровней; поведение кисти мы сверили с письменными ответами специалистов «Моторики». В декабре вышла версия 7.0: Android, iPhone и браузер, ${TESTS}. Тогда же мы проверили игру на реальном сигнале мышц — есть видео и замер задержки, — провели первые занятия с добровольцами по протоколу и договорились о работе с клиническим консультантом. Пользователей и выручки пока нет. План: в январе — заявка на регистрацию программы для ЭВМ и договорённость о площадке пилота, весной — пилот с 10–20 новыми пользователями протезов, к демодню — отчёт пилота и письмо о намерениях или первый договор.`);

  // =====================================================================
  // 10. КОМАНДА
  // =====================================================================
  pres.addSection({ title: 'Команда' });
  s = pres.addSlide({ masterName: 'Раздел', sectionTitle: 'Команда' });
  head(s, 'КОМАНДА', [pl('Двое основателей'), acc('и клинический консультант', { softBreakBefore: true })],
    'Опыт команды — по открытому портфолио konkovdv.github.io/demo');
  art(s, 'tools', 1.17, 1.41);
  const tw = (CW - 2 * 0.25) / 3, ty = 2.12, th = 3.55;
  // round photos with transparent corners in img/; without the file the card shows initials
  const team = [
    ['ДК', CYAN, 'team-dk.png', 'Дмитрий Коньков', 'Руководитель проекта', 'Продукт, архитектура, разработка, работа с производителями протезов. С апреля 2026 года — 29 разработок под задачи и конкурсы МИК, Мосгосстройнадзора, ОДК и «Россетей».'],
    ['ЕК', AMBER, 'team-ek.png', 'Елена Конькова', 'Системный инженер', 'Проверка сборок, требования, протокол пилота, риски. МГТУ им. Н. Э. Баумана, «Биотехнические и медицинские аппараты и системы».'],
  ];
  team.forEach(([ini, col, photo, name, role, d], i) => {
    const x = L + i * (tw + 0.25);
    box(s, x, ty, tw, th);
    const ph = { x: x + 0.28, y: ty + 0.3, w: 0.95, h: 0.95 };
    if (fs.existsSync(IMG(photo))) {
      s.addImage(Object.assign({ path: IMG(photo), altText: 'Фото: ' + name }, ph));
      s.addShape(SH.OVAL, Object.assign({ fill: { type: 'none' }, line: { color: col, width: 1.5 }, objectName: 'Рамка фото: ' + name }, ph));
    } else {
      s.addShape(SH.OVAL, Object.assign({ fill: { color: col }, line: { type: 'none' }, objectName: 'Фото: ' + name }, ph));
      T(s, ini, Object.assign({ fontSize: 22, bold: true, color: BG, align: 'center', valign: 'middle' }, ph));
    }
    T(s, name, { x: x + 1.42, y: ty + 0.36, w: tw - 1.6, h: 0.36, fontSize: 18, bold: true });
    T(s, role, { x: x + 1.42, y: ty + 0.76, w: tw - 1.6, h: 0.5, fontSize: 13, bold: true, color: col });
    T(s, d, { x: x + 0.28, y: ty + 1.5, w: tw - 0.5, h: 1.9, fontSize: 14, color: INK2 });
  });
  {
    const x = L + 2 * (tw + 0.25);
    box(s, x, ty, tw, th, { fill: { color: CYAN, transparency: 90 }, line: { color: CYAN, width: 0.75, transparency: 55 } });
    // no name or workplace on the slide (152-ФЗ): the experts get them on request
    await icoCircle(s, 'LuStethoscope', CYAN, HEX.accent1, x + 0.28, ty + 0.3, 0.95);
    T(s, 'Клинический консультант', { x: x + 1.42, y: ty + 0.36, w: tw - 1.6, h: 0.8, fontSize: 18, bold: true });
    T(s, 'Консультирует по занятиям и протоколу пилота. Письмо о согласии консультировать есть; имя и место работы назовём экспертам по запросу.',
      { x: x + 0.28, y: ty + 1.5, w: tw - 0.5, h: 1.9, fontSize: 14, color: INK2 });
  }
  box(s, L, 5.9, CW, 0.78);
  await ico(s, 'LuHandshake', HEX.accent1, L + 0.22, 6.1, 0.36);
  T(s, [pl('Как работаем: ', { bold: true, color: CYAN }), pl('разработка своими силами, без подрядчиков; автотесты и приёмка каждой версии; юрист по договору. '), pl('Кого не хватает: ', { bold: true, color: AMBER }), pl('человека на продажи и второго разработчика.')],
    { x: L + 0.75, y: 5.98, w: CW - 1.0, h: 0.62, fontSize: 14, color: INK, valign: 'middle' });
  s.addNotes('В команде двое основателей. Дмитрий Коньков — руководитель проекта: продукт, архитектура, разработка и работа с производителями протезов; с апреля 2026 года у него 29 разработок под задачи и конкурсы МИК, Мосгосстройнадзора, ОДК и «Россетей». Елена Конькова — системный инженер, выпускница МГТУ им. Н. Э. Баумана по специальности «Биотехнические и медицинские аппараты и системы»: проверка сборок, требования, протокол пилота и риски. Разработку ведём своими силами, без подрядчиков, юрист работает с нами по договору. С нами работает клинический консультант: консультирует по занятиям и протоколу пилота, письмо о согласии консультировать есть. Не хватает человека на продажи и второго разработчика.');

  // =====================================================================
  // 11. ЗАПРОС
  // =====================================================================
  pres.addSection({ title: 'Запрос' });
  s = pres.addSlide({ masterName: 'Раздел', sectionTitle: 'Запрос' });
  head(s, 'ЗАПРОС', [pl('Главный запрос —'), acc('пилот с 10–20 пользователями', { softBreakBefore: true })],
    'Академия инноваторов, 11-й поток · Москва, 2027');
  art(s, 'bridge', 1.95, 0.7, { y: 0.62 });
  const lw = 6.3, rx2 = L + lw + 0.3, rw2 = R - rx2;
  box(s, L, 2.1, lw, 3.65, { fill: { color: CYAN, transparency: 90 }, line: { color: CYAN, width: 0.75, transparency: 50 } });
  T(s, '01 · ГЛАВНЫЙ ЗАПРОС', { x: L + 0.3, y: 2.32, w: lw - 0.6, h: 0.25, fontSize: 11, bold: true, color: CYAN, charSpacing: 2 });
  T(s, 'Пилот у производителя протезов или в городском центре реабилитации', { x: L + 0.3, y: 2.68, w: lw - 0.6, h: 0.85, fontSize: 21, bold: true });
  T(s, nb('10–20 новых пользователей протезов 4–6 недель занимаются по 5–10 минут в день на сигнале своего протеза. Измеряем дни с тренировкой, недельную проверку навыка, удобство по анкете SUS и время специалиста.'),
    { x: L + 0.3, y: 3.65, w: lw - 0.6, h: 1.3, fontSize: 15, color: INK2 });
  T(s, 'Для участников бесплатно. Инвестиции до пилота не нужны: серверов нет.', { x: L + 0.3, y: 5.05, w: lw - 0.6, h: 0.5, fontSize: 15, bold: true, color: AMBER });
  box(s, rx2, 2.1, rw2, 3.65);
  T(s, '02 · ЧТО НУЖНО ОТ АКАДЕМИИ', { x: rx2 + 0.3, y: 2.32, w: rw2 - 0.6, h: 0.25, fontSize: 11, bold: true, color: MUTE, charSpacing: 2 });
  const req = [
    ['LuFlaskConical', 'Методолог исследований: дизайн пилота с контрольной группой'],
    ['LuGraduationCap', 'Трекер: первая цена и первый лицензионный договор'],
    ['LuScale', 'Эксперт по медицинским изделиям и персональным данным'],
    ['LuHandshake', 'Выход на производителей и пилотное тестирование МИК'],
  ];
  for (let k = 0; k < req.length; k++) {
    const y = 2.75 + k * 0.74;
    await ico(s, req[k][0], HEX.accent1, rx2 + 0.3, y + 0.03, 0.3);
    T(s, req[k][1], { x: rx2 + 0.78, y, w: rw2 - 1.05, h: 0.66, fontSize: 14, color: INK });
  }
  T(s, 'konkov-dmitrij@yandex.ru', { x: L, y: 5.98, w: 6.3, h: 0.55, fontSize: 28, bold: true, color: CYAN, valign: 'middle', hyperlink: { url: 'mailto:konkov-dmitrij@yandex.ru' } });
  // the Academy's deck guide suggests QR codes: this one opens the game in the browser, no install
  const PLAY_URL = 'https://konkovdv.github.io/Synergy/';
  const qr = await QRCode.toBuffer(PLAY_URL, { type: 'png', errorCorrectionLevel: 'M', margin: 3, width: 600, color: { dark: '#0D0B09', light: '#F3F1EC' } });
  s.addImage({ data: 'image/png;base64,' + qr.toString('base64'), x: rx2, y: 5.86, w: 0.9, h: 0.9, altText: 'QR-код: игра «Синергия» в браузере, konkovdv.github.io/Synergy', hyperlink: { url: PLAY_URL } });
  T(s, [pl('Сыграть в браузере, без установки', { bold: true, color: INK, breakLine: true }), pl('konkovdv.github.io/Synergy', { color: CYAN, hyperlink: { url: PLAY_URL } })],
    { x: rx2 + 1.12, y: 5.9, w: rw2 - 1.12, h: 0.82, fontSize: 15, valign: 'middle' });
  s.addNotes('Наш главный запрос — пилот. Нужна площадка: производитель бионических протезов или городской центр реабилитации, где выдают протезы кисти. Формат: 10–20 новых пользователей протезов 4–6 недель занимаются по 5–10 минут в день на сигнале своего протеза. Измеряем дни с тренировкой, недельную проверку навыка, удобство по анкете SUS и время специалиста на обучение. Для участников игра бесплатна, данные остаются на их телефонах. От Академии нам нужны методолог, который поможет построить пилот с контрольной группой, трекер, который поможет с первой ценой и первым договором, эксперт по медицинским изделиям и персональным данным и выход на производителей и пилотное тестирование МИК. Внешние инвестиции до пилота не нужны: серверов нет. По QR-коду игра открывается в браузере, без установки.');

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log('written', OUT);
}
build().catch((e) => { console.error(e); process.exit(1); });
