import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Cpu,
  Cloud,
  Database,
  FlaskConical,
  Languages,
  Lock,
  ScanLine,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  WifiOff
} from "lucide-react";
import { SourceChip } from "../components/Layout";

const ROUTES = [
  {
    request: "Menu photo",
    path: "PREFER_ON_DEVICE",
    source: "ON_DEVICE" as const,
    why: "A single image fits the multimodal on-device window. If Nano is missing or busy, the SDK falls back to the cloud in the same call."
  },
  {
    request: "Short menu text",
    path: "PREFER_ON_DEVICE",
    source: "ON_DEVICE" as const,
    why: "Under the 4,500-character comfort limit, local inference is private, free and fast. The profile never leaves the device."
  },
  {
    request: "Long tasting menu",
    path: "PREFER_IN_CLOUD + chunking",
    source: "IN_CLOUD" as const,
    why: "Above the limit, the request is split into ~5,200-character chunks so no single call exceeds a comfortable context window."
  },
  {
    request: "Waiter card",
    path: "PREFER_IN_CLOUD",
    source: "IN_CLOUD" as const,
    why: "Idiomatic translation matters more than marginal cost, and the result is cached on the device for offline use."
  },
  {
    request: "Trip plan",
    path: "PREFER_IN_CLOUD",
    source: "IN_CLOUD" as const,
    why: "Broad local knowledge about a destination is a cloud strength. Only the destination, dates, cuisine and allergen names are sent."
  },
  {
    request: "Strict privacy",
    path: "ONLY_ON_DEVICE",
    source: "RULES" as const,
    why: "The router refuses the cloud entirely. If no model exists, the local rule engine still produces a result."
  }
];

export function HowItWorks() {
  return (
    <div className="stack" style={{ gap: 24 }}>
      <header className="page-head">
        <div>
          <div className="eyebrow">How it works</div>
          <h1>One router. Two models. One rule.</h1>
          <p className="lede" style={{ marginTop: 10 }}>
            AllerTable is built on a simple safety posture: <strong>deterministic rules decide the
            floor, and a model can only raise it.</strong> The router then chooses the cheapest,
            most private place to run each request.
          </p>
        </div>
      </header>

      <section className="steps">
        <div className="step">
          <span className="step-num">1</span>
          <h3>Normalise the input</h3>
          <p>
            Photos are resized to ≤1500 px and re-encoded as JPEG on the device. Text is trimmed to a
            prompt-safe size. The allergy profile is reduced to allergen names and severity.
          </p>
        </div>
        <div className="step">
          <span className="step-num">2</span>
          <h3>Route the request</h3>
          <p>
            A pure function weighs input size, modality, network, privacy mode and device
            availability. It returns one of four Firebase AI Logic modes and a human-readable reason.
          </p>
        </div>
        <div className="step">
          <span className="step-num">3</span>
          <h3>Extract, then judge</h3>
          <p>
            The model returns structured JSON of dishes and flags. A separate rule engine re-checks
            every dish against a multilingual lexicon and cuisine priors — and owns the final risk.
          </p>
        </div>
      </section>

      <section className="card card-pad">
        <div className="card-head">
          <div>
            <div className="card-title">The routing table</div>
            <div className="card-note">Same code path in demo and live mode.</div>
          </div>
          <span className="chip chip-forest">
            <Cpu />
            Firebase AI Logic
          </span>
        </div>

        <div className="stack-sm">
          {ROUTES.map((route) => (
            <div
              key={route.request}
              className="receipt"
              style={{ display: "grid", gap: 8, gridTemplateColumns: "1fr", padding: 14 }}
            >
              <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
                <strong style={{ fontSize: "0.92rem" }}>{route.request}</strong>
                <SourceChip source={route.source} />
              </div>
              <div className="mono" style={{ fontSize: "0.74rem", color: "var(--forest-700)" }}>
                {route.path}
              </div>
              <p className="small muted" style={{ lineHeight: 1.55 }}>{route.why}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <section className="card card-pad">
          <div className="card-head">
            <div>
              <div className="card-title">Why a model cannot clear a dish</div>
              <div className="card-note">The safety layer is not a prompt.</div>
            </div>
            <ShieldCheck size={18} style={{ color: "var(--forest-600)" }} />
          </div>
          <div className="stack-sm">
            {[
              ["Dictionary floor", "Matches from a reviewable lexicon of 14 allergens across 20+ languages can never be removed by the model."],
              ["Cuisine priors", "Deterministic notes for fish sauce, ghee, shrimp paste, tahini, oyster sauce and shared fryers."],
              ["Additive flags only", "Model output can raise a risk level. There is no code path where it lowers one."],
              ["No \"safe\" verdict", "The best possible label is “no flag found”, followed by the questions to ask."],
              ["Deterministic fallback", "If inference fails, the same rule engine renders the menu with zero AI involvement."],
              ["Severity weighting", "A declared epinephrine allergy turns any match into an avoid, regardless of model confidence."]
            ].map(([title, body]) => (
              <div key={title} className="row" style={{ gap: 9, alignItems: "flex-start" }}>
                <Check size={15} style={{ color: "var(--forest-600)", flexShrink: 0, marginTop: 3 }} />
                <span className="small">
                  <strong>{title}.</strong> {body}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="card card-pad">
          <div className="card-head">
            <div>
              <div className="card-title">The privacy receipt</div>
              <div className="card-note">Every reading shows what moved.</div>
            </div>
            <Lock size={18} style={{ color: "var(--forest-600)" }} />
          </div>
          <p className="small" style={{ color: "var(--ink-2)", marginBottom: 12 }}>
            Firestore stores the reading for you; the receipt is generated from the inference source
            that Firebase AI Logic reports back — <span className="mono">ON_DEVICE</span>,{" "}
            <span className="mono">IN_CLOUD</span>, or a local fallback.
          </p>
          <div className="stack-sm">
            <div className="row-between">
              <span className="small">Menu photo</span>
              <span className="tiny muted">never persisted</span>
            </div>
            <div className="row-between">
              <span className="small">Menu text (cloud only)</span>
              <span className="tiny muted">chars counted</span>
            </div>
            <div className="row-between">
              <span className="small">Allergens</span>
              <span className="tiny muted">names only</span>
            </div>
            <div className="row-between">
              <span className="small">Name, contact, history</span>
              <span className="tiny muted">never sent</span>
            </div>
          </div>
          <div className="banner banner-warn" style={{ marginTop: 14 }}>
            <WifiOff />
            <span>
              Strict mode never calls the cloud. With no device model present, it degrades to local
              rules rather than quietly going online.
            </span>
          </div>
        </section>
      </div>

      <section className="card card-pad">
        <div className="card-title" style={{ marginBottom: 12 }}>
          Under the hood
        </div>
        <div className="wrap-row">
          {[
            "Firebase AI Logic",
            "Gemini Nano (Chrome)",
            "Gemini 3.5 Flash Lite",
            "Firebase App Check",
            "Cloud Firestore (offline cache)",
            "Anonymous Auth",
            "Remote Config",
            "Structured output ×2",
            "React 19 + Vite PWA",
            "Vitest"
          ].map((item) => (
            <span key={item} className="chip chip-quiet">{item}</span>
          ))}
        </div>
        <hr className="divider" />
        <div className="grid-2">
          <div className="row" style={{ gap: 8, alignItems: "flex-start" }}>
            <FlaskConical size={15} style={{ color: "var(--forest-600)", marginTop: 3, flexShrink: 0 }} />
            <span className="small">
              A demo engine mirrors the live path when Firebase is not configured, so the app is
              fully usable without credentials — and labelled as such.
            </span>
          </div>
          <div className="row" style={{ gap: 8, alignItems: "flex-start" }}>
            <Languages size={15} style={{ color: "var(--forest-600)", marginTop: 3, flexShrink: 0 }} />
            <span className="small">
              Waiter cards are generated in 16 languages, cached for offline use, and shareable as a
              30-day read-only link.
            </span>
          </div>
        </div>
      </section>

      <section className="card card-pad" style={{ background: "var(--forest-900)", color: "var(--cream)", borderColor: "transparent" }}>
        <div className="eyebrow" style={{ color: "var(--saffron)" }}>For judges</div>
        <div className="grid-2" style={{ marginTop: 6 }}>
          <div>
            <h3 style={{ color: "var(--cream)", marginBottom: 6 }}>Technological implementation</h3>
            <p className="small" style={{ color: "rgba(250,246,236,.78)" }}>
              Hybrid inference with explicit modes, on-device structured output via{" "}
              <span className="mono">responseConstraint</span>, cloud structured output via{" "}
              <span className="mono">responseSchema</span>, chunking, App Check, offline Firestore, and
              a deterministic fallback.
            </p>
          </div>
          <div>
            <h3 style={{ color: "var(--cream)", marginBottom: 6 }}>Design</h3>
            <p className="small" style={{ color: "rgba(250,246,236,.78)" }}>
              One screen from photo to ranked dishes, with evidence, hidden-preparation warnings and
              questions you can read aloud. The privacy receipt makes the invisible visible.
            </p>
          </div>
          <div>
            <h3 style={{ color: "var(--cream)", marginBottom: 6 }}>Potential impact</h3>
            <p className="small" style={{ color: "rgba(250,246,236,.78)" }}>
              220–250 million people live with food allergy. Travel is where language, unfamiliar
              menus and hidden ingredients combine into the highest-risk meals of their year.
            </p>
          </div>
          <div>
            <h3 style={{ color: "var(--cream)", marginBottom: 6 }}>Quality of the idea</h3>
            <p className="small" style={{ color: "rgba(250,246,236,.78)" }}>
              Not another chatbot: a safety tool whose architecture answers the obvious objection —
              “would you trust a model with your child's life?” No. You trust the rules, and use the
              model to widen the search.
            </p>
          </div>
        </div>
      </section>

      <section className="card card-pad">
        <div className="card-title" style={{ marginBottom: 10 }}>
          Limits, stated plainly
        </div>
        <div className="stack-sm">
          {[
            "A menu can omit an ingredient, and a kitchen can change a recipe between services.",
            "The model's confidence is about extraction quality, not safety.",
            "On-device inference is desktop Chrome first; availability varies by device and region.",
            "AllerTable is not a medical device and does not replace an allergy action plan."
          ].map((item) => (
            <div key={item} className="row" style={{ gap: 9, alignItems: "flex-start" }}>
              <TriangleAlert size={15} style={{ color: "var(--saffron-600)", flexShrink: 0, marginTop: 3 }} />
              <span className="small muted">{item}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="row" style={{ justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
        <Link className="btn btn-primary btn-lg" to="/scan">
          <ScanLine />
          Read a menu
          <ArrowRight />
        </Link>
        <Link className="btn btn-outline btn-lg" to="/card">
          <Languages />
          See a waiter card
        </Link>
      </div>

      <details className="card card-pad">
        <summary className="card-title" style={{ cursor: "pointer" }}>
          Technical appendix: the exact call
        </summary>
        <pre
          className="mono"
          style={{
            marginTop: 12,
            padding: 14,
            borderRadius: 12,
            background: "var(--forest-950)",
            color: "#dcece3",
            overflowX: "auto",
            fontSize: "0.76rem",
            lineHeight: 1.6
          }}
        >{`const model = getGenerativeModel(ai, {
  mode: InferenceMode.PREFER_ON_DEVICE,
  inCloudParams: {
    model: "gemini-3.5-flash-lite",
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: MENU_SCHEMA
    }
  },
  onDeviceParams: {
    promptOptions: { responseConstraint: MENU_SCHEMA }
  }
});

await model.initializeDeviceModel(onProgress);
const result = await model.generateContent([prompt, imagePart]);
// result.response.inferenceSource → "on_device" | "in_cloud"`}</pre>
        <p className="tiny muted" style={{ marginTop: 10 }}>
          One schema drives both paths: the same JSON shape constrains Nano locally and Gemini in the
          cloud. <Database size={12} style={{ verticalAlign: "-1px" }} /> Firestore then stores the
          reading with its inference source for the receipt.
        </p>
      </details>
    </div>
  );
}
