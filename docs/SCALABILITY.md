# Scalability, cost and operations

## Request volume

The common case — a short menu or a photo on a supported laptop — runs on-device. Marginal inference cost is **zero**, latency is local, and no menu content leaves the browser. Only dense, handwritten or foreign menus, translations and trip plans reach Gemini.

A rough per-user profile:

| Action | Route | Frequency |
|---|---|---|
| Menu photo (short) | on-device | common |
| Menu text < 4,500 chars | on-device | common |
| Long / foreign menu | cloud, chunked | occasional |
| Waiter card | cloud | occasional |
| Trip plan | cloud | rare |

Chunking caps each cloud call at ~5,200 characters, so a 20,000-character tasting menu is four bounded calls rather than one oversized prompt.

## Firestore

- Data is partitioned by `users/{uid}`; there is no global collection to hotspot.
- Reads are bounded: 25 readings, 100 saved dishes, one trip document.
- Writes are single-document `setDoc` with merge; the SDK's persistent cache absorbs offline writes.
- Shared cards are token-addressed `get`s. There is no list operation, so a card cannot be enumerated.
- Rules deny cross-user access and require `ownerUid` on create.

## Hosting and the client

- Static assets are content-hashed and cached immutably; `index.html` is `no-cache`.
- The service worker precaches the shell, so a returning user starts offline-capable.
- Firebase and React are split into separate chunks; the app chunk is ~200 kB.
- Images are normalised to ≤1500 px JPEG before inference, which bounds upload and token cost.

## Abuse and safety controls

- App Check (reCAPTCHA Enterprise) on AI Logic and Firestore.
- Anonymous auth by default; no open unauthenticated writes.
- Rules cap shared-card size (`lines ≤ 24`, `allergens ≤ 30`) and expiry (≤ 90 days).
- The model never receives name, contact details or history.
- The risk engine re-validates every response; a prompt injection cannot produce a “safe” verdict.

## Operations

- `firebase deploy --only firestore:rules,hosting` is the whole release.
- Remote Config changes the cloud model and on-device character limit without a deploy.
- The demo engine is deterministic, so screenshots and CI are stable.
- Tests cover the router and the risk engine; `npm run build` typechecks first.

## Known limits

- Gemini Nano availability varies by Chrome version, device and region; desktop Chrome is the primary target.
- On-device multimodal input accepts JPEG/PNG and has a 9,216-token window.
- Firestore's offline cache is per-browser; clearing site data removes local history.
- AllerTable is a decision aid, not a medical device.
