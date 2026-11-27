import type { InferenceSource, MenuAnalysis, PrivacyReceipt } from "./types";

export function buildPrivacyReceipt(input: {
  source: InferenceSource;
  inputKind: "image" | "text" | "sample";
  charsSent: number;
  imagesSent?: number;
}): PrivacyReceipt {
  const stayed = [
    "Your name and profile",
    "Emergency contact",
    "Saved trips and history",
    "This device's analysis log"
  ];

  if (input.source === "ON_DEVICE" || input.source === "RULES" || input.source === "DEMO") {
    return {
      sent: [],
      stayed: ["Menu text or photo", "Allergen profile", ...stayed],
      redactions: 0,
      charsSent: 0,
      imagesSent: 0
    };
  }

  const imagesSent = input.inputKind === "image" ? Math.max(1, input.imagesSent ?? 1) : 0;
  const charsSent = imagesSent > 0 ? 0 : Math.max(0, input.charsSent);

  const sent =
    imagesSent > 0
      ? ["Menu photo (image data)", "Allergen names (needed to flag risk)"]
      : [`Menu text (${charsSent.toLocaleString()} characters)`, "Allergen names (needed to flag risk)"];

  return {
    sent,
    stayed,
    redactions: 0,
    charsSent,
    imagesSent
  };
}

export function analysisHasRisk(analysis: MenuAnalysis): boolean {
  return analysis.summary.avoid > 0 || analysis.summary.high > 0;
}
