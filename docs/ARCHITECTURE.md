# Architecture

## The one invariant

> Deterministic rules decide the floor. A model can only raise the risk.

`analyseDish()` in `src/domain/riskEngine.ts` is the only place a risk level is assigned. It takes model output as **evidence**, never as a verdict:

1. Normalise the dish name, description and ingredients (accent-folded, lowercased, CJK preserved).
2. Match against a reviewable lexicon of 14 allergens across 20+ languages.
3. Add cuisine priors (fish sauce, shrimp paste, ghee, tahini, oyster sauce, shared fryers).
4. Merge model `allergenFlags`, keeping only **raising** signals.
5. Compute a severity-weighted score, then map it to `avoid` / `high` / `caution` / `low` / `unknown`.

A dish with no description cannot be `low`; it is `unknown`. A model claim of “unlikely” cannot remove a lexicon match.

## Request lifecycle

```
Scan page
  ├─ image? → resize ≤1500px, JPEG, on-device (src/lib/image.ts)
  ├─ text?  → trim to prompt-safe size
  └─ planRoute(input)                       src/core/router.ts
        ├─ privacyMode = strict → ONLY_ON_DEVICE
        ├─ offline               → ONLY_ON_DEVICE
        ├─ long / foreign menu   → PREFER_IN_CLOUD (+ chunk)
        └─ short / photo         → PREFER_ON_DEVICE
              │
              ▼
      generateJson()                        src/ai/service.ts
        ├─ live: getGenerativeModel(ai, { mode, inCloudParams, onDeviceParams })
        ├─ demo: mock engine (labelled)
        └─ failure: deterministic rules
              │
              ▼
      analyseMenu()                         src/domain/riskEngine.ts
              │
              ▼
      saveAnalysis()                        src/data/store.ts
        ├─ localStorage immediately
        └─ Firestore users/{uid}/analyses/{id} (offline-persisted)
```

## Why the router is a pure function

`planRoute()` takes plain data and returns `{ mode, expectedSource, chunk, initDevice, reason }`. No SDK, no DOM, no network. That makes the most important behaviour in the app unit-testable (11 tests) and lets the UI explain the decision before a request is made.

Modes map directly to Firebase AI Logic's `InferenceMode`:

| Plan | Firebase mode | Meaning |
|---|---|---|
| `prefer_on_device` | `PREFER_ON_DEVICE` | Try Nano; the SDK falls back to cloud inside the same call |
| `prefer_in_cloud` | `PREFER_IN_CLOUD` | Cloud first; Nano is a fallback |
| `only_on_device` | `ONLY_ON_DEVICE` | Never call the cloud; rules if no Nano |
| `cloud_only` | `ONLY_IN_CLOUD` | Strictly cloud (not currently selected) |

## One schema, two paths

`src/ai/schemas.ts` exports a single `SchemaRequest` per task. It is passed to:

- `inCloudParams.generationConfig.responseSchema` (Gemini structured output), and
- `onDeviceParams.promptOptions.responseConstraint` (Nano constrained decoding).

The same JSON shape is validated again by the risk engine, so a malformed or adversarial response cannot produce a “safe” verdict.

## State and persistence

`AppProvider` hydrates in this order:

1. `localStorage` (instant, works signed out and offline)
2. Firebase anonymous session
3. Firestore snapshot with persistent local cache

Every mutation writes local first, then Firestore. A failed write is queued by the SDK's offline cache rather than lost. Signing in with Google links the anonymous uid, keeping history.

## Privacy receipt

`MenuAnalysis.privacyReceipt` records:

- `source` — `ON_DEVICE` | `IN_CLOUD` | `RULES` | `DEMO`
- characters sent, image count, whether profile fields were included
- the router's human-readable reason

The source comes from `response.inferenceSource`, normalised from Firebase's lowercase values. The UI never claims “on-device” without that evidence.

## Failure modes

| Failure | Behaviour |
|---|---|
| No Firebase config | Demo engine, labelled on every screen |
| App Check missing | Warning in Settings; AI Logic may reject; rules still work |
| Nano not installed | SDK falls back to cloud, or rules in strict mode |
| Offline | Firestore cache + local rules; trip packs still readable |
| Model returns junk | Schema parse fails → deterministic rules |
| Quota exhausted | Error toast; local rules still produce a reading |

## Scaling notes

- Firestore is partitioned by `users/{uid}`; reads are limited to 25 readings and 100 saved dishes.
- Shared cards are token-addressed and expire; there is no collection scan.
- Hosting assets are immutable and served from the CDN; the shell is precached by the service worker.
- AI Logic calls are per-user and App Check attested. On-device routing keeps marginal cost near zero for the common case.
- The rule engine is O(dishes × allergen terms) with a small constant; it runs comfortably on a phone.
