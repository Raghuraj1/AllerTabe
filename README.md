# AllerTable

**Order with confidence, anywhere.**

AllerTable is a travel-safe dining companion for people with food allergies. Photograph a menu — in any language — and get every dish ranked by risk, the exact questions to ask the kitchen, and a printable card that states your allergens in the server's language.

Built for the [#BuildHybridAI 2026](https://firebasehybridaihackathon.devpost.com/) hackathon with **Firebase AI Logic** running Gemini Nano on-device and Gemini in the cloud.

- **Live app:** _add your Hosting URL here_
- **Demo video:** _add your ≤3 min YouTube link here_
- **License:** Apache-2.0

---

## Why this exists

220–250 million people live with food allergy. Travel is where unfamiliar menus, hidden ingredients and language barriers combine into the highest-risk meals of their year. Existing translation apps translate words; they do not understand that _nam pla_ is fish sauce, that _kapi_ hides in curry paste, or that a shared fryer is the real risk.

AllerTable is built around one rule:

> **Deterministic rules decide the floor. A model can only raise the risk, never clear a dish.**

That is also the answer to the obvious objection — “would you trust a model with your child's life?” No. You trust a reviewable lexicon and cuisine priors, and use the model to widen the search across languages, handwriting and dense menus.

## What it does

| | |
|---|---|
| **Menu reading** | Photo, pasted text or one of five real-world sample menus. Dishes are extracted, then re-checked by a multilingual rule engine. |
| **Risk ranking** | Every dish gets `Avoid`, `High`, `Ask first`, `No flag` or `Not enough info`, with evidence, hidden-preparation warnings and questions to ask. |
| **Waiter card** | A polite card in 16 languages that names your allergens and asks about sauces, stocks, fryers and cross-contact. Print, copy or share a 30-day link. |
| **Trip planner** | Destination-specific cuisine risks, lower-risk orders and point-and-say phrases, saved as an offline pack. |
| **Privacy receipt** | Every reading shows whether it ran on-device, in the cloud or in local rules — and exactly what was sent. |
| **Offline first** | Firestore persistent cache, a PWA service worker and a deterministic engine mean the app still works with no signal. |

## Hybrid inference

One schema, two execution paths, chosen per request by a pure routing function.

```
                    ┌──────────────────────────────┐
   photo / text ───▶ │  planRoute() — pure function │
                    └──────────────┬───────────────┘
                                   │
          ┌────────────────────────┼─────────────────────────┐
          ▼                        ▼                         ▼
   PREFER_ON_DEVICE          PREFER_IN_CLOUD           ONLY_ON_DEVICE
   Gemini Nano (Chrome)      Gemini 3.5 Flash Lite     Nano, or local rules
   short text + photos       long / foreign menus      strict privacy & offline
          │                        │                         │
          └────────────────────────┴─────────────────────────┘
                                   ▼
                    deterministic risk engine (owns the verdict)
```

- **On-device** — Chrome's built-in Gemini Nano through Firebase AI Logic. Short menus and single photos stay local, so a medical condition never leaves the device. Structured output is enforced with `onDeviceParams.promptOptions.responseConstraint`.
- **Cloud** — Gemini 3.5 Flash Lite for dense, handwritten or foreign menus, translation and destination knowledge. Structured output uses `generationConfig.responseSchema`.
- **Chunking** — menus above the comfortable on-device window are split into ~5,200-character chunks and merged.
- **Fallback** — if Nano is missing, the SDK falls back inside the same `getGenerativeModel` call. If everything fails, the deterministic engine renders the menu with zero AI.

`inferenceSource` from the response (`on_device` / `in_cloud`) drives the privacy receipt, so the claim is observed rather than asserted.

## Safety model

1. **Dictionary floor.** A reviewable lexicon of 14 declarable allergens across 20+ languages (including CJK) can never be overridden by the model.
2. **Cuisine priors.** Fish sauce, shrimp paste, ghee, tahini, oyster sauce, shared fryers.
3. **Additive flags only.** Model output can raise a risk level; there is no code path where it lowers one.
4. **No “safe” verdict.** The best label is “No flag found”, always followed by what to confirm.
5. **Severity weighting.** A declared epinephrine allergy turns any match into `Avoid`.
6. **Deterministic fallback.** If inference fails, the same rules render the menu.

AllerTable is a decision aid, not a medical device. It never replaces an allergy action plan.

## Firebase services

| Service | Role |
|---|---|
| **Firebase AI Logic** | Hybrid on-device + cloud inference with a single API and structured output |
| **App Check** | reCAPTCHA Enterprise attestation on every AI Logic and Firestore request |
| **Cloud Firestore** | Profile, readings, saved dishes and trips under `users/{uid}`, with persistent offline cache |
| **Anonymous Auth → Google** | Works instantly, links to a Google account to sync across devices |
| **Remote Config** | Cloud model name, on-device character limit, feature flags — change behaviour without a deploy |
| **Hosting** | SPA with immutable asset caching and security headers |
| **PWA** | Installable, precached shell, offline packs |

Firestore rules deny all cross-user access; `sharedCards` is get-only by unguessable token, never listable, and expires.

## Run it locally

Requirements: Node 20+ and npm.

```bash
npm install
cp .env.example .env.local     # optional — omit to run the demo engine
npm run dev
```

Without Firebase configuration the app runs a **clearly labelled demo engine** that mirrors the live path, so judges can try every screen with no credentials and no Chrome flags.

```bash
npm test          # 29 unit tests for routing and the risk engine
npm run typecheck
npm run build
npm run preview
```

### Connect a Firebase project

1. Create a project in the [Firebase console](https://console.firebase.google.com/).
2. Add a **Web app** and copy the config values into `.env.local`.
3. Enable **Anonymous** and **Google** sign-in providers.
4. Create a **Firestore** database (production mode).
5. Register a **reCAPTCHA Enterprise** site key under **App Check**, then set `VITE_RECAPTCHA_SITE_KEY`.
6. Enable **AI Logic** and the **Gemini Developer API** backend.
7. Deploy rules and hosting:

```bash
npm i -g firebase-tools
firebase login
firebase use --add            # select your project, then update .firebaserc
firebase deploy --only firestore:rules,hosting
```

For local App Check debugging, the app sets `FIREBASE_APPCHECK_DEBUG_TOKEN` automatically in dev. Add the printed debug token to the App Check console.

### On-device model

Gemini Nano needs desktop Chrome 139+ with the Prompt API enabled:

```
chrome://flags/#prompt-api-for-gemini-nano-multimodal-input
```

Open **Settings → On-device model → Prepare** (a user gesture is required before `initializeDeviceModel()`). Without it, the app uses the cloud, then local rules.

## Architecture

```
src/
├─ ai/          Firebase init, AI Logic service, schemas, prompts, demo engine
├─ core/        Pure route planner (mode, chunking, expected source)
├─ data/        Firestore + localStorage store, anonymous/Google auth
├─ domain/      Types, 14-allergen lexicon, 15 cuisines, risk engine, samples
├─ lib/         Analysis orchestration, image normalisation, formatting
├─ state/       AppProvider: hydration, device warm-up, actions, toasts
├─ components/  Layout, onboarding, allergen editor, dish cards, privacy panel
├─ pages/       Dashboard, Scan, Result, WaiterCard, Trip, Saved, Profile, Settings, HowItWorks, SharedCard
└─ styles/      Design system (forest / cream / saffron, Fraunces + Inter)
```

More detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`docs/JUDGING.md`](docs/JUDGING.md) · [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md)

## Judging map

- **Technological implementation** — required `mode` per request, on-device structured output, cloud structured output, chunking, `inferenceSource` receipts, App Check, offline Firestore, deterministic fallback, 29 tests.
- **Design** — one flow from photo to ranked dishes; evidence, hidden risks and questions in place; print and share built in; a privacy receipt that makes the invisible visible.
- **Potential impact** — a genuine gap in the 344-project gallery: travel safety for a medical condition, in the language of the kitchen.
- **Quality of the idea** — not another chatbot. A safety architecture that answers “can I trust the model?” with “you trust the rules, and the model widens the search.”

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck + production build (PWA) |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | TypeScript only |
| `npm test` | Vitest (routing + risk engine) |

## Privacy

- Menu photos are resized and re-encoded on-device; they are **never** written to Firestore or Storage.
- The allergy profile is stored locally and in the user's own Firestore document. Only allergen **names and severity** are included in prompts — never name, contact details or history.
- Strict mode never calls the cloud; with no device model it degrades to local rules.
- Shared cards contain allergens and the card text only, expire after 30 days, and are not listable.

## License

Apache-2.0. See [`LICENSE`](LICENSE).
