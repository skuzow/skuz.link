# Comments are banned unless they say why

Code carries no comments, following Lauren Tan (poteto): comments drift from the code, few people read them, and nothing checks them, so a rule that matters becomes a lint rule, a type, a test or a name instead. Knowledge goes into the code first: a clearer name or an extracted helper, then a test that fails when the behaviour changes, then an ADR or a `GLOSSARY.md` entry when the decision or term qualifies. If none of those can carry it, it is deleted, and git history keeps it.

A local ESLint rule fails `pnpm lint` on any comment in TypeScript, JavaScript, Vue templates and CSS, in app code, layers, tests, test helpers, configs and scripts alike. CSS files are linted through `@eslint/css` with `tailwind-csstree`, so the rule reads them too. Vue `<style>` blocks fail lint, because their CSS is text the rule cannot read; components style with Tailwind classes and shared CSS lives in `.css` files in the `base` layer.

Two kinds of comment pass:

- An ESLint or TypeScript (`@ts-*`) directive passes when it gives its reason after `--`. An unused ESLint directive fails. `prettier-ignore` passes without a reason, because Prettier stops reading it as a directive once text follows it. A `/// <reference>` directive passes without one too.
- A comment that starts with `why:` passes. It is kept only for a reason that no name, type, test or ADR can hold, such as a quirk of SQLite, Cloudflare or a browser, and the PR that adds it lists it for review.

JSDoc falls under the same rule. Generated files that are linted get a `why:` header from their generator.

## Considered Options

- **Comment the why, delete the what.** The usual habit. Rejected because every kept comment still drifts unchecked, and agents copy comments that excuse quick fixes into new code.
- **Guidance in AGENTS.md only.** Rejected because nothing fails, so comments return.
- **Directives only, no `why:`.** Rejected because some reasons, like an external system's quirk, have no other place to live.
