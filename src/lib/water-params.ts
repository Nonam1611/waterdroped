export type WaterParams = {
  speed: number; // wave propagation multiplier 0.4–2
  frequency: number; // ripple density 0.5–2
  decay: number; // fade speed 0.4–2.5
  reflection: number; // edge bounce 0–1
  splash: number; // droplet amount 0–2
  refraction: number; // floor distortion 0.3–2.5
  tint: [number, number, number]; // water tint rgb 0–1
  rain: number; // rain rate 0.3–3
  name: string;
};

export const DEFAULT_PARAMS: WaterParams = {
  speed: 1, frequency: 1, decay: 1, reflection: 0.62, splash: 1, refraction: 1,
  tint: [0.018, 0.105, 0.119], rain: 1, name: "Stillwater",
};

const clamp = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};

type RawParams = { [K in keyof WaterParams]?: unknown };

export function sanitizeParams(input: Record<string, unknown>): WaterParams {
  const raw = input as RawParams;
  const d = DEFAULT_PARAMS;
  const t: unknown[] = Array.isArray(raw.tint) ? raw.tint : d.tint;
  return {
    speed: clamp(raw.speed, 0.4, 2, d.speed),
    frequency: clamp(raw.frequency, 0.5, 2, d.frequency),
    decay: clamp(raw.decay, 0.4, 2.5, d.decay),
    reflection: clamp(raw.reflection, 0, 1, d.reflection),
    splash: clamp(raw.splash, 0, 2, d.splash),
    refraction: clamp(raw.refraction, 0.3, 2.5, d.refraction),
    tint: [0, 1, 2].map((i) => clamp(t[i], 0, 0.4, d.tint[i] ?? 0.1)) as [number, number, number],
    rain: clamp(raw.rain, 0.3, 3, d.rain),
    name: typeof raw.name === "string" ? raw.name.slice(0, 40) : "Custom water",
  };
}
