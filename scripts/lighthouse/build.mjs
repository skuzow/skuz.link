// Builds the app for production into the Lighthouse folders. `pnpm lighthouse`
// runs it in a child process with NODE_ENV=production, as `nuxt build` does.
// It loads only the throwaway .env file it is given, never the real .env, and
// writes nothing to .nuxt or .output, so a running `nuxt dev` keeps its build.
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
