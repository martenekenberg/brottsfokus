// Finds out whether the chart pictures in public/bilder/ still match the pages. Used by astro.config.mjs after
// every build, and by scripts/chart-images.cjs, which draws the pictures and records what they were drawn from.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const RECORD = 'src/lib/chartImages.json';

/** What the pictures on a page are drawn from: its charts, headlines, notes, sources and years. */
export function pictureHash(html) {
  const main = html
    .slice(html.indexOf('<main'), html.indexOf('</main>'))
    .replace(/<(script|style|nav)\b.*?<\/\1>/gs, '')
    .replace(/ data-astro-[\w-]+(="[^"]*")?/g, '')
    .replace(/\s+/g, ' ');
  return createHash('sha256').update(main).digest('hex');
}

/** Problems that would put an outdated or missing picture on the site. */
export function pictureProblems(dist) {
  const problems = [];
  for (const [path, sha] of Object.entries(JSON.parse(readFileSync(RECORD, 'utf-8')))) {
    const html = readFileSync(join(dist, path, 'index.html'), 'utf-8');
    if (pictureHash(html) !== sha) problems.push(`${path} has changed since its chart pictures were drawn`);
    for (const [, file] of html.matchAll(/(\/bilder\/[^"]+\.png)/g)) if (!existsSync(join(dist, file))) problems.push(`${path}: ${file} is missing`);
  }
  return problems;
}
