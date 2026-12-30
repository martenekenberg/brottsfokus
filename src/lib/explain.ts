// "Vad förklarar skillnaderna?": every figure the site's sources give both before and after taking age, sex,
// income, education or work into account. Nothing is adjusted here: each ratio is the source's own, or one rate
// divided by another in the same source. Every claim in the page's text and headlines is checked in this file,
// and the build stops if the data no longer supports it. Build time only.
import { round } from './calc';
import { buildKap12, indexAt, type Sex as DkSex } from './chapters/kap12';
import { buildKap13, fiRatio } from './chapters/kap13';
import { ageRatio, ageYear } from './chapters/kap14';
import { buildNo, catRow, need, ratioOf } from './chapters/kap15';
import { cell, cohorts, type Sex as CohortSex, type Table } from './chapters/kap9';
import { chapter, chapterHref } from './chapters';
import type { BarChartSpec } from './charts/bar';
import { loadBra2005, loadCohorts, loadDkIndex, loadFiSuspects, loadNoCharged, loadOrigin, type DkAdjustment, type DkIndexGroup } from './data';
import { formatTimes } from './format';
import { tr, type BaseLang as Lang } from './i18n';

function check(ok: boolean, claim: string): void {
  if (!ok) throw new Error(`"Vad förklarar skillnaderna?" no longer matches the data: ${claim}`);
}
const span = (vals: number[]) => ({ min: Math.min(...vals), max: Math.max(...vals) });
export type Span = ReturnType<typeof span>;

export function buildExplain() {
  // Sweden, Brå 2021:9: 15 birth regions, before and after age, sex, disposable income and education.
  const regions = loadOrigin()
    .filter((r) => r.view === 'region' && r.crimeOrder === 0 && r.unitId !== 'sv2')
    .map((r) => ({ unit: r.unit, before: r.risk, after: need(r.riskAdj, `adjusted risk for ${r.unit}`) }));
  const lower = regions.filter((r) => r.after < r.before).length;
  const above = regions.filter((r) => r.after > 1).length;
  check(lower > regions.length / 2 && above > regions.length / 2 && above < regions.length, 'most birth regions fall, and most stay above 1');

  // Sweden, Brå 2005:17: people born abroad and children of two immigrants, 1997–2001.
  const old = loadBra2005();
  const bra2005 = (group: 'utr' | 'u2', series: 'ostand' | 'stand') => {
    const r = old.find((x) => x.chart === 'overrisk' && x.groupId === group && x.series === series);
    if (!r) throw new Error(`Explain page: bra2005.csv has no ${group} ${series}`);
    return r.value;
  };

  // Sweden, Bäckman et al.: the authors' own risk ratios, for everyone and within the lowest-income families.
  const cohortRows = loadCohorts();
  const cohort = cohorts(cohortRows).at(-1) as string;
  const rr = (table: Table, sex: CohortSex, group: 'utrikesfodd' | 'andra_gen') => cell(cohortRows, table, sex, cohort, group).rr;
  for (const g of ['utrikesfodd', 'andra_gen'] as const) {
    check(rr('laginkomst', 'man', g) < rr('alla', 'man', g) && rr('laginkomst', 'man', g) > 1, 'low-income men: smaller but remaining');
    check(rr('alla', 'kvinna', g) > 1 && rr('laginkomst', 'kvinna', g) < 1, 'low-income women: convicted less often than the comparison group');
  }

  // Denmark: the index divided by 100 is "times the average for all men (or women)".
  for (const s of ['man', 'kvinna'] as const) {
    for (const g of ['utrikesfodd', 'andra_gen', 'native'] as const) {
      check(cell(cohortRows, 'laginkomst', s, cohort, g).pct > cell(cohortRows, 'alla', s, cohort, g).pct, 'a higher share in the lowest-income families in every group');
    }
  }
  const dkRows = buildKap12(loadDkIndex());
  // Age alone is in the latest report. Work, education and income are only in the one before, for an earlier year.
  const dkAge = (sex: DkSex, g: DkIndexGroup, a: 'ingen' | 'alder') => indexAt(dkRows, sex, g, a) / 100;
  const dk = (sex: DkSex, g: DkIndexGroup, a: DkAdjustment) => indexAt(dkRows, sex, g, a, 'alle', dkRows.socialYear) / 100;
  const further = ['alder_socio', 'alder_utb', 'alder_ink'] as const;
  const dkFurther = (sex: DkSex, g: DkIndexGroup) => span(further.map((a) => dk(sex, g, a)));
  for (const s of ['man', 'kvinnor'] as const) check(dkFurther(s, 'eftk_ikkevest').min >= 2, 'Danish descendants at least twice the average');
  for (const g of ['eftk_ikkevest', 'indv_ikkevest'] as const) {
    check(dk('man', g, 'alder') < dk('man', g, 'ingen') && further.every((a) => dk('man', g, a) < dk('man', g, 'alder')), 'each Danish adjustment lowers the index for men');
    check(dkAge('man', g, 'alder') < dkAge('man', g, 'ingen'), 'age lowers the Danish index for men in the latest year');
    check(dkFurther('man', g).min > 1, 'Danish men above the average with every adjustment');
  }

  check(dkFurther('man', 'eftk_ikkevest').min === dk('man', 'eftk_ikkevest', 'alder_utb'), 'family education makes the largest difference');
  check(round(dkFurther('man', 'indv_ikkevest').min, 1) === round(dkFurther('man', 'indv_ikkevest').max, 1), 'the three adjustments give the same rounded figure for immigrant men');

  // Norway: SSB's ratios to the rest of the population, all ages and men aged 15–24.
  const no = buildNo(loadNoCharged());
  const noRatio = (c: 'innvandrere' | 'norskfodte', m: 'all' | 'men15_24') => need(ratioOf(catRow(no, c), m), `Norway ${c} ${m}`);
  check(noRatio('norskfodte', 'men15_24') > noRatio('norskfodte', 'all'), 'Norway: larger among young men for children of immigrants');
  check(noRatio('innvandrere', 'men15_24') < noRatio('innvandrere', 'all'), 'Norway: smaller among young men for immigrants');

  // Finland: men with a foreign background born in Finland, all ages and at ages 18–29.
  const fi = buildKap13(loadFiSuspects());
  const fiYear = ageYear(fi);
  const fiAll = fiRatio(fi, fiYear, 'utl_fodd_fi', 'fi_fodd_fi', 'man');
  const fiYoung = span((['18-20', '21-24', '25-29'] as const).map((a) => ageRatio(fi, 'man', a, 'utl_fodd_fi')));
  check(round(fiYoung.min, 1) > 1, 'Finland: men aged 18–29 above the comparison group');

  return { regions, lower, above, before: span(regions.map((r) => r.before)), after: span(regions.map((r) => r.after)), bra2005, cohort, rr, dkYear: dkRows.year, dkAge, dkSocialYear: dkRows.socialYear, dk, dkFurther, noPeriod: no.period, noRatio, fiYear, fiAll, fiYoung };
}
export type Explain = ReturnType<typeof buildExplain>;

export interface OverviewRow {
  group: string;
  /** What is taken into account. */
  account: string;
  compared: string;
  before: string;
  after: string;
  href: string;
  num: string;
}

/** The table at the top: every before and after, grouped by country. */
export function overview(e: Explain, lang: Lang): { country: string; rows: OverviewRow[] }[] {
  const L = (sv: string, en: string) => tr(lang, sv, en);
  const x = (v: number) => formatTimes(round(v, 1), 1, lang);
  const range = (s: Span) => (round(s.min, 1) === round(s.max, 1) ? x(s.min) : `${x(s.min).replace('×', '')}–${x(s.max)}`);
  const link = (id: string) => ({ href: chapterHref(id, lang), num: chapter(id).num });
  const four = L('ålder, kön, inkomst och utbildning', 'age, sex, income and education');
  const sv2 = L('två inrikesfödda föräldrar', 'two Swedish-born parents');
  const lowIncome = L('bara familjerna med lägst inkomster', 'only the lowest-income families');
  const sv1 = L('minst en inrikesfödd förälder', 'at least one Swedish-born parent');
  const parents2 = L('Barn till två invandrare', 'Children of two immigrants');
  const abroad = L('Utrikesfödda', 'Born abroad');
  const dkDesc = L('Män, barn till invandrare från icke-västliga länder', 'Men, descendants of immigrants from non-Western countries');
  const dkImm = L('Män, invandrare från icke-västliga länder', 'Men, immigrants from non-Western countries');
  const allMen = L('alla män 15–79 år', 'all men aged 15–79');
  const age = L('ålder', 'age');
  const agePlus = L('ålder och en sak till: eget arbete, familjens utbildning eller familjens inkomst', 'age and one more: own employment, family education or family income');
  const rest = L('övriga befolkningen', 'the rest of the population');
  const young = L('ålder och kön, genom att bara jämföra män 15–24 år', 'age and sex, by comparing only men aged 15–24');
  return [
    {
      country: L('Sverige', 'Sweden'),
      rows: [
        { group: L(`Utrikesfödda, ${e.regions.length} födelseområden, misstänkta 2015–2018`, `Born abroad, ${e.regions.length} birth regions, suspects 2015–2018`), account: four, compared: sv2, before: range(e.before), after: range(e.after), ...link('kap2') },
        { group: L(`${abroad}, misstänkta 1997–2001`, `${abroad}, suspects 1997–2001`), account: four, compared: sv2, before: x(e.bra2005('utr', 'ostand')), after: x(e.bra2005('utr', 'stand')), ...link('kap5') },
        { group: L(`${parents2}, misstänkta 1997–2001`, `${parents2}, suspects 1997–2001`), account: four, compared: sv2, before: x(e.bra2005('u2', 'ostand')), after: x(e.bra2005('u2', 'stand')), ...link('kap5') },
        { group: L(`Utrikesfödda män födda ${e.cohort}, lagförda före 25`, `Men born abroad in ${e.cohort}, convicted before 25`), account: lowIncome, compared: sv1, before: x(e.rr('alla', 'man', 'utrikesfodd')), after: x(e.rr('laginkomst', 'man', 'utrikesfodd')), ...link('kap9') },
        { group: L(`Män, barn till två invandrare, födda ${e.cohort}, lagförda före 25`, `Men, children of two immigrants, born ${e.cohort}, convicted before 25`), account: lowIncome, compared: sv1, before: x(e.rr('alla', 'man', 'andra_gen')), after: x(e.rr('laginkomst', 'man', 'andra_gen')), ...link('kap9') },
      ],
    },
    {
      country: L('Danmark', 'Denmark'),
      rows: (['eftk_ikkevest', 'indv_ikkevest'] as const).flatMap((g) => {
        const base = (year: number) => ({ group: `${g === 'eftk_ikkevest' ? dkDesc : dkImm}, ${L('lagförda', 'convicted')} ${year}`, compared: allMen, ...link('kap12') });
        return [
          { ...base(e.dkYear), account: age, before: x(e.dkAge('man', g, 'ingen')), after: x(e.dkAge('man', g, 'alder')) },
          { ...base(e.dkSocialYear), account: agePlus, before: x(e.dk('man', g, 'ingen')), after: range(e.dkFurther('man', g)) },
        ];
      }),
    },
    {
      country: L('Norge', 'Norway'),
      rows: (['innvandrere', 'norskfodte'] as const).map((c) => ({
        group: `${c === 'innvandrere' ? L('Invandrare', 'Immigrants') : L('Barn till två invandrare, födda i Norge', 'Norwegian-born to immigrant parents')}, ${L('misstänkta (siktade)', 'charged')} ${e.noPeriod}`,
        account: young,
        compared: rest,
        before: x(e.noRatio(c, 'all')),
        after: x(e.noRatio(c, 'men15_24')),
        ...link('kap15'),
      })),
    },
    {
      country: 'Finland',
      rows: [
        {
          group: L(`Män med utländsk bakgrund födda i Finland, misstänkta ${e.fiYear}`, `Men with a foreign background born in Finland, suspects ${e.fiYear}`),
          account: L('ålder, genom att jämföra i tre åldersgrupper 18–29 år', 'age, by comparing within three age groups, 18–29'),
          compared: L('män med finländsk bakgrund', 'men with a Finnish background'),
          before: x(e.fiAll),
          after: range(e.fiYoung),
          ...link('kap14'),
        },
      ],
    },
  ];
}

/** Bars for one group each: blue before, orange after. A dashed line marks the comparison group. */
export function beforeAfterSpec(lang: Lang, groups: { label: string; bars: { label: string; value: number; after: boolean }[] }[], ref: string, what: string): BarChartSpec {
  const t = (v: number) => formatTimes(v, 1, lang);
  return {
    lang,
    format: 'x1',
    ref: { value: 1, label: ref },
    groups: groups.map((g) => ({ label: g.label, bars: g.bars.map((b) => ({ label: b.label, value: b.value, kind: b.after ? ('second' as const) : ('focus' as const) })) })),
    ariaLabel: `${tr(lang, 'Stapeldiagram. ', 'Bar chart. ')}${what} ${groups.map((g) => `${g.label}: ${g.bars.map((b) => `${b.label} ${t(b.value)}`).join(', ')}`).join('. ')}.`,
  };
}
