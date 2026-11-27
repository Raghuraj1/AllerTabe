import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Cpu, Lock, ShieldCheck, Sparkles, WifiOff } from "lucide-react";
import { AllergenEditor } from "./AllergenEditor";
import { Logo } from "./Logo";
import { useApp } from "../state/AppProvider";
import type { PrivacyMode } from "../domain/types";
import { formatAllergenList } from "../domain/allergens";

export const PRIVACY_MODES: Array<{
  id: PrivacyMode;
  title: string;
  body: string;
  icon: typeof Lock;
}> = [
  {
    id: "balanced",
    title: "Balanced",
    body: "Menu photos and short menus stay on-device. Long or foreign menus fall back to the cloud.",
    icon: ShieldCheck
  },
  {
    id: "strict",
    title: "Strictly local",
    body: "Never call the cloud. If the on-device model is unavailable, AllerTable uses local rules only.",
    icon: Lock
  },
  {
    id: "cloud",
    title: "Best quality",
    body: "Prefer the cloud model for difficult menus. Only menu text and allergen names are sent.",
    icon: Sparkles
  }
];

const DEFAULT_ALLERGENS: Array<{ id: "peanut" | "shellfish"; severity: "anaphylaxis" | "moderate" }> = [
  { id: "peanut", severity: "anaphylaxis" },
  { id: "shellfish", severity: "moderate" }
];

export function Onboarding() {
  const { profile, updateProfile, device, live, deviceBusy, deviceProgress, enableDevice, notify } = useApp();
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<PrivacyMode>(profile.privacyMode);
  const [allergens, setAllergens] = useState(profile.allergens);

  const summary = useMemo(
    () => (allergens.length ? formatAllergenList(allergens.map((a) => a.id)) : ""),
    [allergens]
  );

  // Smart defaults: preselect the two most common severe allergies when none are set yet.
  useEffect(() => {
    if (allergens.length === 0 && profile.allergens.length === 0) {
      const seeded = DEFAULT_ALLERGENS.map((a) => ({ id: a.id, severity: a.severity }));
      setAllergens(seeded);
      updateProfile({ allergens: seeded });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = () => {
    updateProfile({ privacyMode: mode, allergens, onboardingComplete: true });
    notify("Profile saved. Your allergy list is used only when you analyse a menu.", "success");
  };

  const skip = () => {
    updateProfile({ onboardingComplete: true });
  };

  const deviceText =
    device === "available"
      ? "Gemini Nano is ready on this browser."
      : device === "downloadable" || device === "downloading"
        ? "Gemini Nano can be downloaded to this browser (about 2 GB, one time)."
        : live
          ? "No on-device model here, so AllerTable will use the cloud for menus."
          : "This demo build has no model access. It uses a deterministic engine so you can still explore.";

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Set up your allergy profile">
      <div className="sheet">
        <div className="row" style={{ marginBottom: 18 }}>
          <Logo size={38} />
          <div>
            <div className="card-title">Welcome to AllerTable</div>
            <div className="tiny muted">Tell us what to avoid, then scan a menu.</div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} onClick={skip}>
            Skip
          </button>
        </div>

        <div className="row" style={{ gap: 6, marginBottom: 18 }}>
          {[0, 1].map((index) => (
            <span
              key={index}
              style={{
                height: 4,
                flex: 1,
                borderRadius: 999,
                background: index <= step ? "var(--forest-700)" : "rgba(18,58,43,.12)"
              }}
            />
          ))}
        </div>

        {step === 0 ? (
          <>
            <div className="eyebrow">Step 1 of 2</div>
            <h2 style={{ fontSize: "1.7rem", marginBottom: 8 }}>What must you avoid?</h2>
            <p className="lede small" style={{ marginBottom: 18 }}>
              Peanut and shellfish are preset — change or add to these. Your profile stays on your
              device and is never included in a cloud request.
            </p>
            <AllergenEditor
              value={allergens}
              onChange={(next) => {
                setAllergens(next);
                updateProfile({ allergens: next });
              }}
            />
            <div className="sheet-actions">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => setStep(1)}
                disabled={allergens.length === 0}
              >
                Continue
                <ArrowRight />
              </button>
              <span className="tiny muted">
                {allergens.length === 0 ? "Select at least one allergen." : summary}
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="eyebrow">Step 2 of 2 · optional</div>
            <h2 style={{ fontSize: "1.7rem", marginBottom: 8 }}>How private should menus be?</h2>
            <p className="lede small" style={{ marginBottom: 16 }}>
              You can change this any time in Settings. Strictly local never calls the cloud.
            </p>

            <div className="stack-sm">
              {PRIVACY_MODES.map((option) => {
                const Icon = option.icon;
                const active = mode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className="allergen"
                    aria-pressed={active}
                    style={{ padding: "13px 14px" }}
                    onClick={() => setMode(option.id)}
                  >
                    <span className="allergen-label" style={{ justifyContent: "space-between" }}>
                      <span className="row" style={{ gap: 8 }}>
                        <Icon size={16} />
                        {option.title}
                      </span>
                      {active ? <Check size={16} /> : null}
                    </span>
                    <span className="allergen-sub" style={{ marginTop: 3 }}>
                      {option.body}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="banner banner-info" style={{ marginTop: 16 }}>
              <Cpu />
              <span>{deviceText}</span>
            </div>

            {device === "downloadable" || device === "downloading" ? (
              <button
                type="button"
                className="btn btn-outline btn-block"
                style={{ marginTop: 10 }}
                onClick={() => void enableDevice()}
                disabled={deviceBusy}
              >
                {deviceBusy ? <span className="spinner" /> : <Sparkles />}
                {deviceBusy
                  ? deviceProgress
                    ? `Downloading Gemini Nano · ${Math.round(deviceProgress * 100)}%`
                    : "Preparing Gemini Nano…"
                  : "Download the on-device model now"}
              </button>
            ) : null}

            <div className="banner banner-warn" style={{ marginTop: 10 }}>
              <WifiOff />
              <span>
                AllerTable never tells you a dish is safe. It finds risk and writes the questions to ask.
              </span>
            </div>

            <div className="sheet-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setStep(0)}>
                Back
              </button>
              <button type="button" className="btn btn-ghost" onClick={finish}>
                Skip this step
              </button>
              <button type="button" className="btn btn-primary btn-lg" onClick={finish}>
                Start scanning
                <ArrowRight />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
