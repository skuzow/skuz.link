# Bounded contexts are full-stack Nuxt layers

The code is split into two bounded contexts, Auth and Links. Each is a Nuxt layer (`layers/auth`, `layers/links`) that owns its own `app/`, `server/` and `shared/` code, drizzle tables and translations. Both sit on `layers/base`, which holds the design system and the server platform code (D1 client, background tasks, runtime config). The root project is only the composition shell: layout, nav, landing page and app config. We chose full-stack layers so that everything about a context lives in one folder, and its dependencies show up at that folder's boundary.

## Considered Options

- Front-only layers, with the API in a separate `server/contexts/` tree. Rejected: every context would live in two places.
- A third Redirects context. Rejected: redirecting shares the Link model, the Slug rules and the cache purge with Link management, so splitting it out would add a cross-context call to every write.

## Consequences

- Dependencies point one way: `root → links → auth → base`. Two ESLint rules in `eslint/layer-boundaries.mjs` enforce this for explicit imports. `no-restricted-imports` bans `@/` and `~/` in static imports inside layers, because those aliases resolve to the root app, not to the layer; it bans the other root aliases (`~~/`, `@@/`, `#shared`, `#server`) and `#layers/<name>` for a higher layer too. `no-restricted-imports` ignores `import()`, so the local `import-boundaries` rule applies the same alias bans to dynamic imports. `import-boundaries` also resolves each relative import, re-export and dynamic import against its file, so `../` paths that climb into root or into a higher layer fail. Test files inside a layer may still import the root integration test harness from `~~/server/testing/` or its relative path, statically or dynamically. A `..` segment after `~~/server/testing/` fails, so the harness exception cannot climb out to the root app. A template literal with no expressions is checked like a plain string. A path built from expressions, such as ``import(`~/${name}`)`` or a variable, is not checked. Code review has to catch those, and auto-imported components and composables, which cross layers without an import.
- All contexts share one D1 database, and D1 has a single `migrations_dir`. Migrations therefore stay in the root `server/database/migrations/`, while each context defines its own tables. Links may reference Auth's `user` table, but Auth never references Links.
- Auth's front reads where to send a signed-in User from `app.config` (`auth.signedInRoute`). Root sets that value, so Auth never has to import a Links route.
- Nitro runs server middleware in layer order: root first, then layers in reverse alphabetical order. No middleware may rely on running before middleware from another layer.
