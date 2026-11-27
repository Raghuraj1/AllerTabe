import {
  GoogleAuthProvider,
  linkWithPopup,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
  type User
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc
} from "firebase/firestore";
import { getFirebase, isDemoMode, isFirebaseConfigured } from "../ai/firebase";
import { ALLERGEN_BY_ID, SEVERITY_BY_ID } from "../domain/allergens";
import type {
  AllergenId,
  MenuAnalysis,
  Profile,
  SavedDish,
  Severity,
  SharedCard,
  Trip,
  UserAllergen
} from "../domain/types";

const KEYS = {
  profile: "allertable.profile.v1",
  analyses: "allertable.analyses.v1",
  saved: "allertable.saved.v1",
  trip: "allertable.trip.v1",
  shared: "allertable.shared.v1"
};

const MAX_LOCAL_ANALYSES = 20;
const MAX_LOCAL_SHARED = 20;
const MAX_SHARE_DAYS = 90;
const DAY_MS = 86_400_000;

// Document ids are used in Firestore paths. Firestore permits Unicode ids, so
// we keep them (menu names can be Thai, Japanese, Arabic, …) but forbid "/" and
// the reserved forms that could change the path or collide with internals.
const MAX_ID_LENGTH = 200;
// Share tokens are bearer capabilities. Anything weaker than 24 characters is
// rejected rather than published (crypto.randomUUID gives 32 hex characters).
const SHARED_TOKEN = /^[A-Za-z0-9_-]{24,64}$/;

// ── storage helpers ─────────────────────────────────────────────────────────

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function readLocal<T>(key: string, fallback: T): T {
  const store = storage();
  if (!store) return fallback;
  try {
    const raw = store.getItem(key);
    if (!raw) return fallback;
    // Drop a literal "__proto__" key: JSON.parse alone cannot pollute a
    // prototype, but sanitising here removes the primitive entirely.
    const parsed = JSON.parse(raw, (name, value) => (name === "__proto__" ? undefined : value));
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, value: unknown): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked in private mode. The app keeps working
    // in memory; persistence is a bonus, not a requirement.
  }
}

function clean<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

// ── shape guards ────────────────────────────────────────────────────────────
// Data read back from localStorage or Firestore is untrusted input: a previous
// bug, another device, or a malicious account holder could have written
// anything. Normalise before it reaches the UI.

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function millis(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function safeId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (!value || value.length > MAX_ID_LENGTH) return null;
  if (value.includes("/")) return null;
  if (value === "." || value === "..") return null;
  // Firestore reserves ids of the form __.*__
  if (/^__.*__$/.test(value)) return null;
  // Control characters are never legitimate in our ids.
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;
  return value;
}

function normalizeProfile(value: unknown): Profile | null {
  const raw = asRecord(value);
  if (!raw || !Array.isArray(raw.allergens)) return null;

  const allergens: UserAllergen[] = [];
  for (const item of raw.allergens.slice(0, 30)) {
    const entry = asRecord(item);
    if (!entry || typeof entry.id !== "string" || !(entry.id in ALLERGEN_BY_ID)) continue;
    const severity: Severity =
      typeof entry.severity === "string" && entry.severity in SEVERITY_BY_ID
        ? (entry.severity as Severity)
        : "avoidance";
    const note = typeof entry.note === "string" ? entry.note.slice(0, 200) : undefined;
    allergens.push({ id: entry.id as AllergenId, severity, ...(note ? { note } : {}) });
  }

  const emergency = asRecord(raw.emergencyContact) ?? {};
  const privacyMode =
    raw.privacyMode === "strict" || raw.privacyMode === "cloud" ? raw.privacyMode : "balanced";
  const now = Date.now();

  return {
    id: text(raw.id, 128) || "local",
    displayName: text(raw.displayName, 120),
    allergens,
    otherAvoid: text(raw.otherAvoid, 500),
    privacyMode,
    cardLanguages: Array.isArray(raw.cardLanguages)
      ? raw.cardLanguages.filter((code): code is string => typeof code === "string").slice(0, 12)
      : [],
    emergencyContact: {
      name: text(emergency.name, 120),
      phone: text(emergency.phone, 40)
    },
    onboardingComplete: raw.onboardingComplete === true,
    createdAt: millis(raw.createdAt, now),
    updatedAt: millis(raw.updatedAt, now)
  };
}

function normalizeAnalysis(value: unknown): MenuAnalysis | null {
  const raw = asRecord(value);
  if (!raw || !safeId(raw.id) || !Array.isArray(raw.dishes)) return null;
  if (typeof raw.createdAt !== "number" || !Number.isFinite(raw.createdAt)) return null;
  return raw as unknown as MenuAnalysis;
}

function normalizeSaved(value: unknown): SavedDish | null {
  const raw = asRecord(value);
  if (!raw || !safeId(raw.id) || typeof raw.name !== "string") return null;
  if (typeof raw.createdAt !== "number" || !Number.isFinite(raw.createdAt)) return null;
  return raw as unknown as SavedDish;
}

function normalizeTrip(value: unknown): Trip | null {
  const raw = asRecord(value);
  if (!raw || typeof raw.id !== "string" || typeof raw.updatedAt !== "number") return null;
  return raw as unknown as Trip;
}

function normalizeSharedCard(value: unknown): SharedCard | null {
  const raw = asRecord(value);
  if (!raw || typeof raw.token !== "string" || !SHARED_TOKEN.test(raw.token)) return null;
  const expiresAt = millis(raw.expiresAt, 0);
  if (expiresAt <= 0) return null;
  return {
    token: raw.token,
    ...(typeof raw.ownerUid === "string" ? { ownerUid: raw.ownerUid.slice(0, 128) } : {}),
    language: text(raw.language, 16),
    languageLabel: text(raw.languageLabel, 60),
    title: text(raw.title, 160),
    lines: Array.isArray(raw.lines)
      ? raw.lines.filter((line): line is string => typeof line === "string").slice(0, 24)
      : [],
    allergens: Array.isArray(raw.allergens)
      ? raw.allergens.filter((item): item is string => typeof item === "string").slice(0, 30)
      : [],
    createdAt: millis(raw.createdAt, Date.now()),
    expiresAt
  };
}

// ── auth ────────────────────────────────────────────────────────────────────

let authPromise: Promise<{ uid: string | null; anonymous: boolean }> | null = null;

function currentUid(): string | null {
  if (isDemoMode) return null;
  const bundle = getFirebase();
  const uid = bundle?.auth.currentUser?.uid;
  return typeof uid === "string" && uid.length > 0 ? uid : null;
}

/**
 * Resolve the uid a read/write may target. The caller-supplied uid is only
 * honoured when it matches the currently authenticated user, so a stale React
 * state value can never read or write another account's documents.
 */
function ownerFor(requested: string | null): string | null {
  if (!requested) return null;
  const current = currentUid();
  return current && current === requested ? current : null;
}

function authCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    return String((error as { code?: unknown }).code ?? "");
  }
  return "";
}

/** Map Firebase auth failures to messages that never expose SDK internals. */
function authErrorMessage(error: unknown): string {
  switch (authCode(error)) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Sign-in was cancelled.";
    case "auth/popup-blocked":
      return "Your browser blocked the sign-in popup. Allow popups for this site and try again.";
    case "auth/network-request-failed":
      return "Network error during sign-in. Check your connection and try again.";
    case "auth/too-many-requests":
      return "Too many sign-in attempts. Try again in a few minutes.";
    case "auth/operation-not-allowed":
      return "Google sign-in is not enabled for this project.";
    case "auth/unauthorized-domain":
      return "This domain is not authorised for sign-in.";
    default:
      return "Google sign-in could not be completed. Please try again.";
  }
}

const LINK_FALLBACK_CODES = new Set([
  "auth/credential-already-in-use",
  "auth/email-already-in-use",
  "auth/provider-already-linked"
]);

export function listenAuth(callback: (user: User | null) => void): () => void {
  const bundle = getFirebase();
  if (!bundle) {
    callback(null);
    return () => undefined;
  }
  return onAuthStateChanged(bundle.auth, callback);
}

export async function ensureAuth(): Promise<{ uid: string | null; anonymous: boolean }> {
  if (isDemoMode) return { uid: null, anonymous: true };
  const bundle = getFirebase();
  if (!bundle) return { uid: null, anonymous: true };
  if (bundle.auth.currentUser) {
    return { uid: bundle.auth.currentUser.uid, anonymous: bundle.auth.currentUser.isAnonymous };
  }
  if (!authPromise) {
    authPromise = signInAnonymously(bundle.auth)
      .then((cred) => ({ uid: cred.user.uid, anonymous: cred.user.isAnonymous }))
      .catch(() => ({ uid: null, anonymous: true }))
      .finally(() => {
        authPromise = null;
      });
  }
  return authPromise;
}

export async function signInWithGoogle(): Promise<{ ok: boolean; message?: string }> {
  const bundle = getFirebase();
  if (!bundle) return { ok: false, message: "Add Firebase configuration to sign in." };
  const provider = new GoogleAuthProvider();
  const current = bundle.auth.currentUser;

  try {
    if (current?.isAnonymous) {
      // Preferred path: upgrade the anonymous account in place, keeping the uid
      // and every document already stored under it.
      await linkWithPopup(current, provider);
    } else {
      await signInWithPopup(bundle.auth, provider);
    }
    return { ok: true };
  } catch (error) {
    // The Google account already has a Firebase user. Linking would merge
    // identities, so fall back to a normal sign-in. The anonymous account's
    // data stays on the server under its old uid (never exposed to the new one).
    if (current?.isAnonymous && LINK_FALLBACK_CODES.has(authCode(error))) {
      try {
        await signInWithPopup(bundle.auth, provider);
        return { ok: true };
      } catch (fallbackError) {
        return { ok: false, message: authErrorMessage(fallbackError) };
      }
    }
    return { ok: false, message: authErrorMessage(error) };
  }
}

export async function signOutUser(): Promise<void> {
  const bundle = getFirebase();
  if (!bundle) return;
  await signOut(bundle.auth);
}

// ── profile ─────────────────────────────────────────────────────────────────

export async function loadProfile(uid: string | null): Promise<Profile | null> {
  const local = normalizeProfile(readLocal<unknown>(KEYS.profile, null));
  const owner = ownerFor(uid);
  if (!owner) return local;
  const bundle = getFirebase();
  if (!bundle) return local;
  try {
    const snap = await getDoc(doc(bundle.db, "users", owner));
    if (!snap.exists()) return local;
    return normalizeProfile(snap.data()) ?? local;
  } catch {
    return local;
  }
}

export async function saveProfile(profile: Profile, uid: string | null): Promise<void> {
  const normalized = normalizeProfile(profile);
  if (!normalized) return;
  writeLocal(KEYS.profile, normalized);
  const owner = ownerFor(uid);
  if (!owner) return;
  const bundle = getFirebase();
  if (!bundle) return;
  try {
    await setDoc(doc(bundle.db, "users", owner), clean(normalized), { merge: true });
  } catch {
    // Offline writes are queued by Firestore's persistent cache.
  }
}

// ── analyses ────────────────────────────────────────────────────────────────

function localAnalyses(): MenuAnalysis[] {
  const raw = readLocal<unknown>(KEYS.analyses, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .map(normalizeAnalysis)
    .filter((item): item is MenuAnalysis => item !== null)
    .slice(0, MAX_LOCAL_ANALYSES);
}

export async function listAnalyses(uid: string | null): Promise<MenuAnalysis[]> {
  const local = localAnalyses();
  const owner = ownerFor(uid);
  if (!owner) return local;
  const bundle = getFirebase();
  if (!bundle) return local;
  try {
    const q = query(
      collection(bundle.db, "users", owner, "analyses"),
      orderBy("createdAt", "desc"),
      limit(25)
    );
    const snap = await getDocs(q);
    const remote = snap.docs
      .map((entry) => normalizeAnalysis(entry.data()))
      .filter((item): item is MenuAnalysis => item !== null);
    return remote.length ? remote : local;
  } catch {
    return local;
  }
}

export async function saveAnalysis(analysis: MenuAnalysis, uid: string | null): Promise<void> {
  const id = safeId(analysis.id);
  if (!id) return;
  const existing = localAnalyses();
  writeLocal(
    KEYS.analyses,
    [analysis, ...existing.filter((entry) => entry.id !== id)].slice(0, MAX_LOCAL_ANALYSES)
  );
  const owner = ownerFor(uid);
  if (!owner) return;
  const bundle = getFirebase();
  if (!bundle) return;
  try {
    await setDoc(doc(bundle.db, "users", owner, "analyses", id), clean(analysis));
  } catch {
    // Queued offline.
  }
}

export async function removeAnalysis(id: string, uid: string | null): Promise<void> {
  const safe = safeId(id);
  if (!safe) return;
  writeLocal(
    KEYS.analyses,
    localAnalyses().filter((entry) => entry.id !== safe)
  );
  const owner = ownerFor(uid);
  if (!owner) return;
  const bundle = getFirebase();
  if (!bundle) return;
  try {
    await deleteDoc(doc(bundle.db, "users", owner, "analyses", safe));
  } catch {
    // Ignore.
  }
}

// ── saved dishes ────────────────────────────────────────────────────────────

function localSaved(): SavedDish[] {
  const raw = readLocal<unknown>(KEYS.saved, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .map(normalizeSaved)
    .filter((item): item is SavedDish => item !== null)
    .slice(0, 100);
}

export async function listSaved(uid: string | null): Promise<SavedDish[]> {
  const local = localSaved();
  const owner = ownerFor(uid);
  if (!owner) return local;
  const bundle = getFirebase();
  if (!bundle) return local;
  try {
    const snap = await getDocs(
      query(collection(bundle.db, "users", owner, "saved"), orderBy("createdAt", "desc"), limit(100))
    );
    const remote = snap.docs
      .map((entry) => normalizeSaved(entry.data()))
      .filter((item): item is SavedDish => item !== null);
    return remote.length ? remote : local;
  } catch {
    return local;
  }
}

export async function saveDish(dish: SavedDish, uid: string | null): Promise<void> {
  const id = safeId(dish.id);
  if (!id) return;
  writeLocal(
    KEYS.saved,
    [dish, ...localSaved().filter((entry) => entry.id !== id)].slice(0, 100)
  );
  const owner = ownerFor(uid);
  if (!owner) return;
  const bundle = getFirebase();
  if (!bundle) return;
  try {
    await setDoc(doc(bundle.db, "users", owner, "saved", id), clean(dish));
  } catch {
    // Ignore.
  }
}

export async function removeSavedDish(id: string, uid: string | null): Promise<void> {
  const safe = safeId(id);
  if (!safe) return;
  writeLocal(
    KEYS.saved,
    localSaved().filter((entry) => entry.id !== safe)
  );
  const owner = ownerFor(uid);
  if (!owner) return;
  const bundle = getFirebase();
  if (!bundle) return;
  try {
    await deleteDoc(doc(bundle.db, "users", owner, "saved", safe));
  } catch {
    // Ignore.
  }
}

// ── trip ────────────────────────────────────────────────────────────────────

export function loadLocalTrip(): Trip | null {
  return normalizeTrip(readLocal<unknown>(KEYS.trip, null));
}

export async function loadTrip(uid: string | null): Promise<Trip | null> {
  const local = loadLocalTrip();
  const owner = ownerFor(uid);
  if (!owner) return local;
  const bundle = getFirebase();
  if (!bundle) return local;
  try {
    const snap = await getDoc(doc(bundle.db, "users", owner, "trips", "current"));
    if (!snap.exists()) return local;
    return normalizeTrip(snap.data()) ?? local;
  } catch {
    return local;
  }
}

export async function saveTrip(trip: Trip, uid: string | null): Promise<void> {
  const normalized = normalizeTrip(trip);
  if (!normalized) return;
  writeLocal(KEYS.trip, normalized);
  const owner = ownerFor(uid);
  if (!owner) return;
  const bundle = getFirebase();
  if (!bundle) return;
  try {
    await setDoc(doc(bundle.db, "users", owner, "trips", "current"), clean(normalized));
  } catch {
    // Ignore.
  }
}

// ── shared cards ────────────────────────────────────────────────────────────

function storeLocalShared(card: SharedCard): void {
  const raw = readLocal<unknown>(KEYS.shared, []);
  const existing = Array.isArray(raw)
    ? raw
        .map(normalizeSharedCard)
        .filter((entry): entry is SharedCard => entry !== null)
    : [];
  writeLocal(
    KEYS.shared,
    [card, ...existing.filter((entry) => entry.token !== card.token)].slice(0, MAX_LOCAL_SHARED)
  );
}

export async function createSharedCard(card: SharedCard, uid: string | null): Promise<string> {
  const token = typeof card.token === "string" ? card.token : "";
  if (!SHARED_TOKEN.test(token)) {
    // Never publish a low-entropy bearer token. This also stops a token from
    // being used as a path traversal payload.
    throw new Error("Could not create a secure share link. Please try again.");
  }

  const now = Date.now();
  const expiresAt = millis(card.expiresAt, 0);
  if (expiresAt <= now) throw new Error("That share link has already expired.");
  if (expiresAt > now + MAX_SHARE_DAYS * DAY_MS) {
    throw new Error("A share link can last at most 90 days.");
  }

  const owner = ownerFor(uid) ?? currentUid();
  const payload: SharedCard = {
    token,
    ...(owner ? { ownerUid: owner } : {}),
    language: text(card.language, 16),
    languageLabel: text(card.languageLabel, 60),
    title: text(card.title, 160),
    lines: Array.isArray(card.lines)
      ? card.lines.filter((line): line is string => typeof line === "string").slice(0, 24)
      : [],
    allergens: Array.isArray(card.allergens)
      ? card.allergens.filter((item): item is string => typeof item === "string").slice(0, 30)
      : [],
    createdAt: millis(card.createdAt, now),
    expiresAt
  };

  const bundle = getFirebase();
  if (!owner || !bundle) {
    // Demo builds have no backend; a local card is still useful on this device.
    if (!isDemoMode && isFirebaseConfigured) {
      throw new Error("Sign in to create a link that works on other devices.");
    }
    storeLocalShared(payload);
    return token;
  }

  try {
    await setDoc(doc(bundle.db, "sharedCards", token), clean(payload));
  } catch {
    // Do not silently hand back a link that was never published.
    throw new Error("Could not create the share link. Check your connection and try again.");
  }
  return token;
}

export async function getSharedCard(token: string): Promise<SharedCard | null> {
  if (typeof token !== "string" || !SHARED_TOKEN.test(token)) return null;
  const now = Date.now();

  const raw = readLocal<unknown>(KEYS.shared, []);
  if (Array.isArray(raw)) {
    const local = raw
      .map(normalizeSharedCard)
      .find((entry): entry is SharedCard => entry !== null && entry.token === token);
    if (local) {
      // The capability expires on this device too, not just on the server.
      return local.expiresAt > now ? local : null;
    }
  }

  const bundle = getFirebase();
  if (!bundle) return null;
  try {
    const snap = await getDoc(doc(bundle.db, "sharedCards", token));
    if (!snap.exists()) return null;
    const card = normalizeSharedCard(snap.data());
    if (!card || card.token !== token || card.expiresAt <= now) return null;
    return card;
  } catch {
    return null;
  }
}

// ── data lifecycle ──────────────────────────────────────────────────────────

export function clearLocalData(): void {
  const store = storage();
  if (!store) return;
  for (const key of Object.values(KEYS)) {
    try {
      store.removeItem(key);
    } catch {
      // Ignore.
    }
  }
}

export function exportLocalData(): Record<string, unknown> {
  return {
    exportedAt: new Date().toISOString(),
    profile: normalizeProfile(readLocal<unknown>(KEYS.profile, null)),
    analyses: localAnalyses(),
    saved: localSaved(),
    trip: loadLocalTrip()
  };
}
