// Markdown copies of the table pages and llms.txt. Same text and numbers as the HTML pages.
import { chapter, chapterHref } from './chapters';
import { aboutPath, explainPath, faqPath, methodPath, rapePath, parts, type PartInfo } from './parts';
import { columnIn, dataDictionary } from './dataDictionary';
import { type TablePageUrls } from './dataPages';
import { LANG_NAME, LOCAL_LANGS, tr, type BaseLang as Lang } from './i18n';
import { site, absoluteUrl, dayMonthYear } from './site';
import { formatCell, type DataTable } from './tables';
import type { TablePageContent } from './tablePageContent';

const plain = (s: string) => s.replace(/[  ]/g, ' ');
const cellText = (s: string) => plain(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');

/** A part's chapters as "1.1 Misstänkta över tid, 1.2 Födelseområde". */
function partChapters(p: PartInfo, lang: Lang): string {
  return p.chapters.map((id) => `${chapter(id).num} ${chapter(id).kicker[lang]}`).join(', ');
}

export function tableToMarkdown(t: DataTable, lang: Lang): string {
  const head = [t.rowLabel, ...t.columns.map((c) => c.label)];
  const align = ['---', ...t.columns.map((c) => (c.kind === 'number' ? '---:' : '---'))];
  const rows = t.rows.map((r) => [
    r.key,
    ...r.cells.map((cell, i) => {
      const col = t.columns[i];
      if (typeof cell === 'string') return cell;
      if (Array.isArray(cell)) return cell.length ? cell.map((l) => `[${l.label}](${l.url})`).join('; ') : '–';
      if (cell === null || col.kind !== 'number') return '–';
      return formatCell(cell, col.decimals, lang);
    }),
  ]);
  return [head, align, ...rows].map((r) => `| ${r.map(cellText).join(' | ')} |`).join('\n');
}

export function pageToMarkdown(p: TablePageContent, page: TablePageUrls, updated: string): string {
  const lang = p.lang;
  const out: string[] = [
    `# ${p.h1}`,
    '',
    p.lead,
    '',
    `**${tr(lang, 'Läs så här.', 'How to read this.')}** ${p.note}`,
    '',
    tr(lang, 'Streck (–) betyder att uppgift saknas.', 'A dash (–) means that no value is available.'),
  ];
  for (const s of p.sections) {
    if (s.heading) out.push('', `## ${s.heading}`);
    if (s.intro) out.push('', s.intro);
    for (const t of s.tables) out.push('', `### ${t.caption}`, '', tableToMarkdown(t, lang));
    if (s.after) out.push('', s.after);
  }
  out.push(
    '',
    `## ${tr(lang, 'Använda siffrorna', 'Using the figures')}`,
    '',
    tr(
      lang,
      `Tabellerna får användas fritt enligt ${site.dataLicense.name} (${site.dataLicense.url}). Ange ${p.credit} som källa.${p.terms ? ` ${p.terms}` : ''}`,
      `You may use the tables freely under ${site.dataLicense.name} (${site.dataLicense.url}). Name ${p.credit} as the source.${p.terms ? ` ${p.terms}` : ''}`,
    ),
    '',
    tr(lang, `CSV-fil med alla siffror: ${absoluteUrl(page.csvPath)}`, `CSV file with all the figures: ${absoluteUrl(page.csvPath)}`),
    '',
    `### ${tr(lang, 'Kolumnerna i CSV-filen', 'The columns in the CSV file')}`,
    '',
    `| ${tr(lang, 'Kolumn', 'Column')} | ${tr(lang, 'Enhet', 'Unit')} | ${tr(lang, 'Beskrivning', 'Description')} |`,
    '| --- | --- | --- |',
    ...dataDictionary(p.chapterId).map((c) => {
      const x = columnIn(c, lang);
      return `| ${x.name} | ${x.unit} | ${x.description.replaceAll('|', '/')} |`;
    }),
    '',
    `## ${tr(lang, 'Källor', 'Sources')}`,
    '',
    ...p.sources.map((s) => `- [${s.label}](${s.url})`),
    '',
    '---',
    '',
    tr(
      lang,
      `Från ${site.name}, ${absoluteUrl(page.path)}. Diagram: ${absoluteUrl(chapterHref(p.chapterId, lang))}. Uppgifterna senast ändrade ${dayMonthYear(updated, lang)}.`,
      `From ${site.name}, ${absoluteUrl(page.path)}. Chart: ${absoluteUrl(chapterHref(p.chapterId, lang))}. Data last changed ${dayMonthYear(updated, lang)}.`,
    ),
  );
  return plain(out.join('\n')) + '\n';
}

/**
 * llms.txt (https://llmstxt.org): what the site is, its caveats, and links to the plain-text
 * pages in both languages.
 */
export function llmsTxt(
  sv: { page: TablePageUrls; content: TablePageContent }[],
  en: { page: TablePageUrls; content: TablePageContent }[],
): string {
  const out: string[] = [
    `# ${site.name}`,
    '',
    `> ${site.description.sv}`,
    '',
    'Sidan sammanställer offentlig statistik och forskning från Brå, SCB, Lunds universitet och Stockholms universitet, och för jämförelse från Danmarks Statistik, Statistikcentralen i Finland och SSB i Norge. Varje siffra har en källa. ' +
      'Sidan drar inga egna slutsatser och tar inte ställning. Det finns också en engelsk version under /en/, och delarna om Danmark, Finland och Norge finns också på danska (/da/), finska (/fi/) och norska (/nb/).',
    '',
    'Viktigt när siffrorna används:',
    '',
    '- Misstänkt för brott är inte samma sak som dömd.',
    '- Talen är inte justerade för ålder eller kön om inget annat anges. Ålder och kön förklarar en stor del av skillnaderna mellan grupperna.',
    '- Medborgarskap är inte födelseland. Fängelsestatistiken omfattar personer som inte bor i Sverige och inte finns i befolkningssiffrorna.',
    '- Studierna om våldtäkt gäller dömda, inte alla som begår brottet.',
    '- Brås studie från 2005 bygger på uppgifter som är över 20 år gamla.',
    '- Indelningen efter bakgrund skiljer sig mellan källorna, till exempel vad som räknas som utländsk bakgrund. Varje sida anger vilken indelning som används.',
    '- Siffrorna om att utsättas för brott bygger på en enkät till personer 16–84 år och gäller även brott som inte anmälts.',
    '- Vid dödligt våld saknas gärningspersoner i de fall som inte klarats upp, vilket är vanligast vid dödligt våld i kriminell miljö.',
    '- Statistiken över lagförda efter födelseår räknar bara den som var folkbokförd i Sverige vid 15 års ålder.',
    '- Delen om Danmark bygger på Danmarks Statistiks egna grupper, som inte är desamma som Brås. De danska siffrorna kan inte jämföras direkt med de svenska.',
    '- Delen om Finland räknar misstänkta för brott som polisen klarat upp, en gång per person och år, efter Statistikcentralens grupper. Talen i alla åldrar är inte justerade för ålder; jämförelsen efter ålder finns i kapitel 6.2.',
    '- Delen om Norge räknar siktade (personer som polisen eller åklagaren anser har begått ett lovbrott, inte domar), alla lovbrott, årligt genomsnitt 2021–2023, och jämför med övriga befolkningen, inte hela befolkningen.',
    '',
    '## Delar',
    '',
    `Sidan har ${parts.length} delar med diagram. Varje del är en egen sida:`,
    '',
    ...parts.map((p) => `- [${p.title.sv}](${absoluteUrl(p.path.sv)}): ${p.card.sv} Kapitel: ${partChapters(p, 'sv')}.`),
    '',
    '## Tabeller',
    '',
    ...sv.map(({ page, content }) => `- [${content.h1}](${absoluteUrl(page.mdPath)}): ${content.lead}`),
    '',
    '## English',
    '',
    'English versions of the same pages, with the same figures and caveats:',
    '',
    ...parts.map((p) => `- [${p.title.en}](${absoluteUrl(p.path.en)}): ${p.card.en} Chapters: ${partChapters(p, 'en')}.`),
    ...en.map(({ page, content }) => `- [${content.h1}](${absoluteUrl(page.mdPath)}): ${content.lead}`),
    '',
    '## Other languages',
    '',
    'The country parts are also translated into the country’s own language. The rest of the site is in Swedish and English.',
    '',
    ...parts.flatMap((p) =>
      LOCAL_LANGS.filter((l) => p.path[l] !== undefined).map((l) => `- [${p.title[l]}](${absoluteUrl(p.path[l] as string)}) (${LANG_NAME[l]}): ${p.card[l]}`),
    ),
    '',
    '## Optional',
    '',
    `- [Startsidan](${site.url}): nyckeltal och de ${parts.length} delarna.`,
    `- [Frågor och svar](${absoluteUrl(faqPath.sv)}): korta svar med källa och förbehåll på vanliga frågor, och begreppen invandrare, misstänkt, lagförd, överrisk och utländsk bakgrund.`,
    `- [Questions and answers, in English](${absoluteUrl(faqPath.en)})`,
    `- [Vad förklarar skillnaderna?](${absoluteUrl(explainPath.sv)}): siffror före och efter justering för ålder, kön, inkomst och utbildning, från Sverige, Danmark, Norge och Finland.`,
    `- [What explains the differences?, in English](${absoluteUrl(explainPath.en)})`,
    `- [Våldtäkt i Sverige](${absoluteUrl(rapePath.sv)}): dömda och misstänkta efter bakgrund och födelseområde, med jämförelsegrupper och förbehåll.`,
    `- [Rape in Sweden, in English](${absoluteUrl(rapePath.en)})`,
    `- [Metod och begrepp](${absoluteUrl(methodPath.sv)}): begrepp och alla källor.`,
    `- [Om sidan](${absoluteUrl(aboutPath.sv)}): vem som står bakom sidan, rättelser och besöksstatistik.`,
    `- [Method and terms, in English](${absoluteUrl(methodPath.en)})`,
    `- [About this site, in English](${absoluteUrl(aboutPath.en)})`,
    `- [Alla tabeller som webbsidor](${absoluteUrl('/data/')})`,
    `- [Beskrivning av alla CSV-filer och kolumner (Frictionless Data Package)](${absoluteUrl('/data/datapackage.json')})`,
    `- [All tables as web pages, in English](${absoluteUrl('/en/data/')})`,
  ];
  return plain(out.join('\n')) + '\n';
}
