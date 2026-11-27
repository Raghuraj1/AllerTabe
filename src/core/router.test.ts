import { describe, expect, it } from "vitest";
import { DEFAULT_MAX_ON_DEVICE_CHARS, planRoute, type RoutingInput } from "./router";

const base: RoutingInput = {
  kind: "menu_text",
  textLength: 320,
  hasImage: false,
  online: true,
  device: "available",
  privacyMode: "balanced"
};

describe("planRoute", () => {
  it("prefers the on-device model for short text when Nano is ready", () => {
    const plan = planRoute(base);
    expect(plan.mode).toBe("prefer_on_device");
    expect(plan.expectedSource).toBe("ON_DEVICE");
    expect(plan.initDevice).toBe(true);
    expect(plan.chunk).toBe(false);
  });

  it("prefers the on-device model for a menu photo", () => {
    const plan = planRoute({ ...base, kind: "menu_image", textLength: 0, hasImage: true });
    expect(plan.mode).toBe("prefer_on_device");
    expect(plan.initDevice).toBe(true);
  });

  it("falls back to the cloud for a photo when there is no device model", () => {
    const plan = planRoute({
      ...base,
      kind: "menu_image",
      textLength: 0,
      hasImage: true,
      device: "unavailable"
    });
    expect(plan.mode).toBe("prefer_in_cloud");
    expect(plan.expectedSource).toBe("IN_CLOUD");
    expect(plan.initDevice).toBe(false);
  });

  it("routes long menus to the cloud and flags chunking", () => {
    const plan = planRoute({ ...base, textLength: 7000 });
    expect(plan.mode).toBe("prefer_in_cloud");
    expect(plan.expectedSource).toBe("IN_CLOUD");
    expect(plan.chunk).toBe(true);
  });

  it("moves an over-limit menu to the cloud without chunking when it still fits", () => {
    const plan = planRoute({ ...base, textLength: DEFAULT_MAX_ON_DEVICE_CHARS + 500 });
    expect(plan.mode).toBe("prefer_in_cloud");
    expect(plan.chunk).toBe(false);
  });

  it("honours strict privacy even when the device model is missing", () => {
    const plan = planRoute({ ...base, privacyMode: "strict", device: "unavailable" });
    expect(plan.mode).toBe("only_on_device");
    expect(plan.expectedSource).toBe("RULES");
    expect(plan.initDevice).toBe(false);
    expect(plan.reason).toContain("will not call the cloud");
  });

  it("never calls the cloud while offline", () => {
    const plan = planRoute({ ...base, online: false, device: "available" });
    expect(plan.mode).toBe("only_on_device");
    expect(plan.expectedSource).toBe("ON_DEVICE");
  });

  it("degrades to local rules when offline without a device model", () => {
    const plan = planRoute({ ...base, online: false, device: "unavailable" });
    expect(plan.mode).toBe("only_on_device");
    expect(plan.expectedSource).toBe("RULES");
  });

  it("sends waiter cards to the cloud for translation quality", () => {
    const plan = planRoute({ ...base, kind: "waiter_card", textLength: 40 });
    expect(plan.mode).toBe("prefer_in_cloud");
    expect(plan.expectedSource).toBe("IN_CLOUD");
  });

  it("sends trip planning to the cloud", () => {
    const plan = planRoute({ ...base, kind: "trip_plan", textLength: 30 });
    expect(plan.mode).toBe("prefer_in_cloud");
  });

  it("respects a user preference for privacy over cost", () => {
    const plan = planRoute({ ...base, preference: "private", device: "available" });
    expect(plan.mode).toBe("only_on_device");
  });

  it("uses a configured on-device character limit", () => {
    const plan = planRoute({ ...base, textLength: 2000, maxOnDeviceChars: 1000 });
    expect(plan.mode).toBe("prefer_in_cloud");
    expect(plan.chunk).toBe(false);
  });
});
