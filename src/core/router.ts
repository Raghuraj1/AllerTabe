import type { DeviceAvailability, InferenceModeName, PrivacyMode } from "../domain/types";

export type RequestKind = "menu_image" | "menu_text" | "dish_question" | "waiter_card" | "trip_plan";
export type UserPreference = "auto" | "fast" | "private" | "quality";

export interface RoutingInput {
  kind: RequestKind;
  textLength: number;
  hasImage: boolean;
  online: boolean;
  device: DeviceAvailability;
  privacyMode: PrivacyMode;
  preference?: UserPreference;
  hasPersonalContext?: boolean;
  maxOnDeviceChars?: number;
}

export interface RoutingPlan {
  mode: InferenceModeName;
  reason: string;
  shortReason: string;
  deviceUsable: boolean;
  initDevice: boolean;
  chunk: boolean;
  expectedSource: "ON_DEVICE" | "IN_CLOUD" | "RULES";
  maxChars: number;
}

export const DEFAULT_MAX_ON_DEVICE_CHARS = 4500;
export const CLOUD_CHUNK_CHARS = 6000;

const usable = new Set<DeviceAvailability>(["available", "downloadable", "downloading"]);

export function planRoute(input: RoutingInput): RoutingPlan {
  const maxChars = input.maxOnDeviceChars ?? DEFAULT_MAX_ON_DEVICE_CHARS;
  const deviceUsable = usable.has(input.device);
  const deviceReady = input.device === "available";
  const preference = input.preference ?? "auto";

  const build = (
    mode: InferenceModeName,
    reason: string,
    shortReason: string,
    expectedSource: RoutingPlan["expectedSource"]
  ): RoutingPlan => ({
    mode,
    reason,
    shortReason,
    deviceUsable,
    initDevice: deviceUsable && mode !== "only_in_cloud",
    chunk: input.textLength > CLOUD_CHUNK_CHARS,
    expectedSource,
    maxChars
  });

  // 1. A user who asked for privacy gets privacy, even if it costs quality.
  if (input.privacyMode === "strict" || preference === "private") {
    return build(
      "only_on_device",
      deviceUsable
        ? "Strict privacy is on. This request is restricted to the on-device model — the menu text and your allergy profile never leave this device."
        : "Strict privacy is on, but this browser has no on-device model. AllerTable will use its local rules only and will not call the cloud.",
      "Strict privacy · on-device only",
      deviceReady ? "ON_DEVICE" : "RULES"
    );
  }

  // 2. Offline: the on-device model is the only model.
  if (!input.online) {
    return build(
      "only_on_device",
      deviceUsable
        ? "You are offline. The on-device model will read this without a network connection."
        : "You are offline and there is no on-device model. AllerTable can still apply its local allergen rules, but cannot read new menu text.",
      "Offline · on-device only",
      deviceReady ? "ON_DEVICE" : "RULES"
    );
  }

  // 3. Translation quality matters more than cost for a card a server will read.
  if (input.kind === "waiter_card") {
    return build(
      "prefer_in_cloud",
      "Waiter cards need careful, idiomatic translation. The cloud model writes it, then the card is cached on this device for offline use.",
      "Cloud translation · cached for offline",
      "IN_CLOUD"
    );
  }

  if (input.kind === "trip_plan") {
    return build(
      "prefer_in_cloud",
      "A trip plan needs broad world knowledge and local context, so it is better served by the cloud model.",
      "Cloud planning · saved offline",
      "IN_CLOUD"
    );
  }

  // 4. Long documents exceed a comfortable on-device window.
  if (input.textLength > maxChars) {
    return build(
      "prefer_in_cloud",
      `This request is ${input.textLength.toLocaleString()} characters, above the ${maxChars.toLocaleString()}-character comfort limit for on-device structured output. The cloud model has the context window for it.`,
      "Long menu · cloud context",
      "IN_CLOUD"
    );
  }

  // 5. Images are the sweet spot for the on-device multimodal model.
  if (input.kind === "menu_image" || input.hasImage) {
    return build(
      deviceUsable ? "prefer_on_device" : "prefer_in_cloud",
      deviceUsable
        ? "A menu photo fits the on-device multimodal model. It reads the image locally, then falls back to the cloud only if it cannot finish."
        : "This browser has no on-device model. The cloud model will read the menu photo; your allergy profile is not sent.",
      deviceUsable ? "On-device vision · cloud fallback" : "Cloud vision · local profile",
      deviceReady ? "ON_DEVICE" : "IN_CLOUD"
    );
  }

  // 6. Short text and dish questions prefer the local model.
  if (input.kind === "menu_text" || input.kind === "dish_question") {
    return build(
      deviceUsable ? "prefer_on_device" : "prefer_in_cloud",
      deviceUsable
        ? "Short text is a good fit for the on-device model: private, free and fast. The SDK falls back automatically if the local model is busy."
        : "No on-device model is available here, so the cloud model handles this with only the menu text and your allergen list.",
      deviceUsable ? "On-device · automatic fallback" : "Cloud · no profile sent",
      deviceReady ? "ON_DEVICE" : "IN_CLOUD"
    );
  }

  return build(
    "prefer_on_device",
    "Prefer the on-device model, with an automatic cloud fallback.",
    "On-device · automatic fallback",
    deviceReady ? "ON_DEVICE" : "IN_CLOUD"
  );
}

export function modeLabel(mode: InferenceModeName): string {
  switch (mode) {
    case "prefer_on_device":
      return "Prefer on-device";
    case "prefer_in_cloud":
      return "Prefer cloud";
    case "only_on_device":
      return "On-device only";
    case "only_in_cloud":
      return "Cloud only";
  }
}

export function sourceLabel(source: string): string {
  switch (source) {
    case "ON_DEVICE":
      return "On device";
    case "IN_CLOUD":
      return "In cloud";
    case "DEMO":
      return "Demo engine";
    default:
      return "Local rules";
  }
}
