// The country pages link to each other, and never to their own country.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COMPARABLE_PARTS, countryLinks } from '../src/lib/countryLinks';
import { part, parts, partLangs } from '../src/lib/parts';

test('every country page links to Sweden and to the other countries', () => {
  const countries = parts.filter((p) => p.country);
  for (const p of countries) {
    assert.ok(COMPARABLE_PARTS.includes(p.id), `${p.id} is missing from countryLinks.ts`);
    for (const lang of partLangs(p)) {
      const l = lang === 'sv' ? 'sv' : 'en';
      const hrefs = countryLinks(p.id, lang).map((x) => x.href);
      const expected = [part('misstankta'), part('lagforda'), ...countries.filter((c) => c.id !== p.id)].map((x) => x.path[l]);
      assert.deepEqual([...hrefs].sort(), expected.sort());
    }
  }
});

test('the Swedish pages link to every other country', () => {
  for (const id of ['misstankta', 'lagforda'] as const) assert.equal(countryLinks(id, 'sv').length, parts.filter((p) => p.country).length);
});
