// Every page in the sitemap that is not a table page has a recorded content date.
import test from 'node:test';
import assert from 'node:assert/strict';
import recorded from '../src/lib/pageDates.json' with { type: 'json' };
import { pagePairs, partHeading, parts, partLangs } from '../src/lib/parts';

test('pageDates.json lists exactly the front pages, part pages, Frågor och svar, Metod and Om sidan', () => {
  const expected = ['/', '/en/', ...pagePairs.flatMap((p) => Object.values(p))].sort();
  assert.deepEqual(Object.keys(recorded).sort(), expected);
  for (const [path, e] of Object.entries(recorded)) assert.match(e.date, /^\d{4}-\d{2}-\d{2}$/, path);
});

test('part headlines have no period left in them', () => {
  for (const p of parts) for (const l of partLangs(p)) assert.doesNotMatch(partHeading(p, l), /[{}]|,\s*$/);
});
