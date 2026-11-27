import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Bookmark, Camera, ChevronRight, Cpu, Lock, ShieldCheck } from "lucide-react";
import { CountsBar, RiskCounts } from "../components/badges";
import { SourceChip } from "../components/Layout";
import { ALLERGEN_BY_ID, formatAllergenList } from "../domain/allergens";
import { CUISINE_BY_ID } from "../domain/cuisines";
import { headline } from "../domain/riskEngine";
import { relativeTime } from "../lib/format";
import { useApp } from "../state/AppProvider";
import { SAMPLE_MENUS } from "../domain/samples";
import { useMemo } from "react";

export function Dashboard() {
  const { profile, analyses, saved, trip, device, live, online } = useApp();
  const navigate = useNavigate();
  const last = analyses[0];

  const demoMenu = useMemo(() => {
    const pick = SAMPLE_MENUS[Math.floor(Math.random() * SAMPLE_MENUS.length)];
    return pick ?? SAMPLE_MENUS[0];
  }, []);

  const hasData = analyses.length > 0 || saved.length > 0 || profile.allergens.length > 0;

  return (
    <div className="stack" style={{ gap: 22 }}>
      <section className="hero">
        <div className="eyebrow">AllerTable</div>
        <h1>
          Know before
          <br />
          you <em>order.</em>
        </h1>
        <p className="lede">
          Photograph any menu. AllerTable reads it, flags the dishes that put you at risk, and hands
          you the exact questions to ask the kitchen.
        </p>

        <div className="hero-actions" style={{ gap: 10 }}>
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            onClick={() => navigate(`/scan?sample=${demoMenu.id}`)}
          >
            <Camera />
            Scan a menu
          </button>
          <Link className="btn btn-outline btn-lg" to="/how-it-works">
            How it works
            <ChevronRight />
          </Link>
        </div>
      </section>

      {!online ? (
        <div className="banner banner-warn">
          <span>You are offline. Your saved cards still work; anything that needs the cloud will wait.</span>
        </div>
      ) : null}

      {hasData ? (
        <div className="stack" style={{ gap: 18 }}>
          {analyses.length > 0 ? (
            <section className="card card-pad">
              <div className="card-head">
                <div>
                  <div className="card-title">Recent menus</div>
                  <div className="card-note">Everything stays on this device unless you sign in.</div>
                </div>
                <span className="chip chip-quiet">{analyses.length}</span>
              </div>
              <div>
                {analyses.slice(0, 4).map((analysis) => (
                  <Link key={analysis.id} to={`/result/${analysis.id}`} className="list-row">
                    <span className="thumb">
                      <ShieldCheck />
                    </span>
                    <span className="list-row-main">
                      <span className="list-row-title" style={{ display: "block" }}>
                        {analysis.title}
                      </span>
                      <span className="list-row-sub">
                        {analysis.dishes.length} dishes · {headline(analysis.summary, analysis.dishes.length)} ·{" "}
                        {relativeTime(analysis.createdAt)}
                      </span>
                      <span style={{ display: "block", marginTop: 7 }}>
                        <CountsBar summary={analysis.summary} />
                      </span>
                    </span>
                    <ChevronRight size={17} style={{ color: "var(--ink-4)" }} />
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          <div className="grid-2" style={{ alignItems: "start" }}>
            <section className="card card-pad">
              <div className="card-head">
                <div className="card-title">Your table</div>
                <Link className="small" to="/profile">
                  Edit
                </Link>
              </div>

              <div className="wrap-row" style={{ marginBottom: 14 }}>
                {profile.allergens.length === 0 ? (
                  <span className="chip chip-saffron">No allergens set</span>
                ) : (
                  profile.allergens.map((allergen) => (
                    <span key={allergen.id} className="chip">
                      <span aria-hidden="true">{ALLERGEN_BY_ID[allergen.id]?.emoji}</span>
                      {ALLERGEN_BY_ID[allergen.id]?.short}
                    </span>
                  ))
                )}
              </div>

              <p className="small muted" style={{ marginBottom: 12 }}>
                {profile.allergens.length
                  ? `${formatAllergenList(profile.allergens.map((a) => a.id))}. `
                  : "Select allergens to unlock menu analysis. "}
                {profile.privacyMode === "strict"
                  ? "Strict mode: the cloud is never called."
                  : profile.privacyMode === "cloud"
                    ? "Quality mode: difficult menus go to the cloud."
                    : "Balanced: photos stay local, long menus use the cloud."}
              </p>

              <div className="row" style={{ gap: 6 }}>
                <span className={`chip ${profile.privacyMode === "strict" ? "chip-forest" : "chip-quiet"}`}>
                  <Lock />
                  {profile.privacyMode === "strict" ? "Strictly local" : "Hybrid"}
                </span>
                <span className="chip chip-quiet">
                  <Cpu />
                  {device === "available" ? "Device ready" : "Rules ready"}
                </span>
              </div>
            </section>

            <section className="card card-pad">
              <div className="card-head">
                <div className="card-title">Saved dishes</div>
                <Link className="small" to="/saved">
                  All {saved.length > 0 ? `(${saved.length})` : ""}
                </Link>
              </div>
              {saved.length === 0 ? (
                <p className="small muted">
                  <Bookmark size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />
                  Save a dish from a menu reading to build your own safe order list.
                </p>
              ) : (
                <div className="stack-sm">
                  {saved.slice(0, 3).map((dish) => (
                    <div key={dish.id} className="row-between">
                      <span className="small" style={{ fontWeight: 500 }}>
                        {dish.name}
                      </span>
                      <span className="tiny muted">{CUISINE_BY_ID[dish.cuisine]?.label ?? dish.cuisine}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {last ? (
              <section className="card card-pad">
                <div className="card-title" style={{ marginBottom: 8 }}>
                  Last reading
                </div>
                <div className="row" style={{ gap: 6, marginBottom: 10 }}>
                  <SourceChip source={last.source} suffix={`${last.latencyMs} ms`} />
                </div>
                <RiskCounts summary={last.summary} />
              </section>
            ) : null}
          </div>
        </div>
      ) : null}

      <p className="tiny muted center" style={{ maxWidth: "60ch", margin: "0 auto" }}>
        AllerTable is a decision aid, not a medical device. It never declares a dish safe. Always
        confirm ingredients and cross-contact with the kitchen, and carry your prescribed medication.
      </p>
    </div>
  );
}
