// Records when the content of each page last changed, in src/lib/pageDates.json.
// The sitemap and the structured data use these dates, so a deploy that leaves a page as it was does not tell
// search engines that it changed.
// Run with: npm run pagedates (after changing copy, charts or data). It builds the site first and reads the
// built pages: title, description, headings, text and chart labels, without the menu, the footer and the
// "Uppdaterad" dates, which follow the build. A page whose content is unchanged keeps its date.
// Commit the result, then the next build uses it.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'src/lib/pageDates.json';
type Entry = { date: string; sha256: string };
const old: Record<string, Entry> = JSON.parse(readFileSync(OUT, 'utf-8'));
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm' }).format(new Date());

/** The text a reader or a search engine sees on the page. */
function content(html: string): string {
  const head = [/<title>.*?<\/title>/s, /<meta name="description"[^>]*>/].map((re) => html.match(re)?.[0] ?? '').join(' ');
  const body = html
    .slice(html.indexOf('<body'))
    .replace(/<(script|style|nav|footer)\b.*?<\/\1>/gs, ' ')
    .replace(/<[^>]+>/g, ' ');
  return `${head} ${body}`
    .replace(/(Uppdaterad|Updated) \p{L}+ \d{4}/gu, '')
    .replace(/(Senast uppdaterad|Last updated) \d+ \p{L}+ \d{4}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const out: Record<string, Entry> = {};
for (const [path, entry] of Object.entries(old)) {
  const file = join('dist', path, 'index.html');
  if (!existsSync(file)) throw new Error(`${file} is missing. Remove ${path} from ${OUT} if the page is gone.`);
  const sha256 = createHash('sha256').update(content(readFileSync(file, 'utf-8'))).digest('hex');
  out[path] = entry.sha256 === sha256 ? entry : { date: today, sha256 };
  if (out[path] !== entry) console.log(`${path}: ${out[path].date}`);
}
writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
console.log(`${OUT} written (${Object.keys(out).length} pages)`);
