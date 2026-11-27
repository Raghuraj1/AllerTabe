# AllerTable — QA & Release Report

**Date:** 2026-11-26
**Scope:** production readiness of the Vite 8 + React 19 + TypeScript + Firebase AI Logic PWA.
**Verdict:** **GO for submission**, conditional on the pre-deploy checklist below. No blocking
build, typecheck or test failures.

---

## 1. Commands and results

Environment: Windows PowerShell, Node `v26.13.1` (local toolchain in `%TEMP%\node-v26.13.1`),
npm from the same directory. No `npm install` was run.

```powershell
$env:PATH = "$env:TEMP\node-v26.13.1;$env:PATH"
& "$env:TEMP\node-v26.13.1\npm.cmd" run typecheck
& "$env:TEMP\node-v26.13.1\npm.cmd" test
& "$env:TEMP\node-v26.13.1\npm.cmd" run build
```

| Gate | Command | Result | Time / notes |
|---|---|---|---|
| TypeScript | `npm run typecheck` (`tsc --noEmit`) | **PASS**, 0 errors | clean |
| Unit tests | `npm test` (`vitest run`) | **PASS**, 2 files / **29 tests** | 168 ms |
| Production build | `npm run build` (`tsc --noEmit && vite build`) | **PASS**, 2216 modules | ~0.37 s |
| PWA generation | included in build | **PASS**, 15 precache entries / 1215.36 KiB | `generateSW` |

`npm run build` re-runs the typecheck, so a green build also confirms the type gate.

### TypeScript strictness note

`strict: true` is enabled. `noUnusedLocals` / `noUnusedParameters` remain **off** because five
existing source files currently fail `TS6133` if they are enabled:

- `src/pages/HowItWorks.tsx` — unused `Cloud`, `Sparkles`
- `src/pages/ResultPage.tsx` — unused `RiskBadge`, `notify`
- `src/pages/Scan.tsx` — unused `ScanLine`

This is a source cleanup item, not a release blocker. Do not enable unused checks until those
imports are removed.

---

## 2. Bundle inspection

Production output (`dist/`), raw and gzip:

| File | Raw | Gzip | Notes |
|---|---:|---:|---|
| `assets/firebase-*.js` | 726.6 kB | 217.6 kB | Firebase app/auth/firestore/AI/App Check |
| `assets/react-*.js` | 257.7 kB | 81.8 kB | React + React DOM + router |
| `assets/index-*.js` | 203.2 kB | 60.4 kB | app code + icons |
| `assets/index-*.css` | 23.6 kB | 6.2 kB | design system |
| `assets/rolldown-runtime-*.js` | 0.6 kB | 0.4 kB | runtime |
| `index.html` | 3.1 kB | 1.2 kB | meta + preloads |
| `manifest.webmanifest` | 0.75 kB | 0.4 kB | PWA manifest |
| `sw.js` | 2.1 kB | 1.1 kB | Workbox service worker |
| `workbox-*.js` | 21.9 kB | 7.4 kB | Workbox runtime |
| `registerSW.js` | 0.13 kB | 0.13 kB | registration shim |
| icons (PNG/SVG) | ~29 kB | — | already compressed |
| **Total `dist/`** | **~1.27 MB** | **~0.40 MB** | 17 files, no source maps |

- **Chunk splitting:** vendor split into `firebase` and `react`; app code stays in `index`.
  The Firebase chunk is the largest at 217.6 kB gzip and is precached for offline use.
  `chunkSizeWarningLimit` is 900 kB, so the current 726.6 kB chunk builds without a warning.
  Further splitting would add requests without reducing total bytes because Firebase is
  statically imported at startup.
- **Immutable naming:** all JS/CSS assets carry content hashes. `index.html`, `sw.js`,
  `manifest.webmanifest` and `registerSW.js` are intentionally stable names.
- **Source maps:** **disabled** in production (`sourcemap: false`). `npm run build:debug`
  produces maps on demand for debugging. No `.map` files are present in `dist/`.
- **Secrets:** no `AIza…` API keys, private keys, `.env` files or injected `VITE_*` values in
  `dist/`. The only `VITE_FIREBASE_*` string is explanatory UI copy in Settings.
- **App Check debug token:** the app’s `window.FIREBASE_APPCHECK_DEBUG_TOKEN = true` assignment
  is stripped from the production bundle (it is guarded by `import.meta.env.DEV`). The Firebase
  SDK’s own debug-provider strings remain in the vendor chunk, but no debug token is set.
- **Base path:** `/` (root). Asset URLs, manifest `start_url`/`scope`/`id`, service-worker
  `navigateFallback` and the Firebase Hosting rewrite are all root-relative. Deploying under a
  sub-path would require changing Vite `base` and the manifest URLs.

### PWA / service worker

- Manifest: name, short name, description, `id`, `start_url`, `scope`, `display: standalone`,
  `orientation: portrait-primary`, `lang`, `dir`, `categories`, theme `#123a2b`, background
  `#fbf7ed`.
- Icons: 192×192 and 512×512 PNG (`any`), 512×512 PNG (`maskable`), plus the scalable SVG.
  Apple touch icon is a 180×180 PNG. All icons are precached.
- Precache: 15 unique entries (1.2 MB), including the app shell, all chunks, manifest, fonts
  cache handlers and icons. No duplicate precache entries.
- `registerType: "autoUpdate"` → `skipWaiting()` + `clientsClaim()` in `sw.js`.
- Runtime caching: Google Fonts stylesheets (`StaleWhileRevalidate`) and webfonts
  (`CacheFirst`, 12 entries / 1 year).
- SPA routing: Workbox `navigateFallback: /index.html` matches the Firebase Hosting `**`
  rewrite, so deep links work online and offline after first load.

---

## 3. Configuration changes made

| File | Change |
|---|---|
| `vite.config.ts` | Added PWA `id`/`scope`/`lang`/`dir`/`categories`; PNG 192/512 + maskable + SVG icons; `includeManifestIcons: false` to avoid duplicate precache entries; PNG/ICO/WEBP in `globPatterns`; explicit `cleanupOutdatedCaches`; production source maps off; kept vendor chunking and 900 kB warning limit. |
| `index.html` | Added `color-scheme`, application name, format detection, mobile/Apple web-app meta, OG site/locale, Twitter card/title/description, PNG Apple touch icon, and a `<noscript>` fallback. |
| `package.json` | Added `engines` (`node: ^20.19.0 \|\| >=22.12.0`, `npm >=10`), author, keywords, repository/bugs placeholders; added `build:debug` and `verify` scripts. License remains `Apache-2.0`. |
| `tsconfig.json` | Added `forceConsistentCasingInFileNames`; kept strict mode and unused checks off (see source cleanup note). |
| `tsconfig.node.json` | Replaced the empty file with a real config for `vite.config.ts` (strict, bundler resolution, no emit). |
| `.github/workflows/ci.yml` | Node 22 (satisfies Vite 8), npm cache, `npm ci --no-audit --no-fund`, typecheck → test → build order, `CI=true`, 15-minute timeout, concurrency cancellation, production build artifact upload. No secrets. |
| `.gitignore` | Covers `node_modules/`, `dist/`, `dist-ssr/`, `.vite/`, `*.tsbuildinfo`, `.env*` (with `!.env.example`), coverage, `.firebase/`, caches, debug/npm logs, OS/editor noise. |
| `public/pwa-192x192.png` | **New** — standard 192×192 icon. |
| `public/pwa-512x512.png` | **New** — standard 512×512 icon. |
| `public/pwa-maskable-512x512.png` | **New** — full-bleed maskable icon. |
| `public/apple-touch-icon.png` | **New** — 180×180 opaque Apple touch icon. |
| `docs/QA_REPORT.md` | **New** — this report. |

No `src/**`, `firebase.json`, `firestore.rules`, `storage.rules`, `README.md` or other docs
were modified.

### CI validation

- Node 22 is compatible with Vite 8 (`^20.19.0 || >=22.12.0`).
- `actions/setup-node` npm cache keyed on `package-lock.json`.
- Steps run in the required order: install → typecheck → test → build.
- No repository secrets or environment variables are required for CI; the build runs in demo
  mode when Firebase values are absent.
- `dist` is uploaded as an artifact for inspection (7-day retention).

---

## 4. Release checklist

### Pre-deploy

- [ ] Confirm the Firebase project in `.firebaserc` (`allertable`) exists and is the intended
      project.
- [ ] Create the web app and provide **all** `VITE_FIREBASE_*` values at **build time**
      (`.env.local` locally, CI/deploy environment in the pipeline). Vite inlines them.
- [ ] Set `VITE_RECAPTCHA_SITE_KEY` for reCAPTCHA Enterprise.
- [ ] Enable App Check, register the production domain, and turn **enforcement on** for
      Firestore, Storage and Firebase AI Logic.
- [ ] Enable Anonymous + Google auth providers and add the Hosting domain to authorized domains.
- [ ] Create Firestore (production mode) and deploy rules/indexes:
      `firebase deploy --only firestore:rules,firestore:indexes`.
- [ ] Deploy Storage rules if Storage is used: `firebase deploy --only storage`.
- [ ] Enable AI Logic / Gemini Developer API backend and confirm the configured cloud model is
      available in the project region.
- [ ] Verify Remote Config defaults exist (cloud model name, on-device limit, feature flags).
- [ ] Build without Firebase env values and confirm the **demo mode** banner and sample menus
      work with no network.
- [ ] Add the live Hosting URL to README and add an absolute `og:image` (1200×630) plus
      `twitter:image`; relative/social SVG images are not reliable.
- [ ] Run `npm run verify` (typecheck + test + build) on the release commit.
- [ ] Confirm `dist/` contains no `.map`, `.env`, debug token assignment or API keys.
- [ ] Confirm `.gitignore` still excludes `.env*`, `dist/`, logs, coverage and `*.tsbuildinfo`.

### Deploy

```powershell
firebase login
firebase use allertable
firebase deploy --only firestore:rules,firestore:indexes,storage,hosting
```

- [ ] Deploy Hosting from the fresh `dist/` (`firebase.json` already points `public` at `dist`).
- [ ] Confirm the SPA rewrite returns `index.html` for a deep link such as `/result/demo`.

### Post-deploy smoke test

- [ ] Open the Hosting URL in a private window; the app loads and the service worker registers.
- [ ] Install the PWA (Chrome/Edge): name, icon and standalone display are correct.
- [ ] Go offline and reload: shell, saved data and sample menus still work.
- [ ] Scan a sample menu in demo mode; verify risk labels, evidence and waiter card.
- [ ] With Firebase configured, verify anonymous auth, a cloud inference call and the privacy
      receipt (`ON_DEVICE` / `IN_CLOUD` / `RULES` / `DEMO`).
- [ ] Verify App Check requests succeed with enforcement on (no 403s in the console).
- [ ] Verify a shared card link opens read-only and expires as designed.
- [ ] Check Hosting cache headers for hashed assets and `index.html`.
- [ ] Run Lighthouse mobile (targets: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95,
      SEO ≥ 90, PWA installable). Record scores.
- [ ] Mobile viewport check at 360×640, 390×844 and 412×915: no horizontal scroll, 44 px tap
      targets, safe-area insets, readable text at 200% zoom.
- [ ] Test iOS Safari: Apple touch icon, standalone launch, share/print card.

---

## 5. Known issues and recommendations

1. **Service-worker caching header (recommended fix, outside this scope).**
   `firebase.json` applies `Cache-Control: public, max-age=31536000, immutable` to every
   `*.js`, which includes `sw.js` and `registerSW.js`. Modern browsers bypass the HTTP cache
   for service-worker update checks, but serving the worker with `no-cache` is safer. Recommended
   additional header rule (owner of `firebase.json` should apply):
   ```json
   { "source": "/sw.js", "headers": [{ "key": "Cache-Control", "value": "no-cache" }] },
   { "source": "/registerSW.js", "headers": [{ "key": "Cache-Control", "value": "no-cache" }] },
   { "source": "/manifest.webmanifest", "headers": [{ "key": "Cache-Control", "value": "no-cache" }] }
   ```
2. **No social preview image.** OG/Twitter title, description and card type are present, but
   `og:image` / `twitter:image` are absent because the final Hosting URL and a 1200×630 asset
   are not available yet. Add both after deployment.
3. **Large Firebase vendor chunk.** 726.6 kB raw / 217.6 kB gzip. Acceptable for a PWA that
   precaches the shell, but it is the main performance cost. Future option: lazy-load Firestore
   and AI modules after first paint.
4. **Five unused imports in `src/`** (listed in §1). Harmless at runtime; clean up before
   enabling `noUnusedLocals`.
5. **README Node requirement is stale.** README says “Node 20+”; Vite 8 actually requires
   `^20.19.0 || >=22.12.0`. `package.json` engines now states the correct range. README is
   outside this task’s file scope.
6. **Root-path assumption.** Hosting at a sub-path requires changing Vite `base`,
   `start_url`/`scope`/`id`, icon paths and the Workbox fallback. Current config is correct for
   Firebase Hosting at the domain root.
7. **Google Fonts require network on first load.** They are runtime-cached for later visits and
   the CSS defines fallbacks; no blocking failure offline.
8. **No Lighthouse run in this environment.** Browser tooling was intentionally not used; the
   targets above are the release gate to run manually.

---

## 6. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `npm ci` / build fails with `EBADENGINE` | Node older than Vite 8’s minimum | Use Node `^20.19.0` or `>=22.12.0`; CI uses Node 22. |
| `TS6133` after enabling unused checks | Known unused imports in `src/` | Remove them first, then enable `noUnusedLocals`/`noUnusedParameters`. |
| Blank page on a deep link | Hosting rewrite or SW fallback missing | Confirm `firebase.json` `** → /index.html` and Workbox `navigateFallback`. |
| Old app after deploy | Service worker/cache serving stale shell | Hard reload, “Update on reload” in DevTools, or clear site data; apply the `sw.js` no-cache header. |
| AI Logic calls return 403 / `app-check` errors | App Check not initialized or enforcement mismatch | Set `VITE_RECAPTCHA_SITE_KEY`, register the domain, add the dev debug token in the App Check console, verify enforcement. |
| App runs in demo mode unexpectedly | `VITE_FIREBASE_*` missing at build time or `VITE_FORCE_MOCK=true` | Rebuild with the env values; env vars are inlined at build time, not read at runtime. |
| Cloud model errors | AI Logic / Gemini API not enabled, wrong model name, quota | Enable the API, check Remote Config model name and project quota. |
| PWA not installable | Missing 192/512 icons or manifest not served | Confirm PNG icons are in `dist/` and `manifest.webmanifest` returns 200 with the correct MIME type. |
| Precache build error about file size | A chunk exceeds Workbox’s 2 MiB default | Raise `workbox.maximumFileSizeToCacheInBytes` deliberately, or split the chunk. |
| Fonts flash or fail offline | Google Fonts blocked/not cached yet | Expected on first offline load; verify fallback fonts render and the runtime cache fills online. |
| Hosting URL works but assets 404 | Deployed under a sub-path with root-relative base | Set Vite `base` and manifest `start_url`/`scope` to the sub-path, then rebuild. |

---

## 7. Go / no-go

**GO** for hackathon submission.

- Typecheck, 29 unit tests and the production build are green.
- The production bundle is free of source maps, secrets and the App Check debug-token
  assignment.
- The PWA manifest, icons, precache, SPA fallback and immutable hashed assets are correct for
  root Firebase Hosting.
- CI is reproducible on Node 22 with no secrets.

Remaining work is deployment configuration, not code: provide the Firebase build-time env,
enforce App Check, deploy rules, publish the Hosting URL, add a social image, and run the
post-deploy/Lighthouse/mobile checks above.
