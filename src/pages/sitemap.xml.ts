import { absoluteUrl } from '../lib/site';
import { pageDate } from '../lib/pageDates';
import { tablePage, tablePages, tablesIndexPath } from '../lib/dataPages';
import { dataDate } from '../lib/dataDates';
import { tablePageContent } from '../lib/tablePageContent';
import { ALL_LANGS, HTML_LANG, localePath, type Lang, type Text } from '../lib/i18n';
import { pagePairs, parts } from '../lib/parts';
import { partChartImages } from '../lib/chartImages';

interface Entry {
  /** The page in each language it exists in: Swedish and English, and a country language for some part pages. */
  paths: Text;
  /** One date for every language, or the date each page's own content last changed. */
  date: string | ((path: string) => string);
}

// The front pages, part pages, Metod and Om sidan with the date their content last changed
// (src/lib/pageDates.ts), so a deploy that changes nothing on a page does not mark it as changed. Then the table
// index and one page per table in each language. Table pages change when their data changes.
// Each entry lists its other-language version, so search engines can offer the right one.
export function GET() {
  const entries: Entry[] = [
    { paths: { sv: localePath('sv', '/'), en: localePath('en', '/') }, date: pageDate },
    ...pagePairs.map((paths): Entry => ({ paths, date: pageDate })),
    { paths: { sv: tablesIndexPath('sv'), en: tablesIndexPath('en') }, date: dataDate() },
    ...tablePages.map((p): Entry => {
      const sv = tablePage(p.chapterId, 'sv');
      const en = tablePage(p.chapterId, 'en');
      return {
        paths: { sv: sv.path, en: en.path },
        date: dataDate(tablePageContent(p.chapterId, 'sv').dataFiles),
      };
    }),
  ];

  // The chart pictures on a part page, so image search can find them.
  const images = (path: string, lang: Lang) => {
    const p = parts.find((x) => x.path[lang] === path);
    return p ? partChartImages(p.id, lang).map((i) => `\n    <image:image><image:loc>${absoluteUrl(i)}</image:loc></image:image>`).join('') : '';
  };

  const urls = entries
    .map(({ paths, date }) => {
      const langs = ALL_LANGS.filter((l): l is Lang => paths[l] !== undefined);
      const links = langs
        .map((lang) => `    <xhtml:link rel="alternate" hreflang="${HTML_LANG[lang]}" href="${absoluteUrl(paths[lang] as string)}"/>`)
        .join('\n');
      return langs
        .map(
          (lang) =>
            `  <url>\n    <loc>${absoluteUrl(paths[lang] as string)}</loc>\n    <lastmod>${typeof date === 'string' ? date : date(paths[lang] as string)}</lastmod>\n${links}${images(paths[lang] as string, lang)}\n  </url>`,
        )
        .join('\n');
    })
    .join('\n');

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
