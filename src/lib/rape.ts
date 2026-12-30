// The page on rape: every figure is already in chapters 1.1, 1.2 and 2.2. Nothing new is calculated except ratios
// between two rates in the same source. Every claim in the page's text and headlines is checked here, and the build
// stops if the data no longer supports it. Build time only.
import { buildKap1Data, buildKap1Spec, crimeById, type GroupId } from './chapters/kap1';
import { buildKap2Data, buildKap2Spec, crimeFor } from './chapters/kap2';
import { buildKap4 } from './chapters/kap4';
import { need } from './chapters/kap15';
import { loadOrigin, loadPopulation, loadRapeStudies, loadSuspectsByBackground, loadTableB6 } from './data';
import type { BaseLang as Lang } from './i18n';

/** Brå's crime type, in the file for 1.1 and the file for 1.2. */
const CRIME_ID = 'c12';
const CRIME = 'Våldtäkt (inkl. grov, inkl. försök)';

function check(ok: boolean, claim: string): void {
  if (!ok) throw new Error(`The page on rape no longer matches the data: ${claim}`);
}
const span = (v: number[]) => ({ min: Math.min(...v), max: Math.max(...v) });

export function buildRape(lang: Lang) {
  // Convicted: two register studies from Lund University.
  const studies = loadRapeStudies();
  const k4 = buildKap4(studies, loadPopulation(), lang);
  const row = (chart: string, id: string) => {
    const r = studies.find((x) => x.chart === chart && x.itemId === id);
    if (!r) throw new Error(`Page on rape: valdtakt_domda.csv has no ${chart}/${id}`);
    return r;
  };
  const earlier = { period: row('bakgrund', 'utr').period, utr: row('bakgrund', 'utr').pct, u2: row('bakgrund', 'u2').pct };
  const u2 = { convicted: row('kontroll', 'u2').pct, controls: need(row('kontroll', 'u2').pctControls, 'control share') };
  check(k4.utrConvicted > 2 * k4.utrControls, 'born abroad: more than twice the share of the control group');
  check(earlier.utr > 3 * k4.popForeignBorn, 'born abroad: more than three times their share of the population');
  check(u2.convicted > u2.controls && earlier.u2 > k4.popTwoForeignParents, 'children of two immigrants: a larger share than in both comparisons');

  // Suspected, year by year: Brå 2021:9, appendix 2.
  const suspects = loadSuspectsByBackground();
  const k1 = buildKap1Data(suspects);
  const crime = crimeById(k1, CRIME_ID);
  check(crime.name === CRIME, 'the crime type has the same name in both files');
  const rate = (g: GroupId, year: number) => need(crime.values[g][k1.years.indexOf(year)], `suspects ${g} ${year}`);
  const first = k1.years[0];
  const last = k1.years[k1.years.length - 1];
  check(k1.years.every((y) => rate('utr', y) >= 3 * rate('sv2', y)), 'born abroad: at least three times as often every year');
  check(k1.years.every((y) => rate('u2', y) > 2 * rate('sv2', y)), 'children of two immigrants: more than twice as often every year');
  check(k1.years.every((y) => (['sv2', 'sv1', 'u2', 'utr'] as const).every((g) => rate(g, y) < 1)), 'fewer than 1 in 1,000 in every group');
  check((['sv2', 'sv1', 'u2', 'utr'] as const).every((g) => rate(g, last) > rate(g, first)), 'higher in every group in the last year than in the first');

  // Suspected 2015–2018 by birth region, before and after adjustment: Brå 2021:9, appendix 1.
  const k2 = buildKap2Data(loadOrigin(), new Map(suspects.map((r) => [r.crimeOrder, r.depth])), loadTableB6());
  const regions = crimeFor(k2, 'region', CRIME);
  check(regions.name === CRIME, 'the crime type is in the file by birth region');
  const adjusted = regions.units.map((u) => ({ before: u.risk, after: need(u.riskAdj, `adjusted risk for ${u.label}`) }));
  const lower = adjusted.filter((r) => r.after < r.before).length;
  const above = adjusted.filter((r) => r.after > 1).length;
  check(lower > adjusted.length / 2 && above > adjusted.length / 2 && above < adjusted.length, 'most birth regions fall, and most stay above 1');

  return {
    k4,
    earlier,
    u2,
    first,
    last,
    rate,
    timeSpec: buildKap1Spec(k1, CRIME_ID, 'rate', lang),
    regionSpec: buildKap2Spec(k2, 'region', CRIME, 'risk', lang),
    regions: { count: adjusted.length, lower, above, before: span(adjusted.map((r) => r.before)), after: span(adjusted.map((r) => r.after)), refPer1000: regions.refPer1000 },
  };
}
