import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import { pictureProblems } from './scripts/chart-image-check.mjs';

// The chart pictures are drawn by hand (npm run chartimages), since the build server has no browser. Stop the
// build if one no longer matches its chart, so the site never offers a picture with old figures.
const chartPictures = {
  name: 'chart-pictures',
  hooks: {
    'astro:build:done': ({ dir }) => {
      if (process.env.CHART_IMAGES === 'write') return;
      const problems = pictureProblems(fileURLToPath(dir));
      if (problems.length) throw new Error(`${problems.join('\n')}\nRun: npm run chartimages`);
    },
  },
};

export default defineConfig({
  site: 'https://brottsfokus.xyz',
  output: 'static',
  integrations: [chartPictures],
});
