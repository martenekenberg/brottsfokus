// When the content of the front pages, part pages, Frågor och svar, Metod and Om sidan last changed. Build time only.
// The dates are recorded by `npm run pagedates`, which compares the text of the built pages. The table pages
// use the date their data changed instead (src/lib/dataDates.ts).
import recorded from './pageDates.json';

const dates = recorded as Record<string, { date: string; sha256: string }>;

/** ISO date for a path, e.g. "/misstankta/". Stops the build for a page without a recorded date. */
export function pageDate(path: string): string {
  const d = dates[path]?.date;
  if (!d) throw new Error(`No recorded date for the page ${path}. Add it to src/lib/pageDates.json as {"date": "YYYY-MM-DD", "sha256": ""}, then run: npm run pagedates`);
  return d;
}
