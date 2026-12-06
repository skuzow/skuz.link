# Testing

Tests sit next to their source, in root or inside a layer (`layers/<name>/`). The folder and file name pick the Vitest project in `vitest.config.ts`, and each glob covers root and every layer:

- `*.test.ts` in `shared/` or `app/` runs in `unit`: plain node.
- `*.test.ts` in `server/` runs in `server`. An unimport plugin replays Nitro's auto-imports (h3, and `useNitroApp`, `defineNitroPlugin` and `defineTask` from the test Nitro app in `server/testing/nitro.ts`) so handlers, plugins and tasks load unchanged; when server code starts using another auto-import source (e.g. `useRuntimeConfig`), add it to that plugin.
- `eslint.config.test.ts` in root runs in `unit`: it lints fixture imports against the layer boundary rules.
- `*.nuxt.test.ts` in `app/` runs in `nuxt` (`@nuxt/test-utils`, happy-dom). Mock API calls with `registerEndpoint`.

For example, the background-task test lives in `layers/base/server/platform/` and runs in `server`. A test of the composed app lives in root: one that needs several layers, or the values root sets in `app.config`. Examples are the route middleware tests in root `app/middleware/` and the account deletion test in root `server/api/auth/`. Both node projects alias `#layers/<name>` the way Nuxt does, so layer code and its tests import other layers through that alias.

A page's test lives beside the component the page renders, not in `pages/`: Nuxt makes a route of every file in `pages/`, test files included.

Vitest caches transformed modules in `node_modules/.vitest-cache`, and a build plugin change doesn't invalidate them. After changing the Markdown rules in `nuxt.config.ts`, run `pnpm vitest --clearCache`, or tests keep seeing the old legal texts.

## Server integration tests

Start the file with `const server = await setupTestServer()` from root `server/testing/server.ts`; tests inside a layer import it as `~~/server/testing/server`. The layer boundary lint rule allows root's `server/testing/` folder in layer test files, and no other root import. It runs the real Nitro plugins and serves the real middleware and API routes of root and every layer, in Nitro's order: root first, then layers in reverse alphabetical order. The plugins register their hooks on the test Nitro app, so a hook that server code calls through `useNitroApp()`, like `auth:user:deleting`, reaches them. They run on a fresh Miniflare D1 and Workers cache, and `server.login()` returns a real better-auth session. The cache is not cleared between tests, so give each test its own slugs. Click counts and cache writes run through `waitUntil`, so `await server.flush()` before asserting on them. The harness doesn't serve scheduled tasks: a task test imports the task and calls its `run`, like the Session purge test in `layers/auth/server/tasks/auth/`. Pass `cf` to `server.fetch` to give a request Cloudflare's properties, such as `{ country: 'ES', city: 'Madrid' }`: Nitro puts them on the event context, and a request has none by default. Pass `cloudflare: false` to `server.fetch` to send a request without the Cloudflare context, the way the internal fetch that renders Nuxt's error page arrives on the Worker. Like Nitro, the harness still keeps the bindings on `globalThis.__env__`, but such a request has no `waitUntil`, so `server.flush()` cannot wait for its background work.

## Helpers

Test helpers live in root `server/testing/` and in the `app/testing/` folder of root or a layer, like the Link fixture in `layers/links/app/testing/`. There is no `server/utils/` folder in root or in any layer, because Nitro would auto-import it (ADR-0004): server code imports what it uses, and base platform code lives in `layers/base/server/platform/`.
