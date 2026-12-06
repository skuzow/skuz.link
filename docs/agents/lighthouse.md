# Lighthouse

Every public page of skuz.link scores 100 in Lighthouse, on mobile and on desktop, in all four categories. `pnpm lighthouse` keeps it that way.

## The addresses

The 10 public addresses, in English and Spanish:

| English         | Spanish           |
| :-------------- | :---------------- |
| `/`             | `/es`             |
| `/login`        | `/es/login`       |
| `/legal-notice` | `/es/aviso-legal` |
| `/privacy`      | `/es/privacidad`  |
| `/terms`        | `/es/terminos`    |

They're listed in `scripts/lighthouse/index.mjs` and in `app/head.nuxt.test.ts`, so a new public page goes in both.

## Run it

Both modes build the app for production with throwaway secrets, into `.cache/lighthouse`, and serve it with wrangler on a fresh local D1, compressed as Cloudflare compresses it. They never read the real `.env` or touch your local D1, and a `pnpm dev` in the same checkout keeps running.

| Command                                                 | What it does                             |
| :------------------------------------------------------ | :--------------------------------------- |
| `pnpm lighthouse`                                       | the guard, on every address              |
| `pnpm lighthouse --performance`                         | Performance, on every address            |
| `pnpm lighthouse --performance --only /,/es`            | Performance, on some addresses           |
| `pnpm lighthouse --performance --url https://skuz.link` | Performance on production, with no build |

`--only` takes addresses from the table above, comma-separated. `--url` takes a server address with no path. Both work in both modes. `pnpm lighthouse --help` lists the options.

### The guard

`pnpm lighthouse` measures Accessibility, Best Practices and SEO. It runs each address twice with Lighthouse's default mobile settings: once in the light theme for the three categories, and once in the dark theme for Accessibility. That's 20 runs, over up to 4 Chromes at once. It also checks that robots.txt allows the 10 addresses and lists the sitemap, and that the sitemap holds exactly the 10.

It passes when every run scores 100 and every crawl check passes. It takes about a minute.

### `--performance`

`pnpm lighthouse --performance` measures Performance only, in the light theme. It runs each address once on mobile (Lighthouse's default settings) and once on desktop (its desktop preset). That's 20 runs, one at a time in one Chrome, so no run slows another.

An address and form factor that scores below 100 gets 2 more runs, and passes on the median of the 3. The command fails when a median stays below 100. It takes 1 to 3 minutes, longer when runs miss.

## Read the result

Both modes print a table you can paste into GitHub. The guard prints each failing audit with the elements it points at. `--performance` prints each run's score, the median where there were 3, and the LCP, TBT and CLS of the median run. For each address that missed, it lists the LCP element, the DOM size, the metrics that lost points and the insights that would save the most.

The HTML report of each run below 100 is saved in `.cache/lighthouse/reports`. Open it in a browser for the full detail.

## CI

The `lighthouse` job in `.github/workflows/ci.yml` runs the guard on every PR and every push to main. When it fails, it uploads the reports as the `lighthouse-reports` workflow artifact. To fix a failure, run `pnpm lighthouse --only <address>` locally on the address that failed.

CI never measures Performance. A CI runner's CPU is slower and shared, so it inflates Total Blocking Time and the score swings between runs. Run `pnpm lighthouse --performance` yourself instead: it must pass before a PR is ready.

## Keep mobile Performance at 100

Mobile Performance is the score that drops first. Lighthouse's simulated slow phone waits for the JavaScript before it counts most paints.

The Motion rule: nothing above the fold starts hidden or transparent, because an entrance fade holds back LCP. An element that fades in paints its LCP only when the fade ends.

The font rule: the server preloads only Geist and Geist Pixel Square, in `app/layouts/default.vue`. Pixel labels sit on Buttons above the fold, so they need their font at once. Geist Mono loads when a page needs it.

When mobile Performance drops, look at these, in this order:

1. **The LCP element.** `--performance` names it. If it starts hidden, transparent or waits for JavaScript to show, LCP waits too. The landing's LCP element is its Hero heading.
2. **Total Blocking Time.** It comes from long JavaScript tasks while the page loads, mostly hydration. Hydrate below-the-fold sections when they come on screen, and keep heavy work off the first load. TBT swings between runs, so trust the median, not one run.
3. **The DOM size.** More elements mean longer hydration and longer style work. Draw a pattern with fewer shapes where the pixels stay the same. Compare with Sign in, which has under 100 elements and scores 100.

Then read the insights `--performance` lists under the address, such as render-blocking requests or unused JavaScript, and the saved report.
