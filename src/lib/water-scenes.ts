import type { DecorItem } from "@/components/DecorLayer";
import type { Lighting, Season, WaterPhysics } from "@/components/WaterSurface";
import { DEFAULT_PARAMS, type WaterParams } from "@/lib/water-params";

type WaterScene = {
  id: string;
  name: string;
  lighting: Lighting;
  season: Season;
  params: WaterParams;
  physics: WaterPhysics;
  foam: number;
  sound: boolean;
  rain: boolean;
  fish: number;
  decor: DecorItem[];
};

const item = (k: DecorItem["k"], x: number, y: number, s = 1): DecorItem => ({ k, x, y, s, r: 0 });

export const WATER_SCENES: WaterScene[] = [
  {
    id: "koi", name: "Hồ Koi Nhật Bản", lighting: "day", season: "spring",
    params: { ...DEFAULT_PARAMS, name: "Hồ Koi", decay: 1.25, tint: [0.025, 0.12, 0.085] },
    physics: { strength: 0.7, speed: 0.8, refraction: 0.85, wind: 0.2 },
    foam: 0.25, sound: true, rain: false, fish: 4,
    decor: [item("moss", 0.15, 0.7, 1.4), item("moss", 0.22, 0.79), item("algae", 0.82, 0.65), item("sand", 0.5, 0.82, 1.5)],
  },
  {
    id: "reef", name: "Rạn san hô nhiệt đới", lighting: "day", season: "summer",
    params: { ...DEFAULT_PARAMS, name: "Rạn san hô", tint: [0.01, 0.16, 0.19], refraction: 1.2 },
    physics: { strength: 1.1, speed: 1.05, refraction: 1.15, wind: 0.65 },
    foam: 0.7, sound: true, rain: false, fish: 5,
    decor: [item("sand", 0.18, 0.76, 1.6), item("sand", 0.77, 0.8, 1.5), item("coral", 0.17, 0.7, 1.3), item("coral", 0.8, 0.73), item("starfish", 0.33, 0.82), item("shell", 0.68, 0.85), item("algae", 0.1, 0.55)],
  },
  {
    id: "moon", name: "Hồ trăng huyền ảo", lighting: "night", season: "none",
    params: { ...DEFAULT_PARAMS, name: "Hồ trăng", decay: 0.8, splash: 0.5, tint: [0.02, 0.08, 0.18] },
    physics: { strength: 0.55, speed: 0.65, refraction: 0.8, wind: 0.15 },
    foam: 0.15, sound: true, rain: false, fish: 2,
    decor: [item("moss", 0.15, 0.8), item("algae", 0.8, 0.75)],
  },
];