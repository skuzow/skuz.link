# AGENTS.md

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on `skuzow/skuz.link` via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Comments

Read ADR-0008 in `docs/adr/` before writing code. Comments are banned: move what a comment would say into a name, a test, an ADR or the glossary. Only tool directives with a ` -- reason` and comments that start with `why:` pass `pnpm lint`.

## Layers

Read ADR-0001 and ADR-0004 in `docs/adr/` before adding a file or an import. Code lives in the `base`, `auth` or `links` Nuxt layer, and root is the composition shell. Imports point `root → links → auth → base`, and `pnpm lint` fails on an import against that direction. Auto-imported components and composables cross layers without an import, so check those by hand.

## Testing

Read `docs/agents/testing.md` before writing a test or test helper, and when a server test fails on an undefined auto-import.

## Design

Read `docs/agents/design.md` before changing how anything looks, and when something visual fails once built.

## Lighthouse

Read `docs/agents/lighthouse.md` before changing a public page, and when the Lighthouse job fails.

## shadcn-vue

Read `docs/agents/shadcn.md` before running the `shadcn-vue` CLI or changing a file in `layers/base/app/components/ui/`.
