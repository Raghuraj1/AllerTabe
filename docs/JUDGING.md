# Judging map — #BuildHybridAI 2026

Criteria are equally weighted. This is where each one is demonstrated.

## 1. Technological implementation

| Requirement | Where | Why it matters |
|---|---|---|
| Hybrid inference (required) | `src/ai/service.ts` | `getGenerativeModel(ai, { mode, onDeviceParams, inCloudParams })` — `mode` is required on every call |
| On-device model | `initializeDeviceModel()` in `service.ts`, Settings page | Real Gemini Nano via Firebase AI Logic, with download progress and availability checks |
| Structured output on-device | `onDeviceParams.promptOptions.responseConstraint` | Constrained decoding, not prompt begging |
| Structured output in cloud | `generationConfig.responseSchema` | One schema, both paths |
| Observed provenance | `response.inferenceSource` → privacy receipt | The UI reports where it ran instead of asserting it |
| Chunking | `chunkText()` + merge in `service.ts` | Long tasting menus stay inside a safe context |
| App Check | `initializeAppCheck` + reCAPTCHA Enterprise | Required for AI Logic in production |
| Remote Config | `src/ai/config.ts` | Model name and on-device limit without a redeploy |
| Firestore offline | `persistentLocalCache` | Real offline behaviour, not a spinner |
| Deterministic fallback | `riskEngine.ts` | The app is useful with zero AI |
| Tests | 29 Vitest cases | Routing and safety invariants are pinned |

## 2. Design

- **One flow:** photo → ranked dishes → evidence → question → card. No dashboard maze.
- **Risk is legible:** colour, label, score, matched terms, hidden risks, and the exact sentence to say.
- **The kitchen is the interface:** the waiter card is printable, copyable, shareable and in 16 languages, with RTL support.
- **Privacy is visible:** the receipt shows characters sent, images sent, and whether the profile was included.
- **Craft:** Fraunces + Inter, forest/cream/saffron palette, responsive shell, print styles, accessible focus states, reduced-motion support.
- **Honesty in the UI:** “No flag found” instead of “safe”; limits stated on the How it works page.

## 3. Potential impact

- 220–250 million people live with food allergy; accidental exposure is the dominant risk.
- Travel multiplies risk: unfamiliar language, hidden ingredients, shared fryers, no familiar brands.
- The competitive scan of 344 gallery projects found heavy saturation in PII redaction, scam checkers, notes/summarizers, study apps and contract explainers. Travel safety for a medical condition was a genuine gap.
- The offline pack and printable card work where roaming is expensive and signal is poor — the exact conditions of the problem.
- The architecture generalises: the same “rules floor + model ceiling” pattern applies to medication labels, ingredient lists and accessibility.

## 4. Quality of the idea

The obvious objection to AI in allergy safety is trust. AllerTable answers it structurally, not with a disclaimer:

- The model cannot lower a risk.
- The model cannot say “safe”.
- The rules are reviewable and multilingual.
- The app works when the model does not.
- The receipt proves where each answer came from.

That is a product idea, not a wrapper: hybrid inference is not a cost trick here, it is the privacy model for a medical condition.

## Demo checklist (what judges should try)

1. Open the app with no configuration — the demo engine is labelled and every screen works.
2. Scan the Bangkok sample: 6 dishes to avoid, hidden fish sauce and shrimp paste, questions per dish.
3. Open a dish: evidence, “often missed”, questions, save.
4. Generate a waiter card in Japanese or Spanish; print preview; share link.
5. Build a Tokyo trip plan; save the offline pack.
6. Open Settings: model, App Check, privacy mode, data export.
7. Open How it works: the routing table and the exact SDK call.
