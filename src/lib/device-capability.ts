// One shared read of the device so the water canvas and decor layer agree on limits.
export type DeviceCapability = {
  tier: "low" | "mid" | "high";
  /** Absolute DPR ceiling for the WebGL canvas, also bounded by screen area. */
  maxDpr: number;
  /** Index into QLEVELS: initial auto level. */
  autoStart: number;
  /** Index into QLEVELS: highest level auto quality may climb to. */
  autoMax: number;
  /** DPR for the 2D decor overlay. */
  decorDpr: number;
  maxFish: number;
};

export function limitFishCount(requested: number, maxFish: number): number {
  return Math.min(Math.max(0, Math.floor(requested)), Math.max(0, Math.floor(maxFish)));
}

export function detectCapability(): DeviceCapability {
  const nav = navigator as Navigator & { hardwareConcurrency?: number; deviceMemory?: number };
  const isMobileUa = typeof navigator !== "undefined" && /android|iphone|ipad|ipod/i.test(navigator.userAgent);
  const cores = nav.hardwareConcurrency ?? 4;
  const mem = nav.deviceMemory ?? (isMobileUa ? 4 : 8);
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const tier: DeviceCapability["tier"] = cores <= 4 || mem <= 4 ? "low" : small ? "mid" : "high";
  // Keep the render buffer under ~2.2 MP whatever the screen, so huge/retina panels stay smooth.
  const pixels = Math.max(1, window.innerWidth * window.innerHeight);
  const pixelCap = Math.min(2, Math.sqrt(2_200_000 / pixels));
  return {
    tier,
    maxDpr: tier === "low" ? Math.min(1, pixelCap) : tier === "mid" ? Math.min(1.35, pixelCap) : pixelCap,
    autoStart: tier === "low" ? 0 : small ? 1 : 2,
    autoMax: tier === "low" ? 1 : 2,
    decorDpr: tier === "low" ? 1 : Math.min(window.devicePixelRatio || 1, 1.5),
    maxFish: tier === "low" ? 4 : 8,
  };
}

let cached: DeviceCapability | null = null;
export function getCapability(): DeviceCapability {
  if (!cached) cached = detectCapability();
  return cached;
}
