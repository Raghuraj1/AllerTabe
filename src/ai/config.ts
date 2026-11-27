import { getRemoteConfig, fetchAndActivate, getValue, type RemoteConfig } from "firebase/remote-config";
import { getFirebase, isDemoMode } from "./firebase";

export interface AppConfig {
  cloudModel: string;
  maxOnDeviceChars: number;
  featureTripPlanner: boolean;
  featureWaiterCard: boolean;
  demoBanner: boolean;
}

export const DEFAULT_CONFIG: AppConfig = {
  cloudModel: "gemini-3.5-flash-lite",
  maxOnDeviceChars: 4500,
  featureTripPlanner: true,
  featureWaiterCard: true,
  demoBanner: true
};

let remote: RemoteConfig | null = null;
let cached: AppConfig = DEFAULT_CONFIG;

export async function loadRemoteConfig(): Promise<AppConfig> {
  if (isDemoMode) return cached;
  const bundle = getFirebase();
  if (!bundle) return cached;
  try {
    if (!remote) {
      remote = getRemoteConfig(bundle.app);
      remote.settings.minimumFetchIntervalMillis = import.meta.env.DEV ? 0 : 60 * 60 * 1000;
      remote.defaultConfig = {
        cloud_model: DEFAULT_CONFIG.cloudModel,
        max_ondevice_chars: String(DEFAULT_CONFIG.maxOnDeviceChars),
        feature_trip_planner: true,
        feature_waiter_card: true,
        demo_banner: true
      };
    }
    await Promise.race([
      fetchAndActivate(remote),
      new Promise((_, reject) => setTimeout(() => reject(new Error("Remote Config timed out")), 4000))
    ]);
    const model = getValue(remote, "cloud_model").asString();
    const maxChars = Number(getValue(remote, "max_ondevice_chars").asString());
    cached = {
      cloudModel: model || DEFAULT_CONFIG.cloudModel,
      maxOnDeviceChars: Number.isFinite(maxChars) && maxChars > 500 ? maxChars : DEFAULT_CONFIG.maxOnDeviceChars,
      featureTripPlanner: getValue(remote, "feature_trip_planner").asBoolean(),
      featureWaiterCard: getValue(remote, "feature_waiter_card").asBoolean(),
      demoBanner: getValue(remote, "demo_banner").asBoolean()
    };
    return cached;
  } catch {
    return cached;
  }
}

export function currentConfig(): AppConfig {
  return cached;
}
