// Записывает цвета и имя темы в готовую презентацию.
// pptxgenjs задаёт шрифты темы, но палитру оставляет стандартную офисную, поэтому цвета схемы
// (pres.SchemeColor) без этого шага показывались бы синим и оранжевым Office.
//
//   const { applyTheme } = require('./theme');
//   await pres.writeFile({ fileName: 'deck.pptx' });
//   await applyTheme('deck.pptx', { name: 'Синергия', colors: { dk1, lt1, dk2, lt2, accent1, …, hlink, folHlink } });
//
// Заодно чинит то, на что PowerPoint предлагает «восстановить» файл:
// - <c:crossesAt val="autoZero"/> у графиков становится <c:crosses val="autoZero"/>;
// - записи-папки внутри архива удаляются.
// Если где-то в слайдах цвет записан не шестью шестнадцатеричными цифрами, сборка останавливается.
const fs = require('fs');

// jszip ставится вместе с pptxgenjs; ищем его рядом с ним, чтобы не требовать отдельной установки.
const JSZip = require(require.resolve('jszip', { paths: [require.resolve('pptxgenjs')] }));

const SLOTS = ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];
const THEME_PART = 'ppt/theme/theme1.xml';

const escapeXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function colorScheme(name, colors) {
  for (const slot of SLOTS) {
    if (!/^[0-9A-Fa-f]{6}$/.test(String(colors[slot]))) throw new Error(`Цвет темы ${slot} = ${colors[slot]}: нужны шесть шестнадцатеричных цифр без «#»`);
  }
  return `<a:clrScheme name="${name}">` + SLOTS.map((s) => `<a:${s}><a:srgbClr val="${String(colors[s]).toUpperCase()}"/></a:${s}>`).join('') + '</a:clrScheme>';
}

async function applyTheme(file, theme) {
  const name = escapeXml(theme.name);
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const part = zip.file(THEME_PART);
  if (!part) throw new Error(`В ${file} нет ${THEME_PART}`);

  const scheme = colorScheme(name, theme.colors);
  const xml = (await part.async('string'))
    .replace(/<a:clrScheme\b[\s\S]*?<\/a:clrScheme>/, () => scheme)
    .replace(/(<a:(?:theme|fontScheme)\b[^>]*?\bname=")[^"]*"/g, (_, head) => `${head}${name}"`);
  if (!xml.includes(scheme)) throw new Error(`В ${THEME_PART} не найдена цветовая схема`);
  zip.file(THEME_PART, xml);

  for (const entry of Object.keys(zip.files)) {
    if (!entry.endsWith('.xml')) continue;
    const text = await zip.file(entry).async('string');
    const bad = text.match(/<a:srgbClr val="((?![0-9A-Fa-f]{6}")[^"]*)"/);
    if (bad) throw new Error(`${entry}: цвет «${bad[1]}» записан не в шестнадцатеричном виде — в этом параметре pptxgenjs принимает только hex`);
    if (text.includes('<c:crossesAt val="autoZero"/>')) zip.file(entry, text.split('<c:crossesAt val="autoZero"/>').join('<c:crosses val="autoZero"/>'));
  }
  for (const entry of Object.keys(zip.files)) if (zip.files[entry].dir) delete zip.files[entry];

  fs.writeFileSync(file, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
}

module.exports = { applyTheme };
