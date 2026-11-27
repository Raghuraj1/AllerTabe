import { Link } from "react-router-dom";
import { ArrowRight, Check, Languages, ScanLine, ShieldCheck, Sparkles, TriangleAlert } from "lucide-react";

const STEPS = [
  {
    title: "Scan a menu",
    body: "Take a photo of any menu, or paste the text. Photos are resized on your device before anything else happens."
  },
  {
    title: "AllerTable checks every dish",
    body: "A local rule engine scans for your allergens across 20+ languages, and a model adds what rules cannot see — it can only raise risk, never clear a dish."
  },
  {
    title: "Ask the kitchen",
    body: "Each flagged dish shows what triggered it and the exact questions to ask — in the server&apos;s language — plus a printable waiter card."
  }
];

export function HowItWorks() {
  return (
    <div className="stack" style={{ gap: 24 }}>
      <header className="page-head">
        <div>
          <div className="eyebrow">How it works</div>
          <h1>Scan. Check. Ask.</h1>
          <p className="lede" style={{ marginTop: 10 }}>
            AllerTable is a decision aid, not a medical device. It never declares a dish safe — it
            finds risk and hands you the questions to ask the kitchen.
          </p>
        </div>
      </header>

      <section className="steps">
        {STEPS.map((step, index) => (
          <div key={step.title} className="step">
            <span className="step-num">{index + 1}</span>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </div>
        ))}
      </section>

      <section className="card card-pad">
        <div className="card-title" style={{ marginBottom: 10 }}>
          Safety first
        </div>
        <div className="stack-sm">
          {[
            "Rules decide the floor. A separate deterministic lexicon owns the final risk — a model can only add to it.",
            "Your allergy profile stays on your device. Only menu text and allergen names ever leave it.",
            "Nothing is ever declared &ldquo;safe.&rdquo; Confirm ingredients, sauces and cross-contact with the kitchen."
          ].map((item) => (
            <div key={item} className="row" style={{ gap: 9, alignItems: "flex-start" }}>
              <ShieldCheck size={15} style={{ color: "var(--forest-600)", flexShrink: 0, marginTop: 3 }} />
              <span className="small muted">{item}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="row" style={{ justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
        <Link className="btn btn-primary btn-lg btn-block" to="/scan">
          <ScanLine />
          Scan a menu
          <ArrowRight />
        </Link>
        <Link className="btn btn-outline btn-lg" to="/card">
          <Languages />
          See a waiter card
        </Link>
      </div>

      <div className="banner banner-warn">
        <TriangleAlert />
        <span>
          A menu can omit an ingredient, and a kitchen can change a recipe between services. Always
          confirm with a person, and carry your prescribed medication.
        </span>
      </div>
    </div>
  );
}
