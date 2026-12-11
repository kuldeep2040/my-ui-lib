# @kuldeep2040/my-ui-lib

A small React component library — accessible, themeable, zero runtime
dependencies. TypeScript, built with tsup, styled with plain CSS and design
tokens.

```bash
npm install @kuldeep2040/my-ui-lib
```
Documentation: https://my-ui-lib-ks.vercel.app/

Built to stay cheap as it grows: adding component number fifty costs the same as
component number three, because neither the build nor the exports map is
maintained per component.

**Components:** Alert, Autocomplete (a full ARIA 1.2 combobox), Button, Card,
Checkbox, Field, Input, Loader, Menu, Modal, Radio, Switch. Few components, each
covered to its full depth.

## Project structure

```
my-ui-lib/
├─ package.json          # entry points, wildcard exports, scripts
├─ tsup.config.ts        # bundler config — discovers component entries by glob
├─ eslint.config.js      # flat config: TS + React + hooks + a11y, Prettier last
├─ scripts/
│  ├─ build-css.mjs      # assembles dist stylesheets from component CSS
│  └─ new-component.mjs  # scaffolds a component (npm run new:component)
├─ src/
│  ├─ index.ts           # the "front door" — re-exports everything public
│  ├─ tokens.css         # design tokens, light + dark. The only raw colours.
│  ├─ base.css           # primitives shared by >1 component (see below)
│  ├─ utils/             # cx, variants, mergeRefs
│  └─ components/
│     ├─ Alert/
│     ├─ Button/         # Button.tsx + Button.css + index.ts
│     ├─ Card/
│     ├─ Checkbox/       # native input + CSS-driven box (incl. indeterminate)
│     ├─ Field/          # label / description / error + id wiring
│     ├─ Input/
│     ├─ Loader/         # Loader + LoaderOverlay
│     ├─ Menu/           # + useMenu.ts (roving focus, typeahead)
│     ├─ Modal/          # native <dialog> + useScrollLock.ts
│     ├─ Radio/          # Radio + RadioGroup (shared name/value via context)
│     ├─ Switch/
│     └─ Autocomplete/   # + useCombobox.ts (all behaviour, no markup)
└─ .github/workflows/    # publish.yml — tag-triggered npm release
```

Each component owns its folder: component, stylesheet, barrel.

**Why `src/base.css` exists.** Each per-component stylesheet must render
correctly on its own, so anything shared by more than one component cannot live
in a component folder — if Autocomplete reused a class from `Input.css`,
importing only Autocomplete's CSS would silently render it unstyled. `base.css`
holds those shared primitives (`.uilib-field`, `.uilib-control`,
`.uilib-sr-only`) and is emitted into every output.

## Setup

```bash
npm install
```

Node 18+.

## Adding a component

```bash
npm run new:component Tooltip
```

Creates `src/components/Tooltip/{Tooltip.tsx,Tooltip.css,index.ts}` and adds the
export to `src/index.ts`. **Nothing else needs editing** — the build finds the
entry by globbing `src/components/`, and `package.json` routes it through a
wildcard export, so `npm run build` produces `dist/tooltip/` automatically.

> Adding a _new CSS file_ while a dev server is running may need a restart. Vite
> resolves eager globs at transform time and can serve a cached module graph.

## Build

```bash
npm run build
```

| Output                                         | Contents                             |
| ---------------------------------------------- | ------------------------------------ |
| `dist/index.js` / `.cjs` / `.d.ts`             | the barrel — all components          |
| `dist/<component>/index.js` / `.cjs` / `.d.ts` | one component, separately importable |
| `dist/styles.css`                              | tokens + base + every component      |
| `dist/<component>/styles.css`                  | tokens + base + that component only  |
| `dist/tokens.css`                              | tokens alone, for theming            |

Shared code (`cx`, `variants`, `useCombobox`) is hoisted into a common chunk
rather than copied into each component bundle.

## Checks

```bash
npm run check           # typecheck + lint + format check + tests  (~7s)
npm run check:fast      # typecheck + tests only — the mid-work loop (~3s)
npm run test            # Vitest (watch: npm run test:watch)
```

Run the full `check` **once, when a component is finished** — not after each
edit. Lint and formatting are auto-fixable at the end (`npm run lint:fix &&
npm run format`), so there is nothing to gain from checking them mid-change.

### Why the suite is fast, and what that costs

Test count is not what makes a run slow here. Measured on this suite, 110 tests
spend ~370ms actually running against ~26s of jsdom construction when every file
builds its own environment. `vitest.config.ts` therefore sets `isolate: false`,
which reuses one environment and takes the run from ~10s to ~1.5s.

The trade: test files in a worker share module state. That is safe while
`test/setup.ts` unmounts between tests and no component holds module-level
mutable state — but if a test ever passes alone and fails in the suite, check
that assumption first with `vitest --isolate`.

### What the tests do and do not cover

Vitest runs in jsdom, which is fine for pure logic and DOM wiring but has one
sharp edge worth knowing: **jsdom does not implement `<dialog>.showModal()`**.
`test/setup.ts` shims it, so the Modal tests can verify our wiring — that
`showModal` is called at the right moment, that ARIA is connected, that scroll is
locked, that `onClose` fires.

They _cannot_ verify the focus trap, the top layer, `::backdrop`, or native
Escape, because those are browser-level features rather than DOM API surface. A
green test run is **not** evidence that the modal traps focus. That is checked by
driving real Chrome over the DevTools Protocol.

The highest-value tests here are on `useCombobox`, precisely because all the
combobox behaviour lives in a hook with no markup: the keyboard state machine can
be driven by handing `onKeyDown` a plain object, with no rendering at all.

## Consuming it

```tsx
import { Autocomplete, Button, Card, Modal } from '@kuldeep2040/my-ui-lib';
import '@kuldeep2040/my-ui-lib/styles.css';
```

Or pull a single component and only its CSS — this matters most for CommonJS
consumers, which cannot tree-shake the barrel at all:

```tsx
import { Button } from '@kuldeep2040/my-ui-lib/button';
import '@kuldeep2040/my-ui-lib/button/styles.css';
```

Both ESM `import` and CJS `require` work, with correct types for each under
`moduleResolution: "bundler"` and `"nodenext"`.

### Theming

Override tokens, not class names. Rescope a variable and everything beneath it
follows:

```css
.brand-panel {
  --uilib-primary: #0f766e;
  --uilib-radius: 999px;
}
```

Dark mode needs no configuration — it follows the OS, and `data-theme="dark"` on
`<html>` overrides that in either direction. The public class names
(`.uilib-btn`, `.uilib-card__title`) are plain and unhashed, so targeting them is
a supported escape hatch too.

## Publishing

Releases are cut by pushing a tag. `.github/workflows/publish.yml` runs
`npm run check`, verifies the tag matches `package.json`, and publishes with
[provenance](https://docs.npmjs.com/generating-provenance-statements).

```bash
npm version patch          # or minor / major — writes package.json, commits, tags
git push --follow-tags
```

Two things worth knowing before touching this:

- **`prepublishOnly` runs the build**, so a stale or missing `dist` can never
  reach the registry. It does _not_ protect `npm pack`, which packs whatever is
  on disk — run `npm run build` first when inspecting a tarball by hand.
- **Access is set in `publishConfig`**, not on the command line. Scoped packages
  default to restricted, and a restricted publish fails on a free account.

## Conventions

- Components use `forwardRef`, so they can act as popover/tooltip triggers.
- Props extend native element attributes, and split into `XOwnProps` (ours) plus
  the inherited DOM attributes — the docs generate tables from the former.
- Variants are declared as data via `variants()`, so prop types and the classes
  that exist cannot drift apart.
- A consumer's `className` is merged **last**, so it wins.
- Component CSS references tokens only — no raw colours outside `tokens.css`.
- Buttons default to `type="button"`, so they don't accidentally submit forms.
- Interactive behaviour lives in a headless hook (`useCombobox`), separate from
  markup.

## Known limitations

- **Autocomplete's listbox is not portalled.** It flips above the control when
  space is short, but cannot escape an `overflow: hidden` ancestor, and does not
  shift horizontally. Real collision handling needs a positioning engine.
- **No virtualisation.** Use Autocomplete's `limit` prop for long lists.
- **The tests cannot see a browser.** jsdom covers logic and DOM wiring, but the
  Modal's focus trap, top layer, `::backdrop` and native Escape are browser-level
  features it does not implement — see "What the tests do and do not cover"
  above. A green run is not evidence that the modal traps focus.
- **Button, Input, Field and Autocomplete's render layer have no test file.**
  Deliberate for now (`useCombobox` carries Autocomplete's behaviour and is
  tested), but the gap is real.
