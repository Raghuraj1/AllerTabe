import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  Cpu,
  Database,
  Download,
  ExternalLink,
  Info,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
  UserRound,
  Wifi,
  WifiOff
} from "lucide-react";
import {
  firebaseConfig,
  firebaseInitError,
  firebaseWarnings,
  isFirebaseConfigured
} from "../ai/firebase";
import { useApp } from "../state/AppProvider";
import type { PrivacyMode } from "../domain/types";

const FLAG = "chrome://flags/#prompt-api-for-gemini-nano-multimodal-input";

export function SettingsPage() {
  const {
    profile,
    updateProfile,
    config,
    live,
    device,
    deviceBusy,
    deviceProgress,
    enableDevice,
    refreshDevice,
    uid,
    anonymous,
    authReady,
    googleBusy,
    signInGoogle,
    signOutCurrent,
    exportData,
    resetDemo,
    online,
    notify
  } = useApp();

  const [confirmReset, setConfirmReset] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const appCheckKey = Boolean(import.meta.env.VITE_RECAPTCHA_SITE_KEY);
  const initError = firebaseInitError();
  const warnings = firebaseWarnings();
  const deviceReady = device === "available";

  return (
    <div className="stack" style={{ gap: 20 }}>
      <header className="page-head">
        <div>
          <div className="eyebrow">Settings</div>
          <h1>Settings</h1>
          <p className="lede small" style={{ marginTop: 8 }}>
            Your privacy mode, account, device model, and data. Tap Advanced for the technical
            details behind Firebase and AI Logic.
          </p>
        </div>
        <span className={`chip ${live ? "chip-forest" : "chip-saffron"}`}>
          {live ? <Wifi /> : <WifiOff />}
          {live ? "Live Firebase" : "Demo mode"}
        </span>
      </header>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="stack">
          <section className="card card-pad">
            <div className="card-head">
              <div>
                <div className="card-title">Privacy mode</div>
                <div className="card-note">
                  How AllerTable decides where a menu is read.
                </div>
              </div>
              <ShieldCheck size={18} style={{ color: "var(--ink-3)" }} />
            </div>

            <div className="stack-sm">
              {[
                {
                  id: "balanced",
                  title: "Balanced",
                  body: "Photos and short menus stay on-device. Long or foreign menus fall back to the cloud."
                },
                {
                  id: "strict",
                  title: "Strictly local",
                  body: "Never call the cloud. If the on-device model is unavailable, AllerTable uses local rules only."
                },
                {
                  id: "cloud",
                  title: "Best quality",
                  body: "Prefer the cloud model for difficult menus. Only menu text and allergen names are sent."
                }
              ].map((option) => {
                const active = profile.privacyMode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={`allergen ${active ? "is-on" : ""}`}
                    aria-pressed={active}
                    style={{ padding: "12px 14px", textAlign: "left", width: "100%" }}
                    onClick={() => void updateProfile({ privacyMode: option.id as PrivacyMode })}
                  >
                    <span className="allergen-label" style={{ justifyContent: "space-between" }}>
                      <span className="row" style={{ gap: 8 }}>
                        {option.id === "balanced" ? <ShieldCheck size={16} /> : option.id === "strict" ? <Lock size={16} /> : <Sparkles size={16} />}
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
          </section>

          <section className="card card-pad">
            <div className="card-head">
              <div>
                <div className="card-title">Account</div>
                <div className="card-note">Anonymous by default. Google sign-in is optional.</div>
              </div>
              <UserRound size={18} style={{ color: "var(--ink-3)" }} />
            </div>

            <dl className="kv">
              <dt>Status</dt>
              <dd>{!authReady ? "Starting…" : uid ? (anonymous ? "Anonymous session" : "Google account") : "Local only"}</dd>
              <dt>User ID</dt>
              <dd className="mono">{uid ? `${uid.slice(0, 10)}…` : "—"}</dd>
              <dt>Profile sync</dt>
              <dd>{uid && !anonymous ? "On" : "This device"}</dd>
            </dl>

            <div className="row wrap-row" style={{ marginTop: 14 }}>
              {!live ? null : anonymous ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => void signInGoogle()}
                  disabled={googleBusy}
                >
                  {googleBusy ? <span className="spinner" /> : <ShieldCheck />}
                  Link a Google account
                </button>
              ) : (
                <button type="button" className="btn btn-outline btn-sm" disabled={signingOut} onClick={() => {
                  setSigningOut(true);
                  void signOutCurrent().finally(() => setSigningOut(false));
                }}>
                  {signingOut ? <span className="spinner" /> : null}
                  Sign out
                </button>
              )}
            </div>
            <p className="tiny muted" style={{ marginTop: 10 }}>
              An anonymous account keeps your trips and saved dishes across reloads. Linking Google
              keeps them across devices. Nothing is posted publicly.
            </p>
          </section>

          <section className="card card-pad">
            <div className="card-head">
              <div>
                <div className="card-title">On-device model</div>
                <div className="card-note">Chrome&apos;s built-in Gemini Nano.</div>
              </div>
              <Cpu size={18} style={{ color: "var(--ink-3)" }} />
            </div>

            <div className="row-between" style={{ marginBottom: 12 }}>
              <span className="small">Status</span>
              <span className={`chip ${deviceReady ? "chip-forest" : "chip-quiet"}`}>
                {deviceReady ? <Check /> : <Cpu />}
                {device === "available"
                  ? "Ready"
                  : device === "downloadable"
                    ? "Available to download"
                    : device === "downloading"
                      ? "Downloading"
                      : device === "unavailable"
                        ? "Not available"
                        : "Checking…"}
              </span>
            </div>

            {deviceBusy ? (
              <div style={{ marginBottom: 12 }}>
                <div className="progress">
                  <span style={{ width: `${Math.round((deviceProgress ?? 0) * 100)}%` }} />
                </div>
                <p className="tiny muted" style={{ marginTop: 6 }}>
                  Downloading Gemini Nano — this can take a few minutes and about 2 GB.
                </p>
              </div>
            ) : null}

            <div className="row wrap-row">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void enableDevice()}
                disabled={deviceBusy || device === "unavailable" || !live}
              >
                {deviceBusy ? <span className="spinner" /> : <Sparkles />}
                {deviceBusy ? "Preparing…" : "Prepare on-device model"}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={refreshing} onClick={() => {
                setRefreshing(true);
                void refreshDevice().finally(() => setRefreshing(false));
              }}>
                {refreshing ? <span className="spinner" /> : <RefreshCw />}
                Re-check
              </button>
            </div>

            <hr className="divider" />
            <p className="tiny muted" style={{ lineHeight: 1.6 }}>
              On-device inference needs Chrome desktop 139+ (or a supported Android build) with the
              Prompt API. Enable it at <span className="mono">{FLAG}</span>. Without it, AllerTable
              uses the cloud model, or local rules when offline.
            </p>
          </section>
        </div>

        <div className="stack">
          <section className="card card-pad">
            <div className="card-head">
              <div>
                <div className="card-title">Your data</div>
                <div className="card-note">Local first, exported on demand.</div>
              </div>
              <Lock size={18} style={{ color: "var(--ink-3)" }} />
            </div>

            <div className="stack-sm">
              <div className="row-between">
                <span className="small">Allergy profile</span>
                <span className="tiny muted">local {uid ? "+ synced" : ""}</span>
              </div>
              <div className="row-between">
                <span className="small">Menu readings</span>
                <span className="tiny muted">menu text + results</span>
              </div>
              <div className="row-between">
                <span className="small">Menu photos</span>
                <span className="tiny muted">never stored</span>
              </div>
              <div className="row-between">
                <span className="small">Emergency contact</span>
                <span className="tiny muted">local only</span>
              </div>
            </div>

            <div className="row wrap-row" style={{ marginTop: 16 }}>
              <button type="button" className="btn btn-outline btn-sm" disabled={exporting} onClick={() => {
                setExporting(true);
                exportData();
                setExporting(false);
              }}>
                <Download />
                Export JSON
              </button>
              {confirmReset ? (
                <>
                  <button type="button" className="btn btn-primary btn-sm" disabled={resetting} onClick={() => {
                    setResetting(true);
                    resetDemo();
                    setResetting(false);
                  }}>
                    <Trash2 />
                    Yes, erase everything
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmReset(false)}>
                    Cancel
                  </button>
                </>
              ) : (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmReset(true)}>
                  <Trash2 />
                  Erase local data
                </button>
              )}
            </div>
            {confirmReset ? (
              <div className="banner banner-danger" style={{ marginTop: 10 }}>
                <TriangleAlert />
                <span>
                  This removes your profile, readings, saved dishes and trip from this browser. It
                  cannot be undone.
                </span>
              </div>
            ) : null}
          </section>

          <section className="card card-pad">
            <div className="card-title" style={{ marginBottom: 10 }}>
              Build
            </div>
            <dl className="kv">
              <dt>Version</dt>
              <dd>1.0.0</dd>
              <dt>License</dt>
              <dd>Apache-2.0</dd>
              <dt>Inference</dt>
              <dd>Firebase AI Logic</dd>
              <dt>Privacy mode</dt>
              <dd style={{ textTransform: "capitalize" }}>{profile.privacyMode}</dd>
            </dl>
            <hr className="divider" />
            <Link className="link-row" to="/how-it-works">
              <span className="small">How the hybrid router works</span>
              <ExternalLink />
            </Link>
            <p className="tiny muted" style={{ marginTop: 12 }}>
              Built for the #BuildHybridAI 2026 hackathon. AllerTable is a decision aid, not a medical
              device, and never certifies a dish as safe.
            </p>
          </section>
        </div>
      </div>

      <details className="card card-pad" open={advancedOpen}>
        <summary
          className="card-title"
          style={{ cursor: "pointer", display: "list-item", listStyle: "none" }}
          onClick={() => setAdvancedOpen((v) => !v)}
        >
          Advanced
        </summary>
        <div className="stack-sm" style={{ marginTop: 14 }}>
          <section className="card card-pad">
            <div className="card-head">
              <div>
                <div className="card-title">Firebase &amp; AI Logic</div>
                <div className="card-note">Hybrid inference, App Check, Remote Config.</div>
              </div>
              <Database size={18} style={{ color: "var(--ink-3)" }} />
            </div>

            <dl className="kv">
              <dt>Project</dt>
              <dd className="mono">{firebaseConfig.projectId || "—"}</dd>
              <dt>Firebase config</dt>
              <dd>{isFirebaseConfigured ? "Present" : "Missing"}</dd>
              <dt>App Check provider</dt>
              <dd>{appCheckKey ? "reCAPTCHA Enterprise" : "Debug / not set"}</dd>
              <dt>Cloud model</dt>
              <dd className="mono">{config.cloudModel}</dd>
              <dt>On-device limit</dt>
              <dd>{config.maxOnDeviceChars.toLocaleString()} chars</dd>
              <dt>Network</dt>
              <dd>{online ? "Online" : "Offline"}</dd>
            </dl>

            {!live ? (
              <div className="banner banner-warn" style={{ marginTop: 14 }}>
                <Info />
                <span>
                  No Firebase config in this build, so the demo engine answers every request. Add the
                  six <span className="mono">VITE_FIREBASE_*</span> values and a reCAPTCHA Enterprise
                  key to switch to live hybrid inference.
                </span>
              </div>
            ) : null}

            {initError ? (
              <div className="banner banner-danger" style={{ marginTop: 10 }}>
                <TriangleAlert />
                <span>Firebase failed to initialise: {initError}. Falling back to local rules.</span>
              </div>
            ) : null}

            {warnings.map((warning) => (
              <div key={warning} className="banner banner-warn" style={{ marginTop: 10 }}>
                <KeyRound />
                <span>{warning}</span>
              </div>
            ))}
          </section>

          <div className="safety">
            <Lock />
            <span>
              The demo engine and the live model share the same safety layer: deterministic rules
              decide the risk floor, and a model can only add risk.
            </span>
          </div>
        </div>
      </details>
    </div>
  );
}
