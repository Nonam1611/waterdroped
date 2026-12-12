import { describe, expect, it } from "vitest";
import {
  checkDesktopUpdate,
  getAutoCheckUpdatesPref,
  isAndroidApp,
  isMobileTauri,
  isSafeHttpsUrl,
  isTauri,
  isTauriDesktop,
  sanitizeSnapshot,
  setAutoCheckUpdatesPref,
} from "@/lib/desktop-bridge";
import { WATER_SCENES } from "@/lib/water-scenes";
import { DEFAULT_PHYSICS } from "@/components/WaterSurface";

describe("Desktop bridge & P3 simulation compatibility", () => {
  it("reports non-Tauri environment cleanly in web/jsdom", () => {
    expect(isTauri()).toBe(false);
    expect(isTauriDesktop()).toBe(false);
    expect(isMobileTauri()).toBe(false);
    expect(isAndroidApp()).toBe(false);
  });

  it("persists auto-update preference and checks safely outside Tauri", async () => {
    expect(getAutoCheckUpdatesPref()).toBe(true);
    setAutoCheckUpdatesPref(false);
    expect(getAutoCheckUpdatesPref()).toBe(false);
    setAutoCheckUpdatesPref(true);
    expect(getAutoCheckUpdatesPref()).toBe(true);

    const res = await checkDesktopUpdate();
    expect(res.available).toBe(false);
    expect(res.currentVersion).toBe("1.0.0");
  });

  it("validates external URLs strictly to https://", () => {
    expect(isSafeHttpsUrl("https://github.com/Nonam1611/waterdroped")).toBe(true);
    expect(isSafeHttpsUrl("http://example.com")).toBe(false);
    expect(isSafeHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpsUrl("file:///etc/passwd")).toBe(false);
  });

  it("sanitizes desktop presets and clamps bounds safely", () => {
    const clean = sanitizeSnapshot({
      params: { name: "Biển đêm", speed: 99, decay: -5, tint: [0.1, 0.2, 0.9] },
      physics: { strength: 5, speed: 0.1, refraction: 1.5, wind: -1 },
      lighting: "night",
      season: "winter",
      foam: 10,
      sound: true,
      rain: true,
      fishCount: 99,
      decor: [
        { k: "coral", x: 0.5, y: 0.7, s: 1.2, r: 0 },
        { k: "invalid-kind", x: 0.2, y: 0.2, s: 1, r: 0 },
      ],
    });

    expect(clean.params.speed).toBe(2);
    expect(clean.params.decay).toBe(0.4);
    expect(clean.params.tint[2]).toBe(0.4);
    expect(clean.physics.strength).toBe(2.5);
    expect(clean.physics.speed).toBe(0.4);
    expect(clean.physics.wind).toBe(DEFAULT_PHYSICS.wind);
    expect(clean.lighting).toBe("night");
    expect(clean.season).toBe("winter");
    expect(clean.foam).toBe(2);
    expect(clean.fishCount).toBe(8);
    expect(clean.decor).toHaveLength(1);
    expect(clean.decor[0]?.k).toBe("coral");
  });

  it("keeps built-in Zen scenes valid for both web and desktop", () => {
    expect(WATER_SCENES.length).toBeGreaterThanOrEqual(3);
    for (const scene of WATER_SCENES) {
      const snap = sanitizeSnapshot({
        params: scene.params,
        physics: scene.physics,
        lighting: scene.lighting,
        season: scene.season,
        foam: scene.foam,
        sound: scene.sound,
        rain: scene.rain,
        fishCount: scene.fish,
        decor: scene.decor,
      });
      expect(snap.params.name).toBe(scene.params.name);
      expect(snap.decor.length).toBe(scene.decor.length);
    }
  });
});
