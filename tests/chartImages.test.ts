// Every chart on the part pages has a picture, with its own file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import recorded from '../src/lib/chartImages.json' with { type: 'json' };
import { CHART_PICTURES, partChartImages, partShareImage, shareCaption } from '../src/lib/chartImages';
import { parts, partLangs } from '../src/lib/parts';

const pages = parts.flatMap((p) => partLangs(p).map((lang) => ({ p, lang })));

test('every chapter has pictures, and every part page is in the record', () => {
  assert.deepEqual(Object.keys(CHART_PICTURES).sort(), parts.flatMap((p) => p.chapters).sort());
  assert.deepEqual(Object.keys(recorded).sort(), pages.map(({ p, lang }) => p.path[lang]).sort());
});

test('every picture has its own file, and the file exists', () => {
  const files = pages.flatMap(({ p, lang }) => [partShareImage(p.id, lang), ...partChartImages(p.id, lang)]);
  assert.equal(new Set(files).size, files.length);
  for (const f of files) assert.ok(existsSync(`public${f}`), f);
});

test('share images name a source and have no em dash', () => {
  for (const { p, lang } of pages) {
    assert.match(shareCaption(p.id, lang), /(Käll|Sources?|Kilde|Lähde)/);
    assert.doesNotMatch(shareCaption(p.id, lang), /—/);
  }
});
