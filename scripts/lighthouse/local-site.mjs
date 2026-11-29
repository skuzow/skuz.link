// The local site `pnpm lighthouse` measures: a production build, served the
// way Cloudflare serves it. It builds with throwaway secrets, applies the
// migrations to a fresh local D1 and serves the build with `wrangler dev`,
// behind a proxy that serves it as Cloudflare's edge does. All of it stays
// in the work folder, away from the real `.env`, `.nuxt`, `.output` and the
// developer's local D1.
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { startEdgeProxy } from './edge-proxy.mjs';
import { fetchRaw } from './fetch-raw.mjs';
import { ROOT, WORK_DIR, bin } from './paths.mjs';
import { run, startServer } from './processes.mjs';

const HOST = '127.0.0.1';

const BUILD_DIR = join(WORK_DIR, 'nuxt');
const OUTPUT_DIR = join(WORK_DIR, 'output');
const D1_DIR = join(WORK_DIR, 'd1');
const ENV_FILE = join(WORK_DIR, 'throwaway.env');
const WORKER_LOG = join(WORK_DIR, 'wrangler.log');
const TLS_KEY = join(WORK_DIR, 'tls/key.pem');
const TLS_CERT = join(WORK_DIR, 'tls/cert.pem');
const BUILD_SCRIPT = join(ROOT, 'scripts/lighthouse/build.mjs');

// Nitro writes this on every build, so that root `wrangler` commands use the
// config it generated. It would point them at the Lighthouse build
const DEPLOY_REDIRECT = join(ROOT, '.wrangler/deploy/config.json');

const throwawaySecrets = (origin) =>
  [
    `NUXT_BETTER_AUTH_URL=${origin}`,
    `NUXT_BETTER_AUTH_SECRET=${randomBytes(32).toString('hex')}`,
    'NUXT_GOOGLE_CLIENT_ID=lighthouse',
    'NUXT_GOOGLE_CLIENT_SECRET=lighthouse',
    'NUXT_GITHUB_CLIENT_ID=lighthouse',
    'NUXT_GITHUB_CLIENT_SECRET=lighthouse',
    ''
  ].join('\n');

// so the throwaway file sets every app variable, even one the shell exports
const withoutAppVariables = (env) =>
  Object.fromEntries(
    Object.entries(env).filter(([name]) => !/^(?:NUXT|NITRO)_/.test(name))
  );

const listen = (port) =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(port, HOST, () => resolve(server));
  });

const close = (server) => new Promise((resolve) => server.close(resolve));

const pickFreePorts = async (count) => {
  const servers = await Promise.all(
    Array.from({ length: count }, () => listen(0))
  );
  const ports = servers.map((server) => server.address().port);
  await Promise.all(servers.map(close));
  return ports;
};

const assertFree = async (port) => {
  try {
    await close(await listen(port));
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    throw new Error(
      `Port ${port} was free when pnpm lighthouse picked it, but something took it during the build, so nothing was started. Run it again to pick another port.`,
      { cause: error }
    );
  }
};

const build = async ({ env, signal }) => {
  const redirect = await readFile(DEPLOY_REDIRECT, 'utf8').catch(
    () => undefined
  );
  try {
    await run(
      process.execPath,
      [BUILD_SCRIPT, ROOT, BUILD_DIR, OUTPUT_DIR, ENV_FILE],
      {
        cwd: ROOT,
        env: { ...env, NODE_ENV: 'production' },
        signal,
        timeout: 10 * 60_000
      }
    );
  } finally {
    // leave the file as `nuxt build` last left it, or gone if it never ran
    if (redirect === undefined) {
      await rm(DEPLOY_REDIRECT, { force: true });
      await rmdir(dirname(DEPLOY_REDIRECT)).catch(() => {});
    } else await writeFile(DEPLOY_REDIRECT, redirect);
  }
};

const migrate = ({ env, signal }) =>
  run(
    bin('wrangler'),
    [
      'd1',
      'migrations',
      'apply',
      'db',
      '--local',
      '--persist-to',
      D1_DIR,
      '--config',
      join(ROOT, 'wrangler.jsonc'),
      '--env-file',
      ENV_FILE
    ],
    { cwd: WORK_DIR, env, signal, timeout: 2 * 60_000 }
  );

// a throwaway certificate for HTTPS, which Chrome needs for HTTP/2. It lives
// for a day, and Chrome is told to accept it
const createCertificate = async ({ env, signal }) => {
  await mkdir(dirname(TLS_KEY), { recursive: true });
  await run(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-keyout',
      TLS_KEY,
      '-out',
      TLS_CERT,
      '-days',
      '1',
      '-subj',
      `/CN=${HOST}`,
      // makes it a version 3 certificate, the only kind workerd accepts
      '-addext',
      `subjectAltName=IP:${HOST}`
    ],
    { env, signal, timeout: 30_000 }
  );
  return {
    key: await readFile(TLS_KEY),
    cert: await readFile(TLS_CERT)
  };
};

const startWorker = ({ env, port, inspectorPort }) =>
  startServer(
    bin('wrangler'),
    [
      'dev',
      '--config',
      join(OUTPUT_DIR, 'server/wrangler.json'),
      '--local',
      '--ip',
      HOST,
      '--port',
      String(port),
      // the proxy talks HTTPS to it, so the Worker sees an https:// address
      '--local-protocol',
      'https',
      '--https-key-path',
      TLS_KEY,
      '--https-cert-path',
      TLS_CERT,
      '--inspector-port',
      String(inspectorPort),
      '--persist-to',
      D1_DIR,
      // an absolute path, as wrangler reads it from the config's folder
      '--env-file',
      ENV_FILE,
      // keep the local address: the routes in the Wrangler config would
      // rewrite every request to http://skuz.link
      '--infer-origin-from-routes=false',
      '--show-interactive-dev-session=false',
      '--log-level',
      'warn'
    ],
    { cwd: WORK_DIR, env, logFile: WORKER_LOG }
  );

const waitUntilServing = async ({ worker, port, signal }) => {
  const deadline = Date.now() + 60_000;
  for (;;) {
    signal.throwIfAborted();
    if (!worker.running())
      throw new Error(
        `wrangler dev stopped before it served the build. See ${WORKER_LOG}`
      );
    try {
      await fetchRaw(`https://${HOST}:${port}/`, {
        selfSigned: true,
        timeout: 10_000
      });
      return;
    } catch {
      // not up yet
    }
    if (Date.now() > deadline)
      throw new Error(
        `wrangler dev didn't answer within 60 s. See ${WORKER_LOG}`
      );
    await sleep(500);
  }
};

// Builds and serves the app, and resolves once it answers
export async function startLocalSite({ log, signal }) {
  const [port, workerPort, inspectorPort] = await pickFreePorts(3);
  const origin = `https://${HOST}:${port}`;
  const env = withoutAppVariables(process.env);

  await Promise.all(
    [BUILD_DIR, OUTPUT_DIR, D1_DIR, dirname(TLS_KEY)].map((dir) =>
      rm(dir, { recursive: true, force: true })
    )
  );
  await mkdir(WORK_DIR, { recursive: true });
  await writeFile(ENV_FILE, throwawaySecrets(origin));

  log('Building the app for production, with throwaway secrets…');
  await build({ env, signal });

  log('Applying the migrations to a fresh local D1…');
  await migrate({ env, signal });

  const certificate = await createCertificate({ env, signal });

  for (const picked of [port, workerPort, inspectorPort])
    await assertFree(picked);

  const worker = startWorker({ env, port: workerPort, inspectorPort });
  let proxy;
  const stop = async () => {
    await proxy?.close();
    await worker.stop();
  };

  try {
    proxy = await startEdgeProxy({
      host: HOST,
      port,
      upstreamPort: workerPort,
      ...certificate
    });
    await waitUntilServing({ worker, port: workerPort, signal });
  } catch (error) {
    await stop();
    throw error;
  }

  log(
    `Serving the build at ${origin}, over HTTP/2 and compressed, as Cloudflare does.`
  );
  return { origin, selfSigned: true, stop, kill: worker.kill };
}
