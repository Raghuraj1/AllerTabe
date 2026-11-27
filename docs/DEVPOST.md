# Devpost submission copy

Use this as the source text for the #BuildHybridAI 2026 submission. Replace the bracketed links before publishing.

## Project name

AllerTable

## Tagline

Order with confidence, anywhere.

## Short description

A travel-safe dining companion for people with food allergies. Photograph any menu — in any language — and get every dish ranked by risk, the questions to ask the kitchen, and a printable card that states your allergens in the server's language.

## Inspiration

220–250 million people live with food allergy, and travel is where unfamiliar menus, hidden ingredients and language barriers combine into the highest-risk meals of their year. Translation apps translate words; they do not know that *nam pla* is fish sauce, that *kapi* hides in curry paste, or that a shared fryer is the real risk.

## What it does

- Reads a menu from a photo, pasted text or a real-world sample.
- Ranks every dish: **Avoid**, **High**, **Ask first**, **No flag**, **Not enough info**.
- Shows evidence, hidden-preparation warnings and the exact questions to ask.
- Writes a polite waiter card in 16 languages; print, copy or share a 30-day link.
- Builds a destination trip plan with lower-risk orders and point-and-say phrases, saved for offline.
- Shows a privacy receipt for every reading: on-device, cloud, or local rules.

## How we built it

AllerTable is a Vite + React 19 + TypeScript PWA on Firebase.

**Hybrid inference.** A pure routing function weighs input size, modality, network, privacy mode and device availability, then picks a Firebase AI Logic `InferenceMode` per request:

- `PREFER_ON_DEVICE` for short menus and single photos — Gemini Nano in Chrome, so a medical condition never leaves the device. Structured output uses `onDeviceParams.promptOptions.responseConstraint`.
- `PREFER_IN_CLOUD` for dense, handwritten or foreign menus, translation and trip knowledge — Gemini 3.5 Flash Lite with `generationConfig.responseSchema`.
- `ONLY_ON_DEVICE` for strict privacy and offline use.

One JSON schema drives both paths. Menus above the comfortable on-device window are chunked and merged. The response's `inferenceSource` drives the privacy receipt, so the claim is observed rather than asserted.

**Safety.** Deterministic rules decide the floor and a model can only raise the risk. A reviewable lexicon of 14 allergens across 20+ languages, plus cuisine priors for fish sauce, shrimp paste, ghee, tahini, oyster sauce and shared fryers, re-checks every dish. There is no code path where a model lowers a risk or declares a dish safe. If inference fails, the same engine renders the menu.

**Firebase.** App Check with reCAPTCHA Enterprise, anonymous auth that links to Google, Firestore with persistent offline cache, Remote Config for model and limits, Hosting with security headers, and a PWA service worker.

**Demo mode.** Without Firebase configuration the app runs a labelled deterministic engine that mirrors the live path, so every screen can be tried with no credentials.

## Challenges

The hard part was not prompting; it was making the model's output *non-authoritative*. We separated extraction (model) from judgement (rules), made model flags additive-only, and refused a "safe" label at the type level. The second challenge was honest provenance: Firebase reports `on_device` / `in_cloud` per response, so the UI can show what actually happened instead of what we hoped.

## Accomplishments

- A real safety invariant, enforced in code and covered by tests.
- One schema, two execution paths, with chunking and graceful degradation.
- A complete product: onboarding, scanning, results, cards, trips, saved dishes, settings, sharing, print, offline.
- 29 unit tests for routing and risk.
- A demo that works without a single credential.

## What we learned

Hybrid inference is not just a cost optimisation. For a medical condition, it is the privacy model: the sensitive input stays local, and the cloud is used only when it adds something the device cannot. Also: judges (and users) trust a system that states its limits more than one that promises safety.

## What's next

- Expand the lexicon with community review and per-region variants.
- Add restaurant-side cards and a QR handoff.
- Bring the same rules-floor architecture to medication labels and ingredient lists.
- Evaluate on-device availability across Android Chrome.

## Built with

Firebase AI Logic, Gemini Nano, Gemini 3.5 Flash Lite, Firebase App Check, Cloud Firestore, Firebase Auth, Remote Config, Firebase Hosting, React 19, TypeScript, Vite, vite-plugin-pwa, Vitest, Lucide.

## Links

- Live app: [Hosting URL]
- GitHub: [public repo URL]
- Demo video: [YouTube URL, ≤ 3 minutes]

## Submission checklist

- [ ] Public repo with Apache-2.0 `LICENSE` visible at the root
- [ ] Hosting URL live and reachable signed out
- [ ] App Check enforced in the Firebase console
- [ ] Firestore rules deployed
- [ ] Demo video ≤ 3:00, public on YouTube
- [ ] Text description pasted into Devpost
- [ ] Every team member added to the Devpost project
- [ ] Submitted before **Nov 30, 2026, 2:00 PM PT**
