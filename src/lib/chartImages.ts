// The downloadable picture of each chart, and the share image of each part page. The files are drawn by
// `npm run chartimages` (scripts/chart-images.cjs) from the built pages and saved in public/bilder/.
// astro.config.mjs stops the build if a page's charts or texts have changed since its pictures were drawn.
import { linkLang, tr, type BaseLang, type Lang } from './i18n';
import { tablePage } from './dataPages';
import { part, type PartId } from './parts';

/**
 * The pictures in each chapter, in page order: the chapter's main chart ("kap1") and its other charts
 * ("kap1-misstankar"). The part after the hyphen has a name for file names in both languages.
 */
export const CHART_PICTURES: Record<string, string[]> = {
  kap1: ['kap1', 'kap1-misstankar'],
  kap2: ['kap2', 'kap2-faktorer'],
  kap3: ['kap3', 'kap3-kon'],
  kap4: ['kap4', 'kap4-befolkning', 'kap4-region'],
  kap5: ['kap5', 'kap5-andelar', 'kap5-brott'],
  kap6: ['kap6'],
  kap7: ['kap7', 'kap7-brott'],
  kap8: ['kap8'],
  kap9: ['kap9', 'kap10-fore20', 'kap9-backman', 'kap9-laginkomst'],
  kap11: ['kap11', 'kap11-vald'],
  kap12: ['kap12', 'kap12-kvinnor', 'kap12-social', 'kap12-socialkvinnor'],
  kap13: ['kap13'],
  kap14: ['kap14', 'kap14-kvinnor'],
  kap15: ['kap15', 'kap15-menn'],
  kap16: ['kap16', 'kap16-norskfodte'],
};

const SUFFIX: Record<string, Record<BaseLang, string>> = {
  misstankar: { sv: 'misstankar', en: 'suspicions' },
  faktorer: { sv: 'faktorer', en: 'factors' },
  kon: { sv: 'kon', en: 'by-sex' },
  befolkning: { sv: 'befolkning', en: 'population' },
  region: { sv: 'region', en: 'region' },
  andelar: { sv: 'andelar', en: 'shares' },
  brott: { sv: 'brott', en: 'offences' },
  fore20: { sv: 'fore-20', en: 'before-20' },
  backman: { sv: 'backman', en: 'backman' },
  laginkomst: { sv: 'lag-inkomst', en: 'low-income' },
  vald: { sv: 'vald', en: 'violence' },
  kvinnor: { sv: 'kvinnor', en: 'women' },
  social: { sv: 'sociala-forhallanden', en: 'social-factors' },
  socialkvinnor: { sv: 'sociala-forhallanden-kvinnor', en: 'social-factors-women' },
  menn: { sv: 'unga-man', en: 'young-men' },
  norskfodte: { sv: 'norskfodda', en: 'norwegian-born' },
};

/** The chapter whose chart a part page shows when it is shared. A chart that is readable in a small preview. */
export const SHARE_CHAPTER: Record<PartId, string> = {
  misstankta: 'kap1',
  lagforda: 'kap9',
  fangelse: 'kap3',
  brottsoffer: 'kap8',
  danmark: 'kap11',
  finland: 'kap13',
  norge: 'kap15',
};

/** Path of a chart's picture, e.g. "/bilder/sv/misstankta-over-tid.png". Named after the table page, so the file name says what it shows. */
export function chartImagePath(id: string, lang: Lang): string {
  if (!Object.values(CHART_PICTURES).some((ids) => ids.includes(id))) throw new Error(`No picture is listed for ${id} (src/lib/chartImages.ts)`);
  const [chapterId, suffix] = id.split('-');
  const base = linkLang(lang);
  // Bäckman's chart belongs to the table page of kap9; Brå's birth-year charts (the chapter's main chart) to kap10.
  const slug = tablePage(id === 'kap9' ? 'kap10' : chapterId, base).slug;
  if (!suffix || id === 'kap9-backman') return `/bilder/${lang}/${slug}.png`;
  return `/bilder/${lang}/${slug}-${SUFFIX[suffix][base]}.png`;
}

/**
 * What the figures on a share image measure, the main caveat and the source. The image has no room for the whole
 * "Läs så här" note, and it is seen without the page.
 */
export function shareCaption(partId: PartId, lang: Lang): string {
  switch (partId) {
    case 'misstankta':
      return tr(
        lang,
        'Misstänkta per 1 000 invånare 15 år och äldre. Misstänkt är inte dömd. Inte justerat för ålder eller kön. Källa: Brå 2021:9.',
        'Suspects per 1,000 residents aged 15 and over. A suspect is not convicted. Not adjusted for age or sex. Source: Brå 2021:9.',
      );
    case 'lagforda':
      return tr(
        lang,
        'Andel lagförda före 25 års ålder, efter födelseår. Inte justerat för till exempel familjens inkomst. Källa: Brå 2025:21.',
        'Share convicted before age 25, by birth year. Not adjusted for, for example, family income. Source: Brå 2025:21.',
      );
    case 'fangelse':
      return tr(
        lang,
        'Andel utan svenskt medborgarskap. Medborgarskap är inte födelseland. Källor: Brå och SCB.',
        'Share without Swedish citizenship. Citizenship is not country of birth. Sources: Brå and Statistics Sweden (SCB).',
      );
    case 'brottsoffer':
      return tr(
        lang,
        'Andel av offer, gärningspersoner och befolkning, 2005–2021. Inte justerat för ålder eller kön. Källa: Brå 2025:5.',
        'Share of victims, perpetrators and population, 2005–2021. Not adjusted for age or sex. Source: Brå 2025:5.',
      );
    case 'danmark':
      return tr(
        lang,
        'Lagförda för brott mot strafflagen per 1 000 invånare 15–79 år. Inte justerat för ålder eller kön. Källa: Danmarks Statistik.',
        'Convicted of criminal code offences per 1,000 residents aged 15–79. Not adjusted for age or sex. Source: Danmarks Statistik.',
        { da: 'Dømt for overtrædelse af straffeloven pr. 1.000 indbyggere 15–79 år. Ikke justeret for alder eller køn. Kilde: Danmarks Statistik.' },
      );
    case 'finland':
      return tr(
        lang,
        'Misstänkta för brott mot strafflagen per 1 000 invånare. Misstänkt är inte dömd. Inte justerat för ålder eller kön. Källa: Statistikcentralen.',
        'Suspected of criminal code offences per 1,000 residents. A suspect is not convicted. Not adjusted for age or sex. Source: Statistics Finland.',
        { fi: 'Rikoslain rikoksista epäillyt 1 000 asukasta kohden. Epäilty ei ole tuomittu. Lukuja ei ole vakioitu iän tai sukupuolen mukaan. Lähde: Tilastokeskus.' },
      );
    case 'norge':
      return tr(
        lang,
        'Siktade per 1 000 invånare, årligt genomsnitt 2021–2023. Siktad är inte dömd. Inte justerat för ålder eller kön. Källa: SSB.',
        'Charged per 1,000 residents, yearly average 2021–2023. Charged is not convicted. Not adjusted for age or sex. Source: SSB.',
        { nb: 'Siktede per 1000 innbyggere, årlig gjennomsnitt 2021–2023. Siktet er ikke dømt. Ikke justert for alder eller kjønn. Kilde: SSB.' },
      );
  }
}

/** The 1200 × 630 image shown when a part page is shared. */
export function partShareImage(partId: PartId, lang: Lang): string {
  const slug = (part(partId).path[lang] ?? '').split('/').filter(Boolean).at(-1);
  return `/bilder/${lang}/delning-${slug}.png`;
}

/** Every chart picture on a part page, for the sitemap. */
export function partChartImages(partId: PartId, lang: Lang): string[] {
  return part(partId).chapters.flatMap((c) => CHART_PICTURES[c] ?? []).map((id) => chartImagePath(id, lang));
}

export const downloadLabel = (lang: Lang) =>
  tr(lang, 'Ladda ner bild', 'Download image', { da: 'Download billede', fi: 'Lataa kuva', nb: 'Last ned bilde' });
