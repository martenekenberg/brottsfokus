// Links between the pages that show the same kind of figures for Sweden, Denmark, Finland and Norway, shown at the
// end of each of them (owner's request, December 2026). On a country page in Danish, Finnish or Norwegian the
// links lead to the English pages, as everywhere else.
import { linkLang, pick, type Lang, type Text } from './i18n';
import { part, type PartId } from './parts';

interface CountryLink {
  part: PartId;
  country: Text;
  /** What the page counts, in the terms its statistics office uses. */
  shows: Text;
}

const SWEDEN: Text = { sv: 'Sverige', en: 'Sweden', da: 'Sverige', fi: 'Ruotsi', nb: 'Sverige' };
const LINKS: CountryLink[] = [
  {
    part: 'misstankta',
    country: SWEDEN,
    shows: { sv: 'misstänkta för brott, efter bakgrund och födelseland', en: 'people suspected of crime, by background and country of birth', da: 'mistænkte efter baggrund og fødeland', fi: 'rikoksista epäillyt taustan ja syntymämaan mukaan', nb: 'mistenkte etter bakgrunn og fødeland' },
  },
  {
    part: 'lagforda',
    country: SWEDEN,
    shows: { sv: 'lagförda och dömda, efter bakgrund', en: 'people convicted of crime, by background', da: 'dømte efter baggrund', fi: 'tuomitut taustan mukaan', nb: 'domfelte etter bakgrunn' },
  },
  {
    part: 'danmark',
    country: { sv: 'Danmark', en: 'Denmark', da: 'Danmark', fi: 'Tanska', nb: 'Danmark' },
    shows: { sv: 'lagförda efter ursprung, även justerat för ålder', en: 'people convicted, by origin, also adjusted for age', da: 'dømte efter herkomst, også justeret for alder', fi: 'tuomitut syntyperän mukaan, myös iän mukaan vakioituna', nb: 'domfelte etter opprinnelse, også justert for alder' },
  },
  {
    part: 'finland',
    country: { sv: 'Finland', en: 'Finland', da: 'Finland', fi: 'Suomi', nb: 'Finland' },
    shows: { sv: 'misstänkta efter bakgrund och ålder', en: 'people suspected, by origin and age', da: 'mistænkte efter herkomst og alder', fi: 'epäillyt syntyperän ja iän mukaan', nb: 'mistenkte etter bakgrunn og alder' },
  },
  {
    part: 'norge',
    country: { sv: 'Norge', en: 'Norway', da: 'Norge', fi: 'Norja', nb: 'Norge' },
    shows: { sv: 'misstänkta (siktade) efter invandringsbakgrund och födelseland', en: 'people charged, by immigrant background and country of birth', da: 'sigtede efter indvandringsbaggrund og fødeland', fi: 'epäillyt maahanmuuttajataustan ja syntymämaan mukaan', nb: 'siktede etter innvandringsbakgrunn og landbakgrunn' },
  },
];

/** The parts whose figures have a counterpart in the other countries. */
export const COMPARABLE_PARTS = LINKS.map((l) => l.part);

/** The other countries' pages, seen from a part. From a Swedish part: Denmark, Finland and Norway. Without a part: all. */
export function countryLinks(current: PartId | null, lang: Lang): { href: string; country: string; shows: string }[] {
  const here = LINKS.find((l) => l.part === current)?.country.en;
  return LINKS.filter((l) => l.country.en !== here).map((l) => ({
    href: part(l.part).path[linkLang(lang)],
    country: pick(l.country, lang),
    shows: pick(l.shows, lang),
  }));
}
