// Chapter 5.2: Danmarks Statistik's crime index, unadjusted and adjusted for age and other factors
// (Indvandrere i Danmark). The latest year comes from the 2026 edition, which adjusts for age only. The figures that
// also take work, education or income into account are for 2024, from the 2025 edition. The average for all men, or all women, aged 15–79 is 100.
// Shared by the charts, the table page and the number checklist.
import type { DkAdjustment, DkIndexGroup, DkIndexOffence, DkIndexRow } from '../data';
import type { BarChartSpec, BarKind } from '../charts/bar';
import { formatNumber } from '../format';
import { pick, tr, type BaseLang, type Lang, type Text } from '../i18n';
import type { DataTable } from '../tables';
import { DK_CSV, DK_STYLE } from './kap11';
export type Sex = 'man' | 'kvinnor';

/** Shown order, as in chapter 5.1. */
export const INDEX_ORDER: DkIndexGroup[] = ['eftk_ikkevest', 'indv_ikkevest', 'eftk_vest', 'indv_vest', 'dansk'];
export const ADJ_ORDER: DkAdjustment[] = ['ingen', 'alder', 'alder_socio', 'alder_utb', 'alder_ink'];
/** The adjustments in the latest report. */
export const AGE_ORDER: DkAdjustment[] = ['ingen', 'alder'];
export const OFFENCE_ORDER: DkIndexOffence[] = ['alle', 'straffelov', 'vold', 'ejendom', 'faerdsel', 'saerlove'];

export const ADJ_LABEL: Record<DkAdjustment, Text> = {
  ingen: { sv: 'Inte justerat', en: 'Not adjusted', da: 'Ikke justeret' },
  alder: { sv: 'Ålder', en: 'Age', da: 'Alder' },
  alder_socio: { sv: 'Ålder och egen sysselsättning', en: 'Age and own employment status', da: 'Alder og egen beskæftigelse' },
  alder_utb: { sv: 'Ålder och familjens utbildning', en: 'Age and family education', da: 'Alder og familiens uddannelse' },
  alder_ink: { sv: 'Ålder och familjens inkomst', en: 'Age and family income', da: 'Alder og familiens indkomst' },
};
export const ADJ_KIND: Record<DkAdjustment, BarKind> = {
  ingen: 'second',
  alder: 'focus',
  alder_socio: 'focusMid',
  alder_utb: 'focusLight',
  alder_ink: 'focusPale',
};
const ADJ_CSV: Record<DkAdjustment, Record<BaseLang, string>> = {
  ingen: { sv: 'ej_justerat', en: 'not_adjusted' },
  alder: { sv: 'alder', en: 'age' },
  alder_socio: { sv: 'alder_sysselsattning', en: 'age_employment' },
  alder_utb: { sv: 'alder_familjens_utbildning', en: 'age_family_education' },
  alder_ink: { sv: 'alder_familjens_inkomst', en: 'age_family_income' },
};
export const OFFENCE_LABEL: Record<DkIndexOffence, Text> = {
  alle: { sv: 'Alla lagföringar', en: 'All convictions' },
  straffelov: { sv: 'Strafflagen', en: 'Criminal code' },
  vold: { sv: 'Våldsbrott', en: 'Crimes of violence' },
  ejendom: { sv: 'Egendomsbrott', en: 'Property crimes' },
  faerdsel: { sv: 'Trafikbrott', en: 'Traffic offences' },
  saerlove: { sv: 'Särskilda lagar', en: 'Special laws' },
};
const OFFENCE_CSV: Record<DkIndexOffence, Record<BaseLang, string>> = {
  alle: { sv: 'alla', en: 'all' },
  straffelov: { sv: 'strafflagen', en: 'criminal_code' },
  vold: { sv: 'vald', en: 'violence' },
  ejendom: { sv: 'egendom', en: 'property' },
  faerdsel: { sv: 'trafik', en: 'traffic' },
  saerlove: { sv: 'sarskilda_lagar', en: 'special_laws' },
};
export const SEX_LABEL: Record<Sex, Text> = { man: { sv: 'Män', en: 'Men' }, kvinnor: { sv: 'Kvinnor', en: 'Women' } };

export interface Kap12 {
  /** The latest year: unadjusted and adjusted for age. */
  year: number;
  /** The latest year with age and one more factor taken into account. */
  socialYear: number;
  rows: DkIndexRow[];
}

export function buildKap12(rows: DkIndexRow[]): Kap12 {
  const last = (rs: DkIndexRow[]) => Math.max(...rs.map((r) => r.year));
  return { year: last(rows), socialYear: last(rows.filter((r) => r.adjustment === 'alder_socio')), rows };
}

/** One index value for a year, the latest unless stated, or null where Danmarks Statistik prints "..". */
export function indexValue(k: Kap12, sex: Sex, group: DkIndexGroup, adjustment: DkAdjustment, offence: DkIndexOffence = 'alle', year = k.year): number | null {
  const r = k.rows.find((x) => x.year === year && x.sex === sex && x.group === group && x.adjustment === adjustment && x.offence === offence);
  if (!r) throw new Error(`Chapter 5.2: no index for ${year}, ${sex}, ${group}, ${adjustment}, ${offence}`);
  return r.index;
}

/** Same, for values the page text relies on: stops the build if the value is missing. */
export function indexAt(k: Kap12, sex: Sex, group: DkIndexGroup, adjustment: DkAdjustment, offence: DkIndexOffence = 'alle', year = k.year): number {
  const v = indexValue(k, sex, group, adjustment, offence, year);
  if (v === null) throw new Error(`Chapter 5.2: index missing for ${year}, ${sex}, ${group}, ${adjustment}, ${offence}`);
  return v;
}

/** The page of the report a value is printed on, for the source line and the checklist. */
export function pageOf(k: Kap12, table: DkIndexRow['table'], year = k.year): number {
  const r = k.rows.find((x) => x.year === year && x.table === table);
  if (!r) throw new Error(`Chapter 5.2: no rows for ${year} from table ${table}`);
  return r.page;
}

export function groupLabel(g: DkIndexGroup, lang: Lang): string {
  return pick(DK_STYLE[g].label, lang);
}

/**
 * Grouped bars: one group per origin, one bar per adjustment, a dashed line at 100. "age" is the latest year,
 * unadjusted and adjusted for age; "social" is the latest year with work, education and income.
 */
export function buildKap12Spec(k: Kap12, sex: Sex, lang: Lang, set: 'age' | 'social' = 'age'): BarChartSpec {
  const social = set === 'social';
  const year = social ? k.socialYear : k.year;
  const v = (g: DkIndexGroup, a: DkAdjustment) => indexAt(k, sex, g, a, 'alle', year);
  const man = sex === 'man';
  const n = (x: number) => formatNumber(x, 0, lang);
  return {
    lang,
    format: 'int',
    hideBarLabels: true,
    ref: { value: 100, label: man ? tr(lang, 'Alla män = 100', 'All men = 100', { da: 'Alle mænd = 100' }) : tr(lang, 'Alla kvinnor = 100', 'All women = 100', { da: 'Alle kvinder = 100' }) },
    groups: INDEX_ORDER.map((g) => ({
      label: groupLabel(g, lang),
      bars: (social ? ADJ_ORDER : AGE_ORDER).map((a) => ({ label: pick(ADJ_LABEL[a], lang), value: v(g, a), kind: ADJ_KIND[a] })),
    })),
    ariaLabel: tr(
      lang,
      `Stapeldiagram. Danmarks Statistiks kriminalitetsindex för ${man ? 'män' : 'kvinnor'} ${year}, där alla ${man ? 'män' : 'kvinnor'} 15–79 år är 100, efter ursprung, utan justering och justerat för ålder${social ? ' och andra förhållanden' : ''}. ` +
        `Barn till invandrare från icke-västliga länder: ${n(v('eftk_ikkevest', 'ingen'))} utan justering och ${n(v('eftk_ikkevest', 'alder'))} justerat för ålder.`,
      `Bar chart. Danmarks Statistik’s crime index for ${man ? 'men' : 'women'}, ${year}, where all ${man ? 'men' : 'women'} aged 15–79 are 100, by origin, unadjusted and adjusted for age${social ? ' and other factors' : ''}. ` +
        `Descendants of immigrants from non-Western countries: ${n(v('eftk_ikkevest', 'ingen'))} unadjusted and ${n(v('eftk_ikkevest', 'alder'))} adjusted for age.`,
      {
        da:
          `Søjlediagram. Danmarks Statistiks kriminalitetsindeks for ${man ? 'mænd' : 'kvinder'} i ${year}, hvor alle ${man ? 'mænd' : 'kvinder'} 15–79 år er 100, efter herkomst, ikke justeret og justeret for alder${social ? ' og andre forhold' : ''}. ` +
          `Efterkommere fra ikke-vestlige lande: ${n(v('eftk_ikkevest', 'ingen'))} ikke justeret og ${n(v('eftk_ikkevest', 'alder'))} justeret for alder.`,
      },
    ),
  };
}

/** The tables on the chapter 5.2 table page: one row per group, the same values as the charts. */
export function kap12Tables(k: Kap12, lang: BaseLang): DataTable[] {
  const T = (sv: string, en: string) => tr(lang, sv, en);
  const sexCsv = (s: Sex) => T(s === 'man' ? 'man' : 'kvinnor', s === 'man' ? 'men' : 'women');
  const adjTable = (s: Sex, year: number, order: DkAdjustment[]): DataTable => ({
    id: `kap12-justering-${year}-${s}`,
    caption: T(
      `Kriminalitetsindex för ${s === 'man' ? 'män' : 'kvinnor'} ${year}, alla lagföringar, utan justering och justerat för ${order === AGE_ORDER ? 'ålder' : 'olika förhållanden'}. Alla ${s === 'man' ? 'män' : 'kvinnor'} 15–79 år = 100.`,
      `Crime index for ${s === 'man' ? 'men' : 'women'}, ${year}, all convictions, unadjusted and adjusted for ${order === AGE_ORDER ? 'age' : 'different factors'}. All ${s === 'man' ? 'men' : 'women'} aged 15–79 = 100.`,
    ),
    rowLabel: T('Grupp', 'Group'),
    rowCsv: T('grupp', 'group'),
    columns: order.map((a) => ({ kind: 'number' as const, label: ADJ_LABEL[a][lang], csv: `${sexCsv(s)}_${year}_${ADJ_CSV[a][lang]}`, decimals: 0 })),
    rows: INDEX_ORDER.map((g) => ({ key: DK_CSV[g][lang], cells: order.map((a) => indexValue(k, s, g, a, 'alle', year)) })),
  });
  const offenceTable = (s: Sex): DataTable => ({
    id: `kap12-brott-${s}`,
    caption: T(
      `Kriminalitetsindex för ${s === 'man' ? 'män' : 'kvinnor'} ${k.year} efter typ av brott, justerat för ålder. Alla ${s === 'man' ? 'män' : 'kvinnor'} 15–79 år = 100.`,
      `Crime index for ${s === 'man' ? 'men' : 'women'}, ${k.year}, by type of offence, adjusted for age. All ${s === 'man' ? 'men' : 'women'} aged 15–79 = 100.`,
    ),
    rowLabel: T('Grupp', 'Group'),
    rowCsv: T('grupp', 'group'),
    columns: OFFENCE_ORDER.filter((o) => o !== 'alle').map((o) => ({
      kind: 'number' as const,
      label: OFFENCE_LABEL[o][lang],
      csv: `${sexCsv(s)}_${k.year}_${T('alder', 'age')}_${OFFENCE_CSV[o][lang]}`,
      decimals: 0,
    })),
    rows: INDEX_ORDER.map((g) => ({
      key: DK_CSV[g][lang],
      cells: OFFENCE_ORDER.filter((o) => o !== 'alle').map((o) => indexValue(k, s, g, 'alder', o)),
    })),
  });
  return [
    adjTable('man', k.year, AGE_ORDER),
    adjTable('kvinnor', k.year, AGE_ORDER),
    offenceTable('man'),
    offenceTable('kvinnor'),
    adjTable('man', k.socialYear, ADJ_ORDER),
    adjTable('kvinnor', k.socialYear, ADJ_ORDER),
  ];
}

/** Column names and descriptions for the data dictionary, in the CSV's order. */
export function kap12DictionaryColumns(k: Pick<Kap12, 'year' | 'socialYear'>): { name: Text; description: Text }[] {
  const out: { name: Text; description: Text }[] = [];
  const adjustments = (year: number, order: DkAdjustment[]) => {
    for (const s of ['man', 'kvinnor'] as Sex[]) {
      for (const a of order) {
        out.push({
          name: { sv: `${s === 'man' ? 'man' : 'kvinnor'}_${year}_${ADJ_CSV[a].sv}`, en: `${s === 'man' ? 'men' : 'women'}_${year}_${ADJ_CSV[a].en}` },
          description: {
            sv: `Kriminalitetsindex för ${s === 'man' ? 'män' : 'kvinnor'} ${year}, alla lagföringar, ${a === 'ingen' ? 'inte justerat' : `justerat för ${ADJ_LABEL[a].sv.toLowerCase()}`}. Alla ${s === 'man' ? 'män' : 'kvinnor'} 15–79 år = 100.`,
            en: `Crime index for ${s === 'man' ? 'men' : 'women'}, ${year}, all convictions, ${a === 'ingen' ? 'not adjusted' : `adjusted for ${ADJ_LABEL[a].en.toLowerCase()}`}. All ${s === 'man' ? 'men' : 'women'} aged 15–79 = 100.`,
          },
        });
      }
    }
  };
  adjustments(k.year, AGE_ORDER);
  for (const s of ['man', 'kvinnor'] as Sex[]) {
    for (const o of OFFENCE_ORDER.filter((x) => x !== 'alle')) {
      out.push({
        name: { sv: `${s === 'man' ? 'man' : 'kvinnor'}_${k.year}_alder_${OFFENCE_CSV[o].sv}`, en: `${s === 'man' ? 'men' : 'women'}_${k.year}_age_${OFFENCE_CSV[o].en}` },
        description: {
          sv: `Kriminalitetsindex för ${s === 'man' ? 'män' : 'kvinnor'} ${k.year}, ${OFFENCE_LABEL[o].sv.toLowerCase()}, justerat för ålder. Tomt där Danmarks Statistik inte anger något värde (färre än tio lagförda).`,
          en: `Crime index for ${s === 'man' ? 'men' : 'women'}, ${k.year}, ${OFFENCE_LABEL[o].en.toLowerCase()}, adjusted for age. Empty where Danmarks Statistik gives no value (fewer than ten convicted).`,
        },
      });
    }
  }
  adjustments(k.socialYear, ADJ_ORDER);
  return out;
}
