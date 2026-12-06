import { build, loadNuxt } from 'nuxt';
import { writeTypes } from 'nuxt/kit';

const [rootDir, buildDir, outputDir, envFile] = process.argv.slice(2);

const nuxt = await loadNuxt({
  cwd: rootDir,
  dev: false,
  dotenv: { cwd: rootDir, fileName: envFile },
  overrides: {
    buildDir,
    nitro: { output: { dir: outputDir } }
  }
});

try {
  await writeTypes(nuxt);
  await build(nuxt);
} finally {
  await nuxt.close();
}
