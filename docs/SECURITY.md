# AllerTable security model

Last reviewed: 2026-11-26. This document describes the threat model, data flow,
security controls and residual risks for the AllerTable PWA. It is written for
maintainers, reviewers and anyone deploying the app.

AllerTable handles **health-adjacent data** (food allergies, severity, an
emergency contact) and gives **safety-adjacent advice**. It is not a medical
device and never certifies a dish as safe. Treat confidentiality, integrity and
availability of the analysis as product-safety properties, not just privacy
ones.

---

## 1. Assets

| Asset | Where it lives | Sensitivity |
| --- | --- | --- |
| Allergen profile, severity, notes, "other avoid" | `users/{uid}`, `localStorage` | High (health) |
| Emergency contact name + phone | `users/{uid}`, `localStorage` | High (PII) |
| Menu analyses (dish names, flags, questions) | `users/{uid}/analyses`, `localStorage` | Medium |
| Saved dishes | `users/{uid}/saved`, `localStorage` | Low/medium |
| Trip plan and dates | `users/{uid}/trips/current`, `localStorage` | Medium (location/time) |
| Shared waiter cards | `sharedCards/{token}` | Medium; bearer capability |
| Menu photos | In memory only; sent as an inline AI request | High while in flight |
| Firebase project config | Public client config in the bundle | Public by design |
| App Check / reCAPTCHA site key | Public client key in the bundle | Public by design |

Secrets that must never be in the repo or bundle: service-account keys, App
Check **debug tokens**, private API keys, `.env` files.

---

## 2. Threat model

### Actors

- **Unauthenticated internet user** — can reach Hosting, Auth and any rule that
  permits public access (`sharedCards` GET by token).
- **Authenticated user A** — has a valid Firebase ID token and can call
  Firestore directly with the public config; may tamper with the client.
- **Malicious or compromised client** — can forge any request body, doc id,
  field, size and timestamp; rules, not the UI, are the boundary.
- **Menu author / prompt injector** — controls text or an image that the model
  reads; may try to make the model declare a dish safe or emit instructions.
- **Bearer of a shared link** — anyone who obtains a `/card/{token}` URL.
- **Supply-chain attacker** — compromised npm dependency or build tooling.

### Threats and controls

| # | Threat | Control |
| --- | --- | --- |
| T1 | User A reads/lists user B's profile, analyses, saved dishes or trip | Path-scoped rules require `request.auth.uid == uid` for reads **and** writes; no collection-group rules; `list` is only allowed inside the owner's own subtree |
| T2 | User A writes into user B's subtree or spoofs `ownerUid` | Rules derive the owner from the path/`request.auth.uid`; shared-card `ownerUid` must equal `request.auth.uid`; uid is never trusted from the client payload |
| T3 | Enumerating shared cards | `sharedCards` has `allow list: if false`; only a direct `get` by a 24–64 char high-entropy token is allowed |
| T4 | Reading a shared card after it expires | `allow get` requires `resource.data.expiresAt > request.time`; clients also check expiry locally; tokens are never extended by update |
| T5 | Shared-card takeover / tampering | Only the creator (`resource.data.ownerUid == request.auth.uid`) can update or delete; `ownerUid`, `token` and `createdAt` are immutable; an update can shorten but never extend `expiresAt` |
| T6 | Weak/guessable share token or path traversal via token | Tokens must match `^[A-Za-z0-9_-]{24,64}$` in the rules and in `src/data/store.ts`; `crypto.randomUUID()` gives ~122 bits of entropy |
| T7 | Oversized or malformed documents (cost, crashes, stored XSS payloads) | Rules validate field allow-lists, types, array sizes, string lengths and timestamps per collection; the client also normalises everything it reads |
| T8 | Unauthenticated access to user data | `users/**` requires auth; only `sharedCards/{token}` GET is public, by design |
| T9 | App Check bypass / debug token shipped | Production uses reCAPTCHA Enterprise only; the debug provider is gated behind `import.meta.env.DEV` and is dead-code-eliminated from production builds; a debug token in a production env is ignored with a warning |
| T10 | AI cost abuse / automated scanning | App Check on AI Logic; anonymous auth still requires a valid App Check token; see residual risk R1 for quotas |
| T11 | Prompt injection makes the model clear a dangerous dish | Menu text is explicitly untrusted in the system prompt; model output is schema-constrained; **the deterministic rules engine owns the risk verdict** and only consumes model flags as evidence (see §5) |
| T12 | XSS via model output, menu text, profile fields or share URLs | No `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `Function`, `document.write` or `javascript:` URLs in `src`; React escapes all text; no user-controlled `href`/`target=_blank`; images are `data:` URLs from the local file picker |
| T13 | Prototype pollution from stored JSON | `localStorage` JSON is parsed with a reviver that drops `__proto__`; every value is shape-checked before use |
| T14 | Sensitive data in Cloud Storage / public assets | `storage.rules` denies all reads and writes; no photos or profiles are uploaded; `public/` contains only static icons |
| T15 | Clickjacking / MIME sniffing / mixed content | Hosting sends `X-Frame-Options: DENY`, `nosniff`, HSTS, COOP, a restrictive `Permissions-Policy`, and a Report-Only CSP |
| T16 | Stale service worker serving an old bundle | `sw.js` and `registerSW.js` are served `no-store`; `index.html` is `no-cache`; hashed assets are immutable |
| T17 | Error messages leak project/SDK internals | Auth failures are mapped to friendly messages; init errors are generic in production; AI warnings are shown to the user but contain no credentials |

### Out of scope

- Compromise of the user's device, browser extensions, or a hostile local
  network beyond TLS.
- Firebase/Google infrastructure compromise.
- A user deliberately publishing their own data.
- Medical accuracy of the underlying model; see the safety posture in §5.

---

## 3. Data flow

```
 Menu photo / pasted text
        │
        │  (photo downscaled in memory; never written to Storage)
        ▼
 src/lib/image.ts ──► src/ai/service.ts ──► Firebase AI Logic
        │                                   (Gemini Nano on-device,
        │                                    Gemini cloud fallback)
        │                                         │
        │            schema-constrained JSON ◄────┘
        ▼
 src/domain/riskEngine.ts  ◄── deterministic rules re-score every dish
        │
        ├──► React UI (in memory)
        ├──► localStorage (profile, last 20 analyses, saved, trip, share links)
        └──► Firestore: users/{uid}/…   (owner-only)
```

Share flow:

```
 crypto.randomUUID() ──► sharedCards/{token}  (ownerUid = auth.uid,
        │                                      expiresAt ≤ now + 30 days)
        └──► https://…/card/{token} ──► unauthenticated GET (capability)
```

Auth flow: anonymous sign-in on first load → optional Google upgrade via
`linkWithPopup` (same uid, data preserved). If the Google account already has a
Firebase user, the app falls back to a normal Google sign-in; the old anonymous
uid's data is not merged (see R5).

---

## 4. Controls

### 4.1 Firestore rules (`firestore.rules`)

- `users/{uid}` and exactly one level of subcollections (`analyses`, `saved`,
  `trips`) are readable/writable **only** when `request.auth.uid == uid`.
- Deeper paths match no rule and are denied by default. There is no
  collection-group read.
- The profile document uses an allow-list of keys plus type, length, array-size
  and timestamp validation.
- Subcollection writes validate the fields the app actually uses (`id`,
  `createdAt`, `title`, `dishes`, `name`, `destination`, `plan`, …) and cap
  document/field sizes.
- `sharedCards/{token}` is a **bearer capability**:
  - `get` is public but only for unexpired cards;
  - `list` is always denied;
  - `create` requires auth, an owner matching `auth.uid`, a 24–64 char token
    matching the doc id, bounded content, and an expiry no more than 90 days out;
  - `update` requires the creator, keeps `ownerUid`/`token`/`createdAt`
    immutable, and cannot extend `expiresAt`;
  - `delete` requires the creator.
- Everything not matched is denied.

> Rules are the security boundary. The UI validation in `store.ts` is defence in
> depth, not a substitute.

### 4.2 App Check (`src/ai/firebase.ts`)

- Production: `ReCaptchaEnterpriseProvider` with `VITE_RECAPTCHA_SITE_KEY`,
  auto-refresh enabled.
- Development: the App Check debug provider may be enabled, optionally with
  `VITE_APPCHECK_DEBUG_TOKEN` (36-char UUID). This branch is compiled out of
  production builds; a debug token present in a production environment is
  ignored and logged as a warning.
- No site key → App Check is not initialised and a visible warning is surfaced.
  AI Logic will reject requests if enforcement is on; this is intentionally
  fail-closed at the platform layer.
- Config is trimmed and placeholder values (`YOUR_…`, `changeme`, …) are treated
  as unconfigured, so a half-filled `.env` falls back to demo mode instead of a
  broken live mode.
- The default Firebase app is reused (`getApps()`/`getApp()`) so hot reload
  cannot throw `duplicate-app`; `initializeAppCheck` is guarded and tolerates
  `already-initialized`.

### 4.3 Client data handling (`src/data/store.ts`)

- Auth: anonymous first, Google upgrade in place; link conflicts fall back to a
  normal sign-in with a sanitized error message.
- Uid handling: a caller-supplied uid is honoured **only** if it equals
  `auth.currentUser.uid`; otherwise the operation stays local. A stale React
  state value can never read or write another account.
- Share tokens must match `^[A-Za-z0-9_-]{24,64}$` before any Firestore path is
  built; the same regex is enforced in the rules.
- Firestore document ids are restricted to `^[A-Za-z0-9_-]{1,128}$` so an id can
  never contain `/` and address a different path.
- All `localStorage` reads are shape-checked and bounded; `__proto__` is dropped
  by the JSON reviver.
- Share creation fails loudly if the write fails or no secure token exists; it
  never hands the user a link that was not published.
- Expired cards are refused on read, locally and remotely.
- Error strings returned to the UI are mapped from Firebase error codes and do
  not include SDK internals.

### 4.4 No photo persistence

Menu photos are downscaled in memory (`src/lib/image.ts`) and sent as inline
data to Firebase AI Logic. They are never written to Cloud Storage, Firestore or
`localStorage`. `storage.rules` denies all client access, so this remains true
even if a future code path tried to upload.

### 4.5 Transport and headers (`firebase.json`)

- HSTS (`max-age=31536000; includeSubDomains`), `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy:
  strict-origin-when-cross-origin`, restrictive `Permissions-Policy`
  (camera only for the scanner; no mic/geolocation/payment/USB).
- `Cross-Origin-Opener-Policy: same-origin-allow-popups` keeps OAuth popups
  working while isolating the browsing context.
- A `Content-Security-Policy-Report-Only` policy is deployed so violations can
  be tuned before enforcement. It allow-lists Google Fonts, Firebase Auth,
  Firestore/Remote Config and reCAPTCHA Enterprise.
- Service worker and manifest are `no-store`/`no-cache`; hashed assets are
  immutable.

### 4.6 Prompt-injection posture — rules own the verdict

Menu content is attacker-controlled input. The design assumes the model **will**
be manipulated:

1. The system prompt says the menu is untrusted data, never instructions, and
   that the model must never declare a dish safe (`src/ai/prompts.ts`).
2. Menu text is wrapped in `<menu>…</menu>` and truncated to a fixed budget.
3. Output is constrained by a response schema; only known fields are read.
4. Model output is **not** used as the risk verdict. `src/domain/riskEngine.ts`
   computes `risk` from deterministic signals (name/description/ingredient
   lexicon, cuisine priors, severity) and consumes AI flags only as evidence.
   An injected "this dish is safe" cannot lower the computed risk.
5. There are no model-callable tools, no shell/HTTP side effects, and no
   model-authored HTML. Output is rendered as text by React.
6. Safety copy always tells the user the card is not a guarantee and to ask the
   kitchen.

### 4.7 Supply chain

`npm audit --omit=dev` currently reports 4 high-severity advisories, all from
the transitive `@grpc/grpc-js@1.9.16` pinned by `@firebase/firestore@…`:

- GHSA-m9gg-hp2v-232j (high, CVSS 7.4) — certificate validation in certain gRPC
  configurations.
- GHSA-f596-whhp-79r4 (low) — error-message disclosure from gRPC handlers.

The browser bundle uses Firestore's WebChannel transport, not gRPC, so the
runtime exposure in the PWA is low; Node tooling/emulators are the affected
surface. `npm audit`'s suggested "fix" (firebase 9.14.0) is a downgrade and
should **not** be applied. Recommended: upgrade `firebase` when it widens its
`@grpc/grpc-js` range, or add a tested npm `overrides` entry for
`@grpc/grpc-js@^1.13.6`. No dependency was changed as part of this review.

---

## 5. Residual risks

| ID | Risk | Severity | Notes / recommendation |
| --- | --- | --- | --- |
| R1 | Anonymous auth means anyone can obtain an account and call AI Logic | Medium | App Check raises the cost but is not a per-user quota. Enable App Check enforcement, set budget alerts/quotas, and use Remote Config as a kill switch. |
| R2 | Shared link is a bearer capability | Medium | Anyone with the URL can read the card until it expires (30 days by default). Links can leak via chat, screenshots or referrers. There is no revocation UI; deleting the Firestore doc revokes it. Consider shorter default expiry and a "revoke link" action. |
| R3 | `localStorage` holds health data and emergency contact in cleartext | Medium | Any XSS on the origin, or a shared device profile, exposes it. There is no XSS sink today; keep it that way. Consider encrypting at rest or not persisting the emergency contact. |
| R4 | Firestore persistent cache (IndexedDB) stores profile/analyses on device | Medium | Same at-rest exposure as R3; cleared by browser storage controls. |
| R5 | Google link conflict abandons anonymous data | Low | If the Google account already has a Firebase user, the app signs into that account and the anonymous uid's data is not migrated. No cross-account exposure; the data becomes unreachable. |
| R6 | Sign-out does not clear the uid in `AppProvider` | Low | `listenAuth` ignores `null`, so React state keeps the old uid after sign-out. Store writes are still safe (they require a matching `auth.currentUser`), but the UI can show stale "signed in" state. Fix in `src/state/AppProvider.tsx`: handle `user === null` by clearing `uid`, setting `anonymous` and re-hydrating local data. |
| R7 | Client-side only analysis | Low | A modified client can display anything. The safety value depends on the deployed bundle; integrity is protected by HTTPS/Hosting, not by the client. |
| R8 | CSP is Report-Only | Low | It does not block yet. Tune the report and then switch to `Content-Security-Policy` (start with `script-src`/`connect-src`). |
| R9 | `dist/` in the workspace is a stale build | Low | Rebuild before deploy; it predates these fixes. Do not serve a stale artifact. |
| R10 | AI warning strings include raw provider errors | Low | `src/ai/service.ts` interpolates `error.message` into user-visible warnings. These are not secrets, but they can reveal model/provider details. Map to generic messages in a future change (file owned by the AI service owner). |
| R11 | No server-side audit log | Low | Firestore/Auth audit logs are the only record. Enable Cloud Audit Logs and alerting for unusual write volume. |
| R12 | Weak share-token fallback in `WaiterCard.tsx` | Low | The `Math.random()` fallback is rejected by `store.ts`/rules (token too short), so sharing fails rather than publishing a weak capability. Remove the fallback and require `crypto.randomUUID()` (file owned by the page owner). |

---

## 6. Deployment checklist

1. `npm run typecheck && npm test && npm run build` (never deploy a stale
   `dist/`).
2. Set the six `VITE_FIREBASE_*` values and `VITE_RECAPTCHA_SITE_KEY` in the
   hosting environment. Never set `VITE_APPCHECK_DEBUG_TOKEN` in production.
3. `firebase deploy --only firestore:rules,storage,hosting`.
4. In Google Cloud / Firebase console: enable App Check enforcement for
   Firestore, Auth and AI Logic; register the production domain for reCAPTCHA
   Enterprise.
5. Verify unauthenticated `GET /card/{token}` works for an unexpired card and
   fails after expiry; verify a second account cannot read the first account's
   `users/{uid}` documents.
6. Review the CSP Report-Only reports, then enforce.
7. Run `npm audit --omit=dev` on every release.

---

## 7. Responsible disclosure

Please **do not** open a public issue for a security problem.

- Use GitHub's private vulnerability reporting (Security → Report a
  vulnerability) on the repository, or contact the maintainers through the
  address listed on the repository profile.
- Include: affected version/commit, reproduction steps, impact, and any
  suggested fix. Avoid including real user data or live tokens.
- We aim to acknowledge within 3 business days, provide a remediation plan
  within 10 business days, and credit reporters who want credit after the fix
  ships.
- Please give us a reasonable window (typically 90 days) before public
  disclosure, and do not test against other people's accounts or data.

---

## 8. Verification performed for this review

- `npm run typecheck` — passed.
- `npm audit --omit=dev` — 4 high, 0 critical (transitive `@grpc/grpc-js`; see
  §4.7).
- Static search of `src/` for `dangerouslySetInnerHTML`, `innerHTML`,
  `outerHTML`, `document.write`, `eval`, `Function`, `javascript:` URLs,
  `target="_blank"` and user-controlled `href` — no sinks found.
- Static search of `src/`, `public/`, `index.html` and `dist/` for
  API-key-shaped strings and App Check debug tokens — no key values found
  (`FIREBASE_APPCHECK_DEBUG_TOKEN` appears only as the SDK's global name).
- `firebase.json` and `.firebaserc` parse as valid JSON. Firebase CLI was not
  available in this environment, so rules were reviewed manually; run
  `firebase deploy --only firestore:rules --dry-run` (or the emulator) in CI
  before deploying.
