import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore
} from "firebase/firestore";
import { getAI, GoogleAIBackend } from "firebase/ai";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";

const env = import.meta.env;

function envString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Reject obvious template placeholders so a half-filled .env falls back to demo mode. */
function isRealValue(value: string, minLength: number): boolean {
  if (value.length < minLength) return false;
  if (value.includes("YOUR_")) return false;
  return !/^(your|changeme|replace|todo|xxx|example|test)[-_ ]/i.test(value);
}

export const firebaseConfig = {
  apiKey: envString(env.VITE_FIREBASE_API_KEY),
  authDomain: envString(env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: envString(env.VITE_FIREBASE_PROJECT_ID),
  storageBucket: envString(env.VITE_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: envString(env.VITE_FIREBASE_MESSAGING_SENDER_ID),
  appId: envString(env.VITE_FIREBASE_APP_ID)
};

// authDomain is required for popup sign-in, so a build missing it is treated as
// unconfigured rather than shipping a live UI that cannot authenticate.
export const isFirebaseConfigured =
  isRealValue(firebaseConfig.apiKey, 10) &&
  isRealValue(firebaseConfig.authDomain, 4) &&
  isRealValue(firebaseConfig.projectId, 3) &&
  isRealValue(firebaseConfig.appId, 6);

export const forceMock = String(env.VITE_FORCE_MOCK ?? "").toLowerCase() === "true";

export const isDemoMode = forceMock || !isFirebaseConfigured;

type AI = ReturnType<typeof getAI>;

export interface FirebaseBundle {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  ai: AI;
  warnings: string[];
}

let bundle: FirebaseBundle | null = null;
let initError: string | null = null;
let appCheckInitialised = false;
const warnings: string[] = [];

const DEBUG_TOKEN_PATTERN = /^[0-9a-fA-F-]{36}$/;

/**
 * App Check is required by Firebase AI Logic. In production it must use
 * reCAPTCHA Enterprise; the debug provider is only ever enabled in a Vite dev
 * build, so a debug token can never be activated by a shipped bundle.
 */
function setupAppCheck(app: FirebaseApp): void {
  if (appCheckInitialised) return;

  const siteKey = envString(env.VITE_RECAPTCHA_SITE_KEY);
  const rawDebugToken = envString(
    (env as unknown as Record<string, unknown>).VITE_APPCHECK_DEBUG_TOKEN
  );

  if (!siteKey) {
    warnings.push(
      "No reCAPTCHA Enterprise site key was provided. App Check is not initialised, so AI Logic calls may be rejected when enforcement is on."
    );
    return;
  }

  if (import.meta.env.DEV) {
    if (typeof window !== "undefined") {
      if (rawDebugToken) {
        if (DEBUG_TOKEN_PATTERN.test(rawDebugToken)) {
          window.FIREBASE_APPCHECK_DEBUG_TOKEN = rawDebugToken;
        } else {
          warnings.push("VITE_APPCHECK_DEBUG_TOKEN is not a valid debug token and was ignored.");
        }
      } else {
        // Let the SDK mint a debug token and print it in the console.
        window.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
      }
    }
    warnings.push("App Check is using the debug provider. This build is for local development only.");
  } else if (rawDebugToken) {
    // Defence in depth: never let a debug token configure a production build,
    // even if one is accidentally present in the hosting environment.
    warnings.push("Ignoring VITE_APPCHECK_DEBUG_TOKEN in a production build.");
  }

  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true
    });
    appCheckInitialised = true;
  } catch (error) {
    // HMR can re-run this module while the SDK still holds the previous App
    // Check instance. Treat that as already configured.
    const code =
      error && typeof error === "object" && "code" in error
        ? String((error as { code?: unknown }).code)
        : "";
    if (code !== "appCheck/already-initialized") {
      warnings.push("App Check could not be initialised. AI Logic calls may be rejected.");
    }
    appCheckInitialised = true;
  }
}

export function getFirebase(): FirebaseBundle | null {
  if (isDemoMode) return null;
  if (bundle) return bundle;
  if (initError) return null;

  try {
    // Reuse an existing default app so hot reload cannot throw duplicate-app.
    const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

    setupAppCheck(app);

    let db: Firestore;
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
      });
    } catch {
      // Already initialised (hot reload): use the existing instance.
      db = getFirestore(app);
    }

    const auth = getAuth(app);
    const ai = getAI(app, { backend: new GoogleAIBackend() });
    bundle = { app, auth, db, ai, warnings };
    return bundle;
  } catch (error) {
    // Never surface raw SDK/project internals to the UI in production.
    initError = import.meta.env.DEV
      ? error instanceof Error
        ? error.message
        : String(error)
      : "Firebase could not be initialised. Check the project configuration and App Check settings.";
    return null;
  }
}

export function firebaseInitError(): string | null {
  return initError;
}

export function firebaseWarnings(): string[] {
  return [...warnings];
}
