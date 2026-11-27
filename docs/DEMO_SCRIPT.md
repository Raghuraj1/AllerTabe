# Demo script — 3 minutes

Record at 1440×900 or a phone viewport. Keep the browser at 100% zoom.

## 0:00 — The problem (20s)

> “220 million people live with food allergy. At home, they know the menu. Abroad, they are reading words they do not know, in a kitchen they cannot see. Translation apps translate the words — they do not know that nam pla is fish sauce, or that kapi is hiding in the curry paste.”

Show the AllerTable home screen.

## 0:20 — One photo, every dish ranked (45s)

1. Tap **Try a sample menu** → Bangkok street food.
2. Point at the **Planned route** panel: *“Short menu, Nano is available, so this stays on-device.”*
3. Tap **Analyse this menu**.
4. Land on the result: **6 dishes to avoid**.
5. Open **Satay Gai**: peanut match, hidden garnish, the exact questions.
6. Point at the privacy receipt: *“This is what actually moved.”*

## 1:05 — The card that speaks for you (35s)

1. Tap **Waiter card**.
2. Switch to **Japanese**.
3. Show the card: allergens, cross-contact, “I carry epinephrine”.
4. Tap **Print** → show the print preview (Save as PDF for offline).
5. Tap **Share link** → copy the 30-day read-only URL.

## 1:40 — Travel mode (30s)

1. Go to **Trip**.
2. Destination: **Tokyo**; cuisine: Japanese.
3. Build the plan: risks, lower-risk orders, four point-and-say phrases.
4. **Save offline pack**.
5. Turn off Wi-Fi in the recording; reload; show the pack still there.

## 2:10 — The architecture (40s)

1. Open **How it works**.
2. Scroll the routing table: on-device for short/photo, cloud for long/foreign, strict mode never calls the cloud.
3. Read the invariant aloud: *“Rules decide the floor. A model can only raise the risk.”*
4. Show the exact `getGenerativeModel` call in the appendix.
5. Open **Settings**: App Check, model, Remote Config limit, data export.

## 2:50 — Close (10s)

> “AllerTable is not a chatbot that says your food is safe. It is a safety tool that tells you what to ask, in the language of the kitchen — and keeps your medical condition on your device. Order with confidence, anywhere.”

## B-roll / fallback

- If Nano is not installed, say so and show the cloud path — the receipt will say `IN_CLOUD`. The point is that the app reports it honestly.
- If the network is unavailable, show the deterministic fallback and the offline pack.
- Keep a pre-recorded take with the Bangkok menu in case a live demo stalls.
