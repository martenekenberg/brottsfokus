// Build-time CSV loading. Runs in Node during `astro build`, never in the browser.
import { shareWithoutPctFromCounts } from './calc';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { csvParse } from 'd3';

const DATA_DIR = join(process.cwd(), 'data');

/** Reads a CSV and fails the build if a column the code relies on is missing. */
function readCsv(file: string, columns: string[]): Record<string, string>[] {
  const text = readFileSync(join(DATA_DIR, file), 'utf-8').replace(/^\uFEFF/, '');
  const rows = csvParse(text);
  const missing = columns.filter((c) => !rows.columns.includes(c));
  if (missing.length) throw new Error(`${file}: missing column(s) ${missing.join(', ')}`);
  return rows as unknown as Record<string, string>[];
}

/** A cell that must be one of a fixed set of codes. A typo fails the build instead of dropping the row. */
function oneOf<T extends string>(cell: string | undefined, allowed: readonly T[], what: string): T {
  if (!allowed.includes(cell as T)) throw new Error(`${what}: unexpected value "${cell}" (expected ${allowed.join(', ')})`);
  return cell as T;
}

/** Fails the build if two rows describe the same thing, so one never silently replaces the other. */
function unique<T>(rows: T[], key: (row: T) => string, file: string): T[] {
  const seen = new Set<string>();
  for (const r of rows) {
    const k = key(r);
    if (seen.has(k)) throw new Error(`${file}: duplicate row for ${k}`);
    seen.add(k);
  }
  return rows;
}

/** Empty cell means "no value". It is never turned into 0. */
export function num(cell: string | undefined): number | null {
  if (cell === undefined) return null;
  const trimmed = cell.trim();
  if (trimmed === '') return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || !/^-?\d+(\.\d+)?$/.test(trimmed)) throw new Error(`Not a number: "${cell}"`);
  return value;
}

function required(cell: string | undefined, what: string): number {
  const value = num(cell);
  if (value === null) throw new Error(`Missing ${what}`);
  return value;
}

// ---------- intagna_medborgarskap.csv (chapter 3) ----------

export interface PrisonRow {
  year: number;
  population: 'nyintagna' | '1okt';
  group: 'totalt' | 'man' | 'kvinnor';
  /** Brå's stated share, or for years with only counts, computed from them (see `shareComputed`). */
  shareWithoutPct: number | null;
  /** True if the share is computed from `personsWithout` / `persons` (shareWithoutPctFromCounts). */
  shareComputed: boolean;
  persons: number | null;
  /** Number without Swedish citizenship (Brå table 8), where the share is not stated. */
  personsWithout: number | null;
  source: string;
  sourceUrl: string;
}

export function loadPrison(): PrisonRow[] {
  const file = 'intagna_medborgarskap.csv';
  const rows = readCsv(file, ['year', 'population', 'group', 'share_without_pct', 'persons', 'persons_without', 'source', 'source_url']).map((r) => {
    const stated = num(r.share_without_pct);
    const persons = num(r.persons);
    const personsWithout = num(r.persons_without);
    const computed = persons !== null && personsWithout !== null ? shareWithoutPctFromCounts(personsWithout, persons) : null;
    if (stated !== null && computed !== null && stated !== computed) {
      throw new Error(`${file} ${r.year} ${r.population} ${r.group}: stated share ${stated} does not match the counts (${computed})`);
    }
    return {
      year: required(r.year, 'year'),
      population: oneOf(r.population, ['nyintagna', '1okt'] as const, `${file} population`),
      group: oneOf(r.group, ['totalt', 'man', 'kvinnor'] as const, `${file} group`),
      shareWithoutPct: stated ?? computed,
      shareComputed: stated === null && computed !== null,
      persons,
      personsWithout,
      source: r.source,
      sourceUrl: r.source_url,
    };
  });
  return unique(rows, (r) => `${r.year}/${r.population}/${r.group}`, file);
}

// ---------- scb_befolkning.csv (chapters 3, 4) ----------

export interface PopulationRow {
  year: number;
  folkmangd: number;
  utrikesFodda: number | null;
  utlandskBakgrund: number | null;
  utlandskaMedborgare: number | null;
  source: string;
}

export function loadPopulation(): PopulationRow[] {
  const file = 'scb_befolkning.csv';
  const rows = readCsv(file, ['year', 'folkmangd', 'utrikes_fodda', 'utlandsk_bakgrund', 'utlandska_medborgare', 'source']).map((r) => ({
    year: required(r.year, 'year'),
    folkmangd: required(r.folkmangd, 'folkmangd'),
    utrikesFodda: num(r.utrikes_fodda),
    utlandskBakgrund: num(r.utlandsk_bakgrund),
    utlandskaMedborgare: num(r.utlandska_medborgare),
    source: r.source,
  }));
  return unique(rows, (r) => String(r.year), file);
}

// ---------- misstankta_bakgrund_2007_2018.csv (chapter 1, key figures) ----------

export interface SuspectsRow {
  year: number;
  crimeId: string;
  crime: string;
  depth: number;
  crimeOrder: number;
  group: 'sv2' | 'sv1' | 'u2' | 'utr' | 'tot';
  groupName: string;
  groupOrder: number;
  per1000: number | null;
}

export function loadSuspectsByBackground(): SuspectsRow[] {
  const file = 'misstankta_bakgrund_2007_2018.csv';
  const rows = readCsv(file, ['year', 'crime_id', 'crime_sv', 'depth', 'crime_order', 'group', 'group_sv', 'group_order', 'per1000']).map((r) => ({
    year: required(r.year, 'year'),
    crimeId: r.crime_id,
    crime: r.crime_sv,
    depth: required(r.depth, 'depth'),
    crimeOrder: required(r.crime_order, 'crime_order'),
    group: oneOf(r.group, ['sv2', 'sv1', 'u2', 'utr', 'tot'] as const, `${file} group`),
    groupName: r.group_sv,
    groupOrder: required(r.group_order, 'group_order'),
    per1000: num(r.per1000),
  }));
  return unique(rows, (r) => `${r.year}/${r.crimeId}/${r.group}`, file);
}

// ---------- misstankta_ursprung_2015_2018.csv (chapter 2) ----------

export interface OriginRow {
  /** region = birth region, land = birth country, moder = Swedish-born with two
   *  foreign-born parents, by the mother's birth region. */
  view: 'region' | 'land' | 'moder';
  unitId: string;
  unit: string;
  region: string;
  crime: string;
  crimeOrder: number;
  /** Size of the group (country view only). */
  n: number | null;
  per1000: number;
  risk: number;
  /** Risk standardised for age, sex, disposable income and education (not in the moder view). */
  riskAdj: number | null;
}

export function loadOrigin(): OriginRow[] {
  const file = 'misstankta_ursprung_2015_2018.csv';
  const rows = readCsv(file, ['view', 'unit_id', 'unit', 'region', 'crime', 'crime_order', 'n', 'per1000', 'risk', 'risk_adj']).map((r) => ({
    view: oneOf(r.view, ['region', 'land', 'moder'] as const, `${file} view`),
    unitId: r.unit_id,
    unit: r.unit,
    region: r.region,
    crime: r.crime,
    crimeOrder: required(r.crime_order, 'crime_order'),
    n: num(r.n),
    per1000: required(r.per1000, 'per1000'),
    risk: required(r.risk, 'risk'),
    riskAdj: num(r.risk_adj),
  }));
  return unique(rows, (r) => `${r.view}/${r.unitId}/${r.crime}`, file);
}

// ---------- valdtakt_domda.csv (chapter 4) ----------

export interface RapeStudyRow {
  chart: 'bakgrund' | 'region' | 'kontroll' | 'ovrigt';
  itemId: string;
  item: string;
  period: string;
  n: number | null;
  pct: number;
  pctControls: number | null;
  note: string;
}

export function loadRapeStudies(): RapeStudyRow[] {
  const file = 'valdtakt_domda.csv';
  const rows = readCsv(file, ['chart', 'item_id', 'item', 'period', 'n', 'pct', 'pct_controls', 'note']).map((r) => ({
    chart: oneOf(r.chart, ['bakgrund', 'region', 'kontroll', 'ovrigt'] as const, `${file} chart`),
    itemId: r.item_id,
    item: r.item,
    period: r.period,
    n: num(r.n),
    pct: required(r.pct, 'pct'),
    pctControls: num(r.pct_controls),
    note: r.note,
  }));
  return unique(rows, (r) => `${r.chart}/${r.itemId}`, file);
}

// ---------- bra2005.csv (chapter 5) ----------

export interface Bra2005Row {
  chart: string;
  groupId: string;
  group: string;
  series: string;
  value: number;
  sourceTable: string;
}

export function loadBra2005(): Bra2005Row[] {
  const file = 'bra2005.csv';
  const rows = readCsv(file, ['chart', 'group_id', 'group', 'series', 'value', 'source_table']).map((r) => ({
    chart: r.chart,
    groupId: r.group_id,
    group: r.group,
    series: r.series,
    value: required(r.value, 'value'),
    sourceTable: r.source_table,
  }));
  return unique(rows, (r) => `${r.chart}/${r.groupId}/${r.series}`, file);
}

// ---------- bra2021_tabell_b6.csv (chapter 2 population shares, key figures) ----------
// Copied from Brå 2021:9 appendix 1, table B6 (brott totalt, 2015–2018).

export interface B6Row {
  view: 'bakgrund' | 'region' | 'moder';
  unit: string;
  populationN: number;
  populationPct: number;
  suspectsN: number;
  suspectsPct: number;
  overrepresentation: number;
  pctSuspected: number;
  risk: number;
}

export function loadTableB6(): B6Row[] {
  const file = 'bra2021_tabell_b6.csv';
  const cols = ['view', 'unit', 'population_n', 'population_pct', 'suspects_n', 'suspects_pct', 'overrepresentation', 'pct_suspected', 'risk'];
  const rows = readCsv(file, cols).map((r) => ({
    view: oneOf(r.view, ['bakgrund', 'region', 'moder'] as const, `${file} view`),
    unit: r.unit,
    populationN: required(r.population_n, 'population_n'),
    populationPct: required(r.population_pct, 'population_pct'),
    suspectsN: required(r.suspects_n, 'suspects_n'),
    suspectsPct: required(r.suspects_pct, 'suspects_pct'),
    overrepresentation: required(r.overrepresentation, 'overrepresentation'),
    pctSuspected: required(r.pct_suspected, 'pct_suspected'),
    risk: required(r.risk, 'risk'),
  }));
  return unique(rows, (r) => `${r.view}/${r.unit}`, file);
}

// ---------- bra2021_brottsmisstankar.csv (chapter 1, second chart) ----------
// Copied from Brå 2021:9 appendix 3, tables D1 (number of registered suspicions) and D2 (share, %).
// Every suspicion is counted, not every person, including suspicions against people not registered in Sweden.

export const SUSPICION_GROUPS = ['sv2', 'sv1', 'u2', 'utr', 'ej'] as const;
export type SuspicionGroup = (typeof SUSPICION_GROUPS)[number];

export interface SuspicionRow {
  year: number;
  groupId: SuspicionGroup;
  group: string;
  suspicions: number;
  /** Brå's own share in table D2, kept to check the share calculated from the counts. */
  pctBra: number;
}

export function loadSuspicionShares(): SuspicionRow[] {
  const file = 'bra2021_brottsmisstankar.csv';
  const rows = readCsv(file, ['year', 'group_id', 'group', 'suspicions', 'pct_bra', 'source']).map((r) => ({
    year: required(r.year, 'year'),
    groupId: oneOf(r.group_id, SUSPICION_GROUPS, `${file} group_id`),
    group: r.group,
    suspicions: required(r.suspicions, 'suspicions'),
    pctBra: required(r.pct_bra, 'pct_bra'),
  }));
  return unique(rows, (r) => `${r.year}/${r.groupId}`, file);
}

// ---------- bra2021_riskfaktorer.csv (chapter 2, second chart) ----------
// Excess risks for other factors, stated in the text of Brå 2021:9 (p. 54–55), 2015–2018.

export interface RiskFactorRow {
  factorId: string;
  factor: string;
  comparison: string;
  risk: number;
  source: string;
}

export function loadRiskFactors(): RiskFactorRow[] {
  const file = 'bra2021_riskfaktorer.csv';
  const rows = readCsv(file, ['factor_id', 'factor', 'comparison', 'risk', 'source']).map((r) => ({
    factorId: r.factor_id,
    factor: r.factor,
    comparison: r.comparison,
    risk: required(r.risk, 'risk'),
    source: r.source,
  }));
  return unique(rows, (r) => r.factorId, file);
}

// ---------- ntu_utsatthet.csv (chapter 6) ----------
// Copied from Brå, NTU Kortanalys 2/2024, table appendix (tables 1A–9B). Self-reported victimisation, share (%).
// view: bakgrund = Swedish/foreign background, all years pooled; varldsdel = world region of background, pooled;
// ar = one value per year. flag: x = too few respondents to report, . = no cases (Brå's own markers).

export const NTU_SEX = ['samtliga', 'man', 'kvinnor'] as const;
export type NtuSex = (typeof NTU_SEX)[number];

export interface NtuRow {
  view: 'bakgrund' | 'varldsdel' | 'ar';
  crimeId: string;
  crime: string;
  sex: NtuSex;
  group: string;
  period: string;
  pct: number | null;
  ciLow: number | null;
  ciHigh: number | null;
  flag: '' | 'x' | '.';
  sourceTable: string;
}

export function loadNtu(): NtuRow[] {
  const file = 'ntu_utsatthet.csv';
  const cols = ['view', 'crime_id', 'crime', 'sex', 'group', 'period', 'pct', 'ci_low', 'ci_high', 'flag', 'source_table'];
  const rows = readCsv(file, cols).map((r) => {
    const flag = oneOf(r.flag, ['', 'x', '.'] as const, `${file} flag`);
    const pct = num(r.pct);
    if ((pct === null) !== (flag !== '')) throw new Error(`${file}: a value must be empty exactly when it is flagged (${r.crime_id} ${r.group})`);
    return {
      view: oneOf(r.view, ['bakgrund', 'varldsdel', 'ar'] as const, `${file} view`),
      crimeId: r.crime_id,
      crime: r.crime,
      sex: oneOf(r.sex, NTU_SEX, `${file} sex`),
      group: r.group,
      period: r.period,
      pct,
      ciLow: num(r.ci_low),
      ciHigh: num(r.ci_high),
      flag,
      sourceTable: r.source_table,
    };
  });
  return unique(rows, (r) => `${r.view}/${r.crimeId}/${r.sex}/${r.group}/${r.period}`, file);
}

// ---------- utvisning_b1.csv and utvisning_text.csv (chapter 7) ----------
// Brå 2026:15, Utvisningsdömda i brottmål. Table B1: everyone with a deportation order in a prison
// sentence who left prison 2013–2023, followed up to 2024. Empty cell = Brå does not report the value
// (fewer than 4 people, marked x by Brå). utvisning_text.csv holds figures Brå states only in the text.

export const DEPORT_DIMENSIONS = ['totalt', 'kon', 'alder', 'folkbokforing', 'huvudbrott', 'varldsdel', 'delomrade'] as const;
export type DeportDimension = (typeof DEPORT_DIMENSIONS)[number];

export interface DeportRow {
  dimension: DeportDimension;
  group: string;
  /** World region for a sub-region, or the main category for a sub-category. Empty otherwise. */
  parent: string;
  pctDeported: number | null;
  pctDeported1yr: number | null;
  pctReconvicted: number | null;
  pctReconvicted1yr: number | null;
  n: number | null;
}

export function loadDeportation(): DeportRow[] {
  const file = 'utvisning_b1.csv';
  const cols = ['dimension', 'group', 'parent', 'pct_deported', 'pct_deported_1yr', 'pct_reconvicted', 'pct_reconvicted_1yr', 'n', 'source'];
  const rows = readCsv(file, cols).map((r) => ({
    dimension: oneOf(r.dimension, DEPORT_DIMENSIONS, `${file} dimension`),
    group: r.group,
    parent: r.parent,
    pctDeported: num(r.pct_deported),
    pctDeported1yr: num(r.pct_deported_1yr),
    pctReconvicted: num(r.pct_reconvicted),
    pctReconvicted1yr: num(r.pct_reconvicted_1yr),
    n: num(r.n),
  }));
  return unique(rows, (r) => `${r.dimension}/${r.group}`, file);
}

export interface DeportFact {
  id: string;
  year: number | null;
  value: number;
  source: string;
}

export function loadDeportationFacts(): DeportFact[] {
  const file = 'utvisning_text.csv';
  const rows = readCsv(file, ['id', 'year', 'value', 'source']).map((r) => ({
    id: r.id,
    year: num(r.year),
    value: required(r.value, 'value'),
    source: r.source,
  }));
  return unique(rows, (r) => `${r.id}/${r.year}`, file);
}

// ---------- dodligt_vald.csv (chapter 8) ----------
// Brå 2025:5, Offer och gärningspersoner vid dödligt våld. Shares (%) among homicide victims, perpetrators
// and the population, 2005–2021, as Brå states them in the text or prints them on a figure. Empty = not given.

export interface HomicideRow {
  chart: 'bakgrund' | 'socioekonomi';
  itemId: string;
  item: string;
  victims: number | null;
  perpetrators: number | null;
  population: number | null;
  source: string;
}

export function loadHomicide(): HomicideRow[] {
  const file = 'dodligt_vald.csv';
  const rows = readCsv(file, ['chart', 'item_id', 'item', 'victims', 'perpetrators', 'population', 'source']).map((r) => ({
    chart: oneOf(r.chart, ['bakgrund', 'socioekonomi'] as const, `${file} chart`),
    itemId: r.item_id,
    item: r.item,
    victims: num(r.victims),
    perpetrators: num(r.perpetrators),
    population: num(r.population),
    source: r.source,
  }));
  return unique(rows, (r) => `${r.chart}/${r.itemId}`, file);
}

// ---------- backman_lagforda_fore_25.csv (chapter 9) ----------
// Bäckman, Estrada, Nilsson & Sivertsson 2021, Nordic Journal of Criminology 22(2), tables 1 and 2 (CC BY 4.0).
// Everyone born 1966–1993 and registered in Sweden from age 15 to 24: share (%) convicted at least once
// (and repeatedly) by age 24, and relative risk (RR) against the native group, as printed. table: alla = everyone,
// laginkomst = grew up in the lowest-income tenth of families.

export const COHORT_GROUPS = ['native', 'andra_gen', 'utrikesfodd'] as const;
export type CohortGroup = (typeof COHORT_GROUPS)[number];

export interface CohortRow {
  table: 'alla' | 'laginkomst';
  sex: 'man' | 'kvinna';
  cohort: string;
  measure: 'minst1' | 'minst4' | 'minst2';
  group: CohortGroup;
  pct: number;
  rr: number;
  n: number;
}

export function loadCohorts(): CohortRow[] {
  const file = 'backman_lagforda_fore_25.csv';
  const rows = readCsv(file, ['table', 'sex', 'cohort', 'measure', 'group', 'pct', 'rr', 'n', 'source']).map((r) => ({
    table: oneOf(r.table, ['alla', 'laginkomst'] as const, `${file} table`),
    sex: oneOf(r.sex, ['man', 'kvinna'] as const, `${file} sex`),
    cohort: r.cohort,
    measure: oneOf(r.measure, ['minst1', 'minst4', 'minst2'] as const, `${file} measure`),
    group: oneOf(r.group, COHORT_GROUPS, `${file} group`),
    pct: required(r.pct, 'pct'),
    rr: required(r.rr, 'rr'),
    n: required(r.n, 'n'),
  }));
  return unique(rows, (r) => `${r.table}/${r.sex}/${r.cohort}/${r.measure}/${r.group}`, file);
}

// ---------- bra_fodelsekohorter.csv (chapter 10) ----------
// Brå 2025:21, Födelsekohortstatistik (official statistics), table 1 (share of each birth year convicted at least
// once by age 25) and table 4, column 20 years (by age 20). group: alla = everyone; I20, I11, I02 = born in Sweden
// with two, one or no Swedish-born parents; Utr = born abroad. By background only for birth years from 1984.

export const KOHORT_GROUPS = ['alla', 'I20', 'I11', 'I02', 'Utr'] as const;
export type KohortGroup = (typeof KOHORT_GROUPS)[number];

export interface KohortRow {
  measure: 'fore25' | 'fore20';
  birthYear: number;
  sex: 'samtliga' | 'kvinnor' | 'man';
  group: KohortGroup;
  pct: number;
}

export function loadBirthCohorts(): KohortRow[] {
  const file = 'bra_fodelsekohorter.csv';
  const rows = readCsv(file, ['measure', 'birth_year', 'sex', 'group', 'pct', 'source']).map((r) => ({
    measure: oneOf(r.measure, ['fore25', 'fore20'] as const, `${file} measure`),
    birthYear: required(r.birth_year, 'birth_year'),
    sex: oneOf(r.sex, ['samtliga', 'kvinnor', 'man'] as const, `${file} sex`),
    group: oneOf(r.group, KOHORT_GROUPS, `${file} group`),
    pct: required(r.pct, 'pct'),
  }));
  return unique(rows, (r) => `${r.measure}/${r.birthYear}/${r.sex}/${r.group}`, file);
}

// ---------- dst_lagforda_herkomst.csv and dst_befolkning_herkomst.csv (chapter 5.1, Denmark) ----------

/** Danmarks Statistik's origin groups: everyone, Danish origin, and immigrants and descendants from Western and non-Western countries. */
export const DK_GROUPS = ['alla', 'dansk', 'indv_vest', 'indv_ikkevest', 'eftk_vest', 'eftk_ikkevest'] as const;
export type DkGroup = (typeof DK_GROUPS)[number];
export const DK_OFFENCES = ['straffelov', 'vold'] as const;
export type DkOffence = (typeof DK_OFFENCES)[number];

export interface DkGuiltyRow {
  year: number;
  offence: DkOffence;
  group: DkGroup;
  /** People aged 15–79 found guilty during the year (Statbank table STRFNA10). */
  persons: number;
}

export function loadDkGuilty(): DkGuiltyRow[] {
  const file = 'dst_lagforda_herkomst.csv';
  const rows = readCsv(file, ['year', 'offence', 'group', 'persons', 'source']).map((r) => ({
    year: required(r.year, 'year'),
    offence: oneOf(r.offence, DK_OFFENCES, `${file} offence`),
    group: oneOf(r.group, DK_GROUPS, `${file} group`),
    persons: required(r.persons, `${file} persons`),
  }));
  unique(rows, (r) => `${r.year}/${r.offence}/${r.group}`, file);
  // The five groups must add up to everyone, or a group is missing or mistyped.
  for (const r of rows.filter((x) => x.group === 'alla')) {
    const sum = rows.filter((x) => x.year === r.year && x.offence === r.offence && x.group !== 'alla').reduce((a, x) => a + x.persons, 0);
    if (sum !== r.persons) throw new Error(`${file} ${r.year} ${r.offence}: groups add up to ${sum}, not ${r.persons}`);
  }
  return rows;
}

export interface DkPopulationRow {
  /** Population on 1 January of this year. */
  year: number;
  group: DkGroup;
  /** People aged 15–79 (Statbank table FOLK1E, first quarter). */
  population: number;
}

export function loadDkPopulation(): DkPopulationRow[] {
  const file = 'dst_befolkning_herkomst.csv';
  const rows = readCsv(file, ['year', 'group', 'population_15_79', 'source']).map((r) => ({
    year: required(r.year, 'year'),
    group: oneOf(r.group, DK_GROUPS, `${file} group`),
    population: required(r.population_15_79, `${file} population_15_79`),
  }));
  unique(rows, (r) => `${r.year}/${r.group}`, file);
  for (const r of rows.filter((x) => x.group === 'alla')) {
    const sum = rows.filter((x) => x.year === r.year && x.group !== 'alla').reduce((a, x) => a + x.population, 0);
    if (sum !== r.population) throw new Error(`${file} ${r.year}: groups add up to ${sum}, not ${r.population}`);
  }
  return rows;
}

// ---------- dst_kriminalitetsindeks.csv (chapter 5.2, Denmark) ----------

/** Danmarks Statistik's index groups (the whole population is 100 by definition and not in the file). */
export const DK_INDEX_GROUPS = ['indv_vest', 'eftk_vest', 'indv_ikkevest', 'eftk_ikkevest', 'dansk'] as const;
export type DkIndexGroup = (typeof DK_INDEX_GROUPS)[number];
/** What the index takes into account: nothing, age, or age plus one more factor. */
export const DK_ADJUSTMENTS = ['ingen', 'alder', 'alder_socio', 'alder_utb', 'alder_ink'] as const;
export type DkAdjustment = (typeof DK_ADJUSTMENTS)[number];
export const DK_INDEX_OFFENCES = ['alle', 'straffelov', 'vold', 'ejendom', 'faerdsel', 'saerlove'] as const;
export type DkIndexOffence = (typeof DK_INDEX_OFFENCES)[number];

export interface DkIndexRow {
  year: number;
  /**
   * Table in that year's report. 2024 (Indvandrere i Danmark 2025): 6.5, 6.7 (age and one more factor) or 6.9 (offences).
   * 2025 (Indvandrere i Danmark 2026): 6.5 or 6.7 (offences); that report has no table on other factors than age.
   */
  table: '6.5' | '6.7' | '6.9';
  sex: 'man' | 'kvinnor';
  adjustment: DkAdjustment;
  offence: DkIndexOffence;
  group: DkIndexGroup;
  /** Index, the average for all men or all women aged 15–79 = 100. Null where Danmarks Statistik prints ".." (fewer than ten convicted). */
  index: number | null;
  page: number;
}

export function loadDkIndex(): DkIndexRow[] {
  const file = 'dst_kriminalitetsindeks.csv';
  const rows = readCsv(file, ['year', 'table', 'sex', 'adjustment', 'offence', 'group', 'index', 'page']).map((r) => ({
    year: required(r.year, 'year'),
    table: oneOf(r.table, ['6.5', '6.7', '6.9'] as const, `${file} table`),
    sex: oneOf(r.sex, ['man', 'kvinnor'] as const, `${file} sex`),
    adjustment: oneOf(r.adjustment, DK_ADJUSTMENTS, `${file} adjustment`),
    offence: oneOf(r.offence, DK_INDEX_OFFENCES, `${file} offence`),
    group: oneOf(r.group, DK_INDEX_GROUPS, `${file} group`),
    index: num(r.index),
    page: required(r.page, `${file} page`),
  }));
  unique(rows, (r) => `${r.year}/${r.table}/${r.sex}/${r.adjustment}/${r.offence}/${r.group}`, file);
  // The age-adjusted index for all decisions is printed in every table of the same report. Stop the build if a copy differs,
  // which would mean a value was misread from the PDF.
  for (const r of rows.filter((x) => x.adjustment === 'alder' && x.offence === 'alle')) {
    const other = rows.filter((x) => x.adjustment === 'alder' && x.offence === 'alle' && x.year === r.year && x.sex === r.sex && x.group === r.group);
    if (other.some((x) => x.index !== r.index)) throw new Error(`${file}: tables disagree on the age-adjusted index for ${r.year}, ${r.sex}, ${r.group}`);
  }
  return rows;
}

// ---------- tk_misstankta_ursprung.csv (part 6, Finland) ----------

/** Statistics Finland's origin groups (StatFin 13zk). "fi" and "utl" are the sums of their two subgroups. */
export const FI_ORIGINS = ['alla', 'fi', 'fi_fodd_fi', 'fi_fodd_utl', 'utl', 'utl_fodd_utl', 'utl_fodd_fi', 'okand'] as const;
export type FiOrigin = (typeof FI_ORIGINS)[number];
export const FI_SEXES = ['alla', 'man', 'kvinnor'] as const;
export type FiSex = (typeof FI_SEXES)[number];
export const FI_AGES = ['alla', '0-14', '15-17', '18-20', '21-24', '25-29', '30-39', '40-49', '50-59', '60-69', '70-'] as const;
export type FiAge = (typeof FI_AGES)[number];

export interface FiSuspectRow {
  year: number;
  sex: FiSex;
  age: FiAge;
  origin: FiOrigin;
  /** People suspected of a solved criminal code offence during the year, each counted once (most aggravated offence). */
  persons: number;
  /** Statistics Finland's rate per 10,000 residents in the same group. Null for unknown origin, which has no population. */
  per10000: number | null;
}

export function loadFiSuspects(): FiSuspectRow[] {
  const file = 'tk_misstankta_ursprung.csv';
  const rows = readCsv(file, ['year', 'sex', 'age', 'origin', 'persons', 'per10000', 'source']).map((r) => ({
    year: required(r.year, 'year'),
    sex: oneOf(r.sex, FI_SEXES, `${file} sex`),
    age: oneOf(r.age, FI_AGES, `${file} age`),
    origin: oneOf(r.origin, FI_ORIGINS, `${file} origin`),
    persons: required(r.persons, `${file} persons`),
    per10000: num(r.per10000),
  }));
  unique(rows, (r) => `${r.year}/${r.sex}/${r.age}/${r.origin}`, file);
  const index = new Map(rows.map((r) => [`${r.year}/${r.sex}/${r.age}/${r.origin}`, r]));
  const get = (r: FiSuspectRow, origin: FiOrigin) => {
    const x = index.get(`${r.year}/${r.sex}/${r.age}/${origin}`);
    if (!x) throw new Error(`${file} ${r.year} ${r.sex} ${r.age}: no row for ${origin}`);
    return x;
  };
  for (const r of rows) {
    // Every group but "unknown origin" has a rate; "unknown" has none.
    if ((r.origin === 'okand') !== (r.per10000 === null)) throw new Error(`${file} ${r.year} ${r.sex} ${r.age} ${r.origin}: rate should ${r.origin === 'okand' ? 'be empty' : 'be given'}`);
    if (r.origin !== 'alla') continue;
    // The groups must add up to everyone, and the subgroups to their group, or a row is missing or mistyped.
    const sums: [FiOrigin, FiOrigin[]][] = [
      ['alla', ['fi', 'utl', 'okand']],
      ['fi', ['fi_fodd_fi', 'fi_fodd_utl']],
      ['utl', ['utl_fodd_utl', 'utl_fodd_fi']],
    ];
    for (const [whole, partsOf] of sums) {
      const sum = partsOf.reduce((a, o) => a + get(r, o).persons, 0);
      if (sum !== get(r, whole).persons) throw new Error(`${file} ${r.year} ${r.sex} ${r.age}: ${partsOf.join(' + ')} = ${sum}, not ${get(r, whole).persons}`);
    }
    // The rates imply each group's population (persons / rate). For the whole country, the two groups' populations
    // must add up to everyone's, which shows the rates and counts belong together.
    if (r.sex === 'alla' && r.age === 'alla') {
      const implied = (o: FiOrigin) => (get(r, o).persons / (get(r, o).per10000 as number)) * 10000;
      const diff = Math.abs(implied('fi') + implied('utl') - implied('alla')) / implied('alla');
      if (diff > 0.005) throw new Error(`${file} ${r.year}: rates and counts do not fit together (${(diff * 100).toFixed(2)} %)`);
    }
  }
  return rows;
}

// ---------- ssb_siktede.csv (part 7, Norway) ----------

/** SSB's rows: the immigrant categories, the country groups and world regions, and single countries. */
export const NO_LEVELS = ['bakgrunn', 'region', 'land'] as const;
export const NO_CATEGORIES = ['alle', 'ikke_bosatt', 'ovrige', 'innvandrere', 'norskfodte'] as const;
export type NoCategory = (typeof NO_CATEGORIES)[number];
export const NO_REGIONS = ['landgruppe1', 'landgruppe2', 'europa_ovrig', 'afrika', 'asia', 'latinamerika'] as const;
export type NoRegion = (typeof NO_REGIONS)[number];

export interface NoChargedRow {
  period: string;
  level: (typeof NO_LEVELS)[number];
  category: NoCategory;
  /** The category itself, a region code, or the country's Norwegian name. */
  group: string;
  /** People charged, yearly average over the period (SSB gives thirds, e.g. 157.33). */
  persons: number | null;
  /** SSB's rate per 1,000 residents in the group. Null for groups without a population, or where SSB blanks small numbers. */
  per1000: number | null;
  /** SSB's ratio to the rest of the population ("øvrige bosatte"). */
  ratio: number | null;
  men15_24Persons: number | null;
  men15_24Per1000: number | null;
  men15_24Ratio: number | null;
}

export function loadNoCharged(): NoChargedRow[] {
  const file = 'ssb_siktede.csv';
  const cols = ['period', 'level', 'category', 'group', 'label_no', 'persons', 'per1000', 'ratio', 'men15_24_persons', 'men15_24_per1000', 'men15_24_ratio', 'source'];
  const rows: NoChargedRow[] = readCsv(file, cols).map((r) => ({
    period: r.period,
    level: oneOf(r.level, NO_LEVELS, `${file} level`),
    category: oneOf(r.category, NO_CATEGORIES, `${file} category`),
    group: r.group,
    persons: num(r.persons),
    per1000: num(r.per1000),
    ratio: num(r.ratio),
    men15_24Persons: num(r.men15_24_persons),
    men15_24Per1000: num(r.men15_24_per1000),
    men15_24Ratio: num(r.men15_24_ratio),
  }));
  unique(rows, (r) => `${r.level}/${r.category}/${r.group}`, file);
  if (new Set(rows.map((r) => r.period)).size !== 1) throw new Error(`${file}: the file should hold one period`);
  for (const r of rows.filter((x) => x.level === 'region')) oneOf(r.group, NO_REGIONS, `${file} region`);
  const get = (level: NoChargedRow['level'], category: NoCategory, group: string) => {
    const r = rows.find((x) => x.level === level && x.category === category && x.group === group);
    if (!r) throw new Error(`${file}: no row for ${level}, ${category}, ${group}`);
    return r;
  };
  const persons = (r: NoChargedRow) => r.persons ?? 0;
  // The groups must add up (to within SSB's rounding of yearly averages, 0.02), or a row is missing or misread.
  const near = (a: number, b: number, what: string) => {
    if (Math.abs(a - b) > 0.02) throw new Error(`${file}: ${what} add up to ${a}, not ${b}`);
  };
  near(['ikke_bosatt', 'ovrige', 'innvandrere', 'norskfodte'].reduce((s, c) => s + persons(get('bakgrunn', c as NoCategory, c)), 0), persons(get('bakgrunn', 'alle', 'alle')), 'the categories');
  for (const c of ['innvandrere', 'norskfodte'] as const) {
    near(persons(get('region', c, 'landgruppe1')) + persons(get('region', c, 'landgruppe2')), persons(get('bakgrunn', c, c)), `${c}: the two country groups`);
    near(['europa_ovrig', 'afrika', 'asia', 'latinamerika'].reduce((s, g) => s + persons(get('region', c, g)), 0), persons(get('region', c, 'landgruppe2')), `${c}: the four regions`);
  }
  // SSB's ratio must equal the group's rate divided by the rest of the population's, or a column was misread.
  const base = get('bakgrunn', 'ovrige', 'ovrige');
  for (const r of rows) {
    for (const [rate, ratio, baseRate] of [[r.per1000, r.ratio, base.per1000], [r.men15_24Per1000, r.men15_24Ratio, base.men15_24Per1000]] as const) {
      if ((rate === null) !== (ratio === null)) throw new Error(`${file} ${r.group}: rate and ratio must both be given or both be empty`);
      if (rate !== null && ratio !== null && baseRate !== null && Math.abs(rate / baseRate - ratio) > 0.0005) {
        throw new Error(`${file} ${r.group}: SSB's ratio ${ratio} does not match ${rate} / ${baseRate}`);
      }
    }
  }
  return rows;
}
