import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react";
import { DEFAULT_CONFIG, loadRemoteConfig, type AppConfig } from "../ai/config";
import { readDeviceAvailability, warmDeviceModel } from "../ai/service";
import { isDemoMode, isFirebaseConfigured } from "../ai/firebase";
import { ALLERGEN_BY_ID, CARD_LANGUAGES } from "../domain/allergens";
import { summarise } from "../domain/riskEngine";
import { DEMO_TRIP } from "../domain/samples";
import type {
  AllergenId,
  DeviceAvailability,
  DishAnalysis,
  InferenceModeName,
  InferenceSource,
  MatchedTerm,
  MatchSource,
  MenuAnalysis,
  PrivacyMode,
  Profile,
  RiskLevel,
  RiskSummary,
  SavedDish,
  Severity,
  Trip,
  TripPlan,
  UserAllergen
} from "../domain/types";
import {
  clearLocalData,
  ensureAuth,
  listAnalyses,
  listSaved,
  loadProfile,
  loadTrip,
  listenAuth,
  removeAnalysis as removeAnalysisStore,
  removeSavedDish,
  saveAnalysis,
  saveDish,
  saveProfile,
  saveTrip,
  signInWithGoogle,
  signOutUser
} from "../data/store";

export const DEFAULT_PROFILE: Profile = {
  id: "local",
  displayName: "",
  allergens: [
    { id: "peanut", severity: "anaphylaxis" },
    { id: "shellfish", severity: "moderate" }
  ],
  otherAvoid: "",
  privacyMode: "balanced",
  cardLanguages: ["th", "en"],
  emergencyContact: { name: "", phone: "" },
  onboardingComplete: false,
  createdAt: Date.now(),
  updatedAt: Date.now()
};

export const DEFAULT_TRIP: Trip = {
  id: "current",
  destination: DEMO_TRIP.destination,
  startDate: DEMO_TRIP.startDate,
  endDate: DEMO_TRIP.endDate,
  cuisine: DEMO_TRIP.cuisine,
  plan: null,
  offlineReady: false,
  updatedAt: Date.now()
};

const SEVERITY_IDS: Severity[] = ["anaphylaxis", "moderate", "avoidance", "preference"];
const PRIVACY_MODES: PrivacyMode[] = ["balanced", "strict", "cloud"];
const RISK_LEVELS: RiskLevel[] = ["avoid", "high", "caution", "low", "unknown"];
const MATCH_SOURCES: MatchSource[] = ["name", "description", "ingredient", "cuisine", "ai"];
const SOURCES: InferenceSource[] = ["ON_DEVICE", "IN_CLOUD", "DEMO", "RULES"];
const MODES: InferenceModeName[] = ["prefer_on_device", "prefer_in_cloud", "only_on_device", "only_in_cloud"];
const LANGUAGE_CODES = new Set(CARD_LANGUAGES.map((language) => language.code));

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function finiteNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function textList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function normaliseAllergens(value: unknown): UserAllergen[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: UserAllergen[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const candidate = entry as { id?: unknown; severity?: unknown; note?: unknown };
    if (typeof candidate.id !== "string" || !(candidate.id in ALLERGEN_BY_ID)) continue;
    if (seen.has(candidate.id)) continue;
    seen.add(candidate.id);
    result.push({
      id: candidate.id as AllergenId,
      severity: oneOf(candidate.severity, SEVERITY_IDS, "avoidance"),
      note: typeof candidate.note === "string" ? candidate.note : undefined
    });
  }
  return result;
}

/** Merge an untyped local/Firestore profile over the defaults without trusting its shape. */
function normaliseProfile(value: unknown): Profile | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  const contact =
    candidate.emergencyContact && typeof candidate.emergencyContact === "object"
      ? (candidate.emergencyContact as Record<string, unknown>)
      : {};
  const languages = textList(candidate.cardLanguages).filter((code) => LANGUAGE_CODES.has(code));
  return {
    id: text(candidate.id, "local"),
    displayName: text(candidate.displayName),
    allergens: normaliseAllergens(candidate.allergens),
    otherAvoid: text(candidate.otherAvoid),
    privacyMode: oneOf(candidate.privacyMode, PRIVACY_MODES, DEFAULT_PROFILE.privacyMode),
    cardLanguages: languages.length ? [...new Set(languages)] : ["en"],
    emergencyContact: {
      name: text(contact.name),
      phone: text(contact.phone)
    },
    onboardingComplete: candidate.onboardingComplete === true,
    createdAt: finiteNumber(candidate.createdAt, Date.now()),
    updatedAt: finiteNumber(candidate.updatedAt, Date.now())
  };
}

function normaliseMatches(value: unknown): MatchedTerm[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const match = entry as Record<string, unknown>;
    if (typeof match.allergen !== "string" || !(match.allergen in ALLERGEN_BY_ID)) return [];
    if (typeof match.term !== "string" || !match.term.trim()) return [];
    return [
      {
        allergen: match.allergen as AllergenId,
        term: match.term,
        source: oneOf(match.source, MATCH_SOURCES, "name"),
        note: typeof match.note === "string" ? match.note : undefined
      }
    ];
  });
}

function normaliseDish(value: unknown): DishAnalysis | null {
  if (!value || typeof value !== "object") return null;
  const dish = value as Record<string, unknown>;
  const name = text(dish.name).trim();
  if (!name) return null;
  return {
    id: text(dish.id) || name,
    name,
    section: typeof dish.section === "string" ? dish.section : undefined,
    description: text(dish.description),
    ingredients: textList(dish.ingredients),
    risk: oneOf(dish.risk, RISK_LEVELS, "unknown"),
    riskScore: finiteNumber(dish.riskScore, 0),
    matched: normaliseMatches(dish.matched),
    hiddenRisks: textList(dish.hiddenRisks),
    questions: textList(dish.questions),
    confidence: finiteNumber(dish.confidence, 0),
    aiNote: typeof dish.aiNote === "string" ? dish.aiNote : undefined
  };
}

function normaliseSummary(value: unknown, dishes: DishAnalysis[]): RiskSummary {
  const candidate =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const summary: RiskSummary = {
    avoid: finiteNumber(candidate.avoid, 0),
    high: finiteNumber(candidate.high, 0),
    caution: finiteNumber(candidate.caution, 0),
    low: finiteNumber(candidate.low, 0),
    unknown: finiteNumber(candidate.unknown, 0)
  };
  const total = summary.avoid + summary.high + summary.caution + summary.low + summary.unknown;
  return total === dishes.length ? summary : summarise(dishes);
}

function normaliseAnalysis(value: unknown): MenuAnalysis | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  const id = text(candidate.id);
  if (!id) return null;
  const dishes = Array.isArray(candidate.dishes)
    ? candidate.dishes.map(normaliseDish).filter((dish): dish is DishAnalysis => dish !== null)
    : [];
  const receipt =
    candidate.privacyReceipt && typeof candidate.privacyReceipt === "object"
      ? (candidate.privacyReceipt as Record<string, unknown>)
      : {};
  return {
    id,
    createdAt: finiteNumber(candidate.createdAt, Date.now()),
    title: text(candidate.title) || "Menu reading",
    cuisine: text(candidate.cuisine) || "Cuisine not set",
    menuLanguage: text(candidate.menuLanguage) || "Unknown",
    dishes,
    summary: normaliseSummary(candidate.summary, dishes),
    source: oneOf(candidate.source, SOURCES, "RULES"),
    mode: oneOf(candidate.mode, MODES, "prefer_on_device"),
    routeReason: text(candidate.routeReason),
    latencyMs: finiteNumber(candidate.latencyMs, 0),
    charsSent: finiteNumber(candidate.charsSent, 0),
    model: text(candidate.model) || "unknown",
    privacyReceipt: {
      sent: textList(receipt.sent),
      stayed: textList(receipt.stayed),
      redactions: finiteNumber(receipt.redactions, 0),
      charsSent: finiteNumber(receipt.charsSent, 0),
      imagesSent: finiteNumber(receipt.imagesSent, 0)
    },
    warnings: textList(candidate.warnings),
    inputKind: oneOf(candidate.inputKind, ["image", "text", "sample"] as const, "text")
  };
}

function normaliseSavedDish(value: unknown): SavedDish | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  const id = text(candidate.id);
  const name = text(candidate.name).trim();
  if (!id || !name) return null;
  return {
    id,
    name,
    cuisine: text(candidate.cuisine) || "other",
    risk: oneOf(candidate.risk, RISK_LEVELS, "unknown"),
    restaurant: typeof candidate.restaurant === "string" ? candidate.restaurant : undefined,
    notes: typeof candidate.notes === "string" ? candidate.notes : undefined,
    createdAt: finiteNumber(candidate.createdAt, Date.now())
  };
}

function normaliseTripPlan(value: unknown): TripPlan | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  const cuisineNotes = Array.isArray(candidate.cuisineNotes)
    ? candidate.cuisineNotes.flatMap((entry) => {
        if (!entry || typeof entry !== "object") return [];
        const note = entry as Record<string, unknown>;
        const cuisine = text(note.cuisine).trim();
        if (!cuisine) return [];
        return [
          {
            cuisine,
            avoid: textList(note.avoid),
            safeBets: textList(note.safeBets)
          }
        ];
      })
    : [];
  const phrases = Array.isArray(candidate.phrases)
    ? candidate.phrases.flatMap((entry) => {
        if (!entry || typeof entry !== "object") return [];
        const phrase = entry as Record<string, unknown>;
        const phraseText = text(phrase.text).trim();
        if (!phraseText) return [];
        return [
          {
            language: typeof phrase.language === "string" ? phrase.language : undefined,
            text: phraseText,
            pronunciation: text(phrase.pronunciation),
            english: text(phrase.english)
          }
        ];
      })
    : [];
  return {
    destination: text(candidate.destination),
    summary: text(candidate.summary),
    cuisineNotes,
    phrases,
    tips: textList(candidate.tips)
  };
}

function normaliseTrip(value: unknown): Trip | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  return {
    id: text(candidate.id) || "current",
    destination: text(candidate.destination),
    startDate: text(candidate.startDate),
    endDate: text(candidate.endDate),
    cuisine: text(candidate.cuisine) || "other",
    plan: normaliseTripPlan(candidate.plan),
    offlineReady: candidate.offlineReady === true,
    updatedAt: finiteNumber(candidate.updatedAt, Date.now())
  };
}

function normaliseAnalysisList(value: unknown): MenuAnalysis[] {
  if (!Array.isArray(value)) return [];
  return uniqueById(
    value.map(normaliseAnalysis).filter((item): item is MenuAnalysis => item !== null)
  );
}

function normaliseSavedList(value: unknown): SavedDish[] {
  if (!Array.isArray(value)) return [];
  return uniqueById(
    value.map(normaliseSavedDish).filter((item): item is SavedDish => item !== null)
  );
}

/** Map SDK/auth errors to user-safe messages that never leak internals. */
function sanitizeError(error: unknown, fallback: string): string {
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("network") || msg.includes("fetch")) return "Network error. Check your connection.";
    if (msg.includes("permission") || msg.includes("unauthorized")) return "You are not authorised for this action.";
    if (msg.includes("quota") || msg.includes("limit")) return "Service limit reached. Try again later.";
    if (msg.includes("app check") || msg.includes("recaptcha")) return "Security check failed. Refresh and try again.";
    if (msg.includes("firebase")) return "Firebase error. Check your configuration.";
    return fallback;
  }
  return fallback;
}

export interface ToastMessage {
  id: number;
  message: string;
  tone: "info" | "success" | "warning" | "error";
}

interface AppContextValue {
  profile: Profile;
  updateProfile: (patch: Partial<Profile>) => void;
  analyses: MenuAnalysis[];
  addAnalysis: (analysis: MenuAnalysis) => Promise<void>;
  removeAnalysis: (id: string) => Promise<void>;
  saved: SavedDish[];
  toggleSaved: (dish: SavedDish) => Promise<boolean>;
  removeSaved: (id: string) => Promise<void>;
  trip: Trip;
  updateTrip: (patch: Partial<Trip>) => void;
  applyTripPlan: (plan: TripPlan, patch?: Partial<Trip>) => Promise<void>;
  markOfflineReady: () => Promise<void>;
  device: DeviceAvailability;
  refreshDevice: () => Promise<void>;
  deviceProgress: number | null;
  deviceBusy: boolean;
  enableDevice: () => Promise<void>;
  online: boolean;
  live: boolean;
  configured: boolean;
  uid: string | null;
  anonymous: boolean;
  authReady: boolean;
  hydrated: boolean;
  config: AppConfig;
  toast: ToastMessage | null;
  notify: (message: string, tone?: ToastMessage["tone"]) => void;
  dismissToast: () => void;
  googleBusy: boolean;
  signInGoogle: () => Promise<void>;
  signOutCurrent: () => Promise<void>;
  resetDemo: () => void;
  exportData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [analyses, setAnalyses] = useState<MenuAnalysis[]>([]);
  const [saved, setSaved] = useState<SavedDish[]>([]);
  const [trip, setTrip] = useState<Trip>(DEFAULT_TRIP);
  const [device, setDevice] = useState<DeviceAvailability>("unknown");
  const [deviceProgress, setDeviceProgress] = useState<number | null>(null);
  const [deviceBusy, setDeviceBusy] = useState(false);
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  const [uid, setUid] = useState<string | null>(null);
  const [anonymous, setAnonymous] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const toastTimer = useRef<number | null>(null);
  const savedRef = useRef<SavedDish[]>([]);

  const applySaved = useCallback((next: SavedDish[]) => {
    savedRef.current = next;
    setSaved(next);
  }, []);

  const notify = useCallback((message: string, tone: ToastMessage["tone"] = "info") => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, tone });
    toastTimer.current = window.setTimeout(() => setToast(null), 4800);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  // Initial hydration: local first (instant), then Firebase auth + remote profile.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const localProfile = normaliseProfile(await loadProfile(null));
        if (!cancelled && localProfile) setProfile(localProfile);
        const localAnalyses = normaliseAnalysisList(await listAnalyses(null));
        const localSaved = normaliseSavedList(await listSaved(null));
        const localTrip = normaliseTrip(await loadTrip(null));
        if (!cancelled) {
          setAnalyses(localAnalyses);
          applySaved(localSaved);
          if (localTrip) setTrip(localTrip);
        }

        const auth = await ensureAuth();
        if (cancelled) return;
        setUid(auth.uid);
        setAnonymous(auth.anonymous);
        setAuthReady(true);

        if (auth.uid) {
          const remoteProfile = normaliseProfile(await loadProfile(auth.uid));
          if (cancelled) return;
          if (remoteProfile && remoteProfile.updatedAt > (localProfile?.updatedAt ?? 0)) {
            setProfile(remoteProfile);
          }
          const [remoteAnalyses, remoteSaved, remoteTrip] = await Promise.all([
            listAnalyses(auth.uid),
            listSaved(auth.uid),
            loadTrip(auth.uid)
          ]);
          if (cancelled) return;
          const nextAnalyses = normaliseAnalysisList(remoteAnalyses);
          const nextSaved = normaliseSavedList(remoteSaved);
          const nextTrip = normaliseTrip(remoteTrip);
          if (nextAnalyses.length) setAnalyses(nextAnalyses);
          if (nextSaved.length) applySaved(nextSaved);
          if (nextTrip) setTrip(nextTrip);
        }
      } catch {
        // Local storage or auth can be blocked (private mode, disabled cookies).
        // The app still runs in memory; mark hydration done so the UI is usable.
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [applySaved]);

  // Keep the uid in sync after linking an anonymous account to Google, and
  // clear it after sign-out so writes stop targeting the previous account.
  useEffect(() => {
    return listenAuth((user) => {
      if (!user) {
        setUid(null);
        setAnonymous(true);
        return;
      }
      setUid(user.uid);
      setAnonymous(user.isAnonymous);
    });
  }, []);

  // Clear the toast timer when the provider unmounts.
  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  // Persist the profile locally and (when signed in) to Firestore.
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      void saveProfile(profile, uid);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [profile, uid, hydrated]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    void readDeviceAvailability().then(setDevice);
    const onVisible = () => {
      if (document.visibilityState === "visible") void readDeviceAvailability().then(setDevice);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  useEffect(() => {
    void loadRemoteConfig().then(setConfig);
  }, []);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setProfile((prev) => ({ ...prev, ...patch, updatedAt: Date.now() }));
  }, []);

  const addAnalysis = useCallback(
    async (analysis: MenuAnalysis) => {
      setAnalyses((prev) => [analysis, ...prev.filter((a) => a.id !== analysis.id)].slice(0, 25));
      await saveAnalysis(analysis, uid);
    },
    [uid]
  );

  const removeAnalysis = useCallback(
    async (id: string) => {
      setAnalyses((prev) => prev.filter((a) => a.id !== id));
      await removeAnalysisStore(id, uid);
      notify("Analysis removed.", "success");
    },
    [uid, notify]
  );

  const toggleSaved = useCallback(
    async (dish: SavedDish) => {
      const current = savedRef.current;
      const exists = current.some((d) => d.id === dish.id);
      const next = exists
        ? current.filter((d) => d.id !== dish.id)
        : [dish, ...current.filter((d) => d.id !== dish.id)];
      applySaved(next);
      try {
        if (exists) {
          await removeSavedDish(dish.id, uid);
          notify("Removed from saved.", "success");
          return false;
        }
        await saveDish(dish, uid);
        notify("Saved for your next trip.", "success");
        return true;
      } catch {
        // Storage failures are non-fatal; keep the optimistic in-memory state.
        notify(exists ? "Could not update saved dishes." : "Saved on this device only.", "warning");
        return !exists;
      }
    },
    [applySaved, uid, notify]
  );

  const removeSaved = useCallback(
    async (id: string) => {
      const next = savedRef.current.filter((d) => d.id !== id);
      applySaved(next);
      try {
        await removeSavedDish(id, uid);
        notify("Removed from saved.", "success");
      } catch {
        notify("Could not remove that dish.", "error");
      }
    },
    [applySaved, uid, notify]
  );

  const updateTrip = useCallback((patch: Partial<Trip>) => {
    setTrip((prev) => ({ ...prev, ...patch, updatedAt: Date.now() }));
  }, []);

  const applyTripPlan = useCallback(
    async (plan: TripPlan, patch?: Partial<Trip>) => {
      const next = { ...trip, ...patch, plan, updatedAt: Date.now() };
      setTrip(next);
      await saveTrip(next, uid);
    },
    [trip, uid]
  );

  const markOfflineReady = useCallback(async () => {
    const next = { ...trip, offlineReady: true, updatedAt: Date.now() };
    setTrip(next);
    await saveTrip(next, uid);
    notify("Offline pack saved on this device.", "success");
  }, [trip, uid, notify]);

  const refreshDevice = useCallback(async () => {
    const next = await readDeviceAvailability();
    setDevice(next);
  }, []);

  const enableDevice = useCallback(async () => {
    setDeviceBusy(true);
    setDeviceProgress(0);
    try {
      await warmDeviceModel((fraction) => setDeviceProgress(fraction));
      await refreshDevice();
      notify("On-device model is ready. Menus stay on this device.", "success");
    } catch (error) {
      notify(sanitizeError(error, "Could not prepare the on-device model."), "error");
      await refreshDevice();
    } finally {
      setDeviceBusy(false);
      setDeviceProgress(null);
    }
  }, [notify, refreshDevice]);

  const signInGoogle = useCallback(async () => {
    setGoogleBusy(true);
    try {
      const result = await signInWithGoogle();
      if (!result.ok) {
        notify(result.message ?? "Google sign-in failed.", "error");
        return;
      }
      notify("Signed in. Your trips and saved dishes will sync.", "success");
      const auth = await ensureAuth();
      setUid(auth.uid);
      setAnonymous(auth.anonymous);
      const remote = normaliseProfile(await loadProfile(auth.uid));
      if (remote) setProfile(remote);
      const [remoteAnalyses, remoteSaved] = await Promise.all([listAnalyses(auth.uid), listSaved(auth.uid)]);
      const nextAnalyses = normaliseAnalysisList(remoteAnalyses);
      const nextSaved = normaliseSavedList(remoteSaved);
      if (nextAnalyses.length) setAnalyses(nextAnalyses);
      if (nextSaved.length) applySaved(nextSaved);
    } catch (error) {
      notify(sanitizeError(error, "Google sign-in failed."), "error");
    } finally {
      setGoogleBusy(false);
    }
  }, [notify, applySaved]);

  const signOutCurrent = useCallback(async () => {
    try {
      await signOutUser();
      setUid(null);
      setAnonymous(true);
      notify("Signed out.", "success");
    } catch (error) {
      notify(sanitizeError(error, "Could not sign out."), "error");
    }
  }, [notify]);

  const resetDemo = useCallback(() => {
    try {
      clearLocalData();
    } catch {
      // Storage can be blocked; reloading still resets the in-memory session.
    }
    window.location.reload();
  }, []);

  const exportData = useCallback(() => {
    try {
      const payload = {
        exportedAt: new Date().toISOString(),
        profile,
        analyses,
        saved,
        trip
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "allertable-export.json";
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      // Revoking immediately can cancel the download in some browsers.
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify("Your data was exported as JSON.", "success");
    } catch {
      notify("Could not export your data in this browser.", "error");
    }
  }, [profile, analyses, saved, trip, notify]);

  const value = useMemo<AppContextValue>(
    () => ({
      profile,
      updateProfile,
      analyses,
      addAnalysis,
      removeAnalysis,
      saved,
      toggleSaved,
      removeSaved,
      trip,
      updateTrip,
      applyTripPlan,
      markOfflineReady,
      device,
      refreshDevice,
      deviceProgress,
      deviceBusy,
      enableDevice,
      online,
      live: !isDemoMode && isFirebaseConfigured,
      configured: isFirebaseConfigured,
      uid,
      anonymous,
      authReady,
      hydrated,
      config,
      toast,
      notify,
      dismissToast,
      googleBusy,
      signInGoogle,
      signOutCurrent,
      resetDemo,
      exportData
    }),
    [
      profile,
      updateProfile,
      analyses,
      addAnalysis,
      removeAnalysis,
      saved,
      toggleSaved,
      removeSaved,
      trip,
      updateTrip,
      applyTripPlan,
      markOfflineReady,
      device,
      refreshDevice,
      deviceProgress,
      deviceBusy,
      enableDevice,
      online,
      uid,
      anonymous,
      authReady,
      hydrated,
      config,
      toast,
      notify,
      dismissToast,
      googleBusy,
      signInGoogle,
      signOutCurrent,
      resetDemo,
      exportData
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}
