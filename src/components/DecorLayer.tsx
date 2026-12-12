import { useEffect, useRef } from "react";
import { getCapability, limitFishCount } from "@/lib/device-capability";

export type DecorKind = "starfish" | "coral" | "moss" | "algae" | "sand" | "shell";
export type DecorItem = { k: DecorKind; x: number; y: number; s: number; r: number };
type Fish = { x: number; y: number; a: number; v: number; hue: number; ph: number; size: number };

// 2D overlay drawn beneath the water look: soft alpha + wobble mimics refraction, pointer events stay on the water canvas.
export function DecorLayer({ items, fishCount, vortices }: { items: DecorItem[]; fishCount: number; vortices?: React.MutableRefObject<{ x: number; y: number; s: number }[]> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const countRef = useRef(fishCount);
  countRef.current = fishCount;

  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext("2d")!;
    const cap = getCapability(); // match the water canvas' limits on weak devices
    const fish = [] as Fish[];
    let raf = 0, scare: { x: number; y: number; t: number } | null = null;
    const resize = () => { const d = cap.decorDpr; c.width = innerWidth * d; c.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0); };
    resize(); addEventListener("resize", resize);
    const onDown = (e: PointerEvent) => { if ((e.target as Element)?.classList?.contains("water-canvas")) scare = { x: e.clientX, y: e.clientY, t: performance.now() }; };
    addEventListener("pointerdown", onDown);

    const draw = (it: DecorItem, t: number) => {
      const W = innerWidth, H = innerHeight;
      const x = it.x * W + Math.sin(t * 1.3 + it.y * 9) * 1.5, y = it.y * H + Math.cos(t * 1.1 + it.x * 9) * 1.5;
      g.save(); g.translate(x, y); g.rotate(it.r); g.scale(it.s, it.s);
      switch (it.k) {
        case "sand": {
          const gr = g.createRadialGradient(0, 0, 0, 0, 0, 70); gr.addColorStop(0, "rgba(236,214,160,0.75)"); gr.addColorStop(1, "rgba(236,214,160,0)");
          g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, 80, 55, 0, 0, 7); g.fill();
          g.fillStyle = "rgba(180,150,100,0.5)"; for (let i = 0; i < 24; i++) { const a = i * 2.4, r = (i * 37 % 50); g.fillRect(Math.cos(a) * r, Math.sin(a) * r * 0.7, 2, 2); }
          break; }
        case "starfish": {
          g.fillStyle = "#e2643c"; g.beginPath();
          for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? 9 : 26; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
          g.closePath(); g.fill(); g.fillStyle = "rgba(255,210,160,0.7)"; for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4; g.beginPath(); g.arc(Math.cos(a) * 12, Math.sin(a) * 12, 1.8, 0, 7); g.fill(); }
          break; }
        case "shell": {
          g.fillStyle = "#f3dcc8"; g.beginPath(); g.moveTo(0, 14); g.arc(0, 0, 16, Math.PI * 0.85, Math.PI * 2.15); g.closePath(); g.fill();
          g.strokeStyle = "rgba(170,120,100,0.6)"; g.lineWidth = 1.2; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(0, 12); g.lineTo(i * 5, -13); g.stroke(); }
          break; }
        case "coral": {
          g.strokeStyle = "#ef7a8a"; g.lineCap = "round";
          const br = (len: number, w: number, d: number) => { if (d > 4) return; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len); g.stroke(); g.save(); g.translate(0, -len); g.rotate(-0.5 + Math.sin(t + d) * 0.03); br(len * 0.72, w * 0.7, d + 1); g.rotate(1); br(len * 0.72, w * 0.7, d + 1); g.restore(); };
          br(22, 7, 0); break; }
        case "moss": {
          for (let i = 0; i < 18; i++) { const a = i * 2.39, r = 4 + (i * 13 % 26); g.fillStyle = `rgba(${60 + i * 3},${120 + i * 4},60,0.7)`; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r * 0.7, 7 - r * 0.12, 0, 7); g.fill(); }
          break; }
        case "algae": {
          g.strokeStyle = "rgba(70,150,90,0.85)"; g.lineCap = "round";
          for (let s = -2; s <= 2; s++) { g.lineWidth = 4; g.beginPath(); g.moveTo(s * 6, 0);
            for (let j = 1; j <= 8; j++) g.lineTo(s * 6 + Math.sin(t * 1.6 + j * 0.7 + s) * j * 1.4, -j * 8);
            g.stroke(); }
          break; }
      }
      g.restore();
    };

    let prevNow = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) {
        prevNow = now;
        return;
      }
      const dt = Math.min(0.1, Math.max(0.001, (now - prevNow) / 1000));
      prevNow = now;
      const t = now / 1000, W = innerWidth, H = innerHeight;
      g.clearRect(0, 0, W, H); g.globalAlpha = 0.78;
      for (const it of itemsRef.current) draw(it, t);
      const visibleFish = limitFishCount(countRef.current, cap.maxFish);
      while (fish.length < visibleFish) fish.push({ x: Math.random() * W, y: Math.random() * H, a: Math.random() * 7, v: 40, hue: [12, 28, 45, 0][fish.length % 4]!, ph: Math.random() * 7, size: 0.8 + Math.random() * 0.6 });
      fish.length = Math.min(fish.length, visibleFish);
      const sc = scare && now - scare.t < 1500 ? scare : null;
      for (const f of fish) {
        let target = 40 + Math.sin(t * 0.5 + f.ph) * 10;
        f.a += Math.sin(t * 0.7 + f.ph) * 0.012 * (dt * 60);
        if (sc) { const dx = f.x - sc.x, dy = f.y - sc.y, d = Math.hypot(dx, dy); if (d < 260) { const want = Math.atan2(dy, dx); let da = want - f.a; da = Math.atan2(Math.sin(da), Math.cos(da)); f.a += da * 0.15; target = 220; } }
        for (const v of vortices?.current ?? []) {
          const dx = f.x - v.x * W, dy = f.y - v.y * H, d = Math.hypot(dx, dy);
          if (d < 190 * v.s && d > 1) { const want = Math.atan2(dy, dx); let da = want - f.a; da = Math.atan2(Math.sin(da), Math.cos(da)); f.a += da * 0.12; target = Math.max(target, 200); }
        }
        const m = 60; if (f.x < m || f.x > W - m || f.y < m || f.y > H - m) { let da = Math.atan2(H / 2 - f.y, W / 2 - f.x) - f.a; da = Math.atan2(Math.sin(da), Math.cos(da)); f.a += da * 0.04; }
        f.v += (target - f.v) * Math.min(1, 0.06 * dt * 60); f.x += Math.cos(f.a) * f.v * dt; f.y += Math.sin(f.a) * f.v * dt;
        const wag = Math.sin(t * (6 + f.v / 15) + f.ph) * 0.35;
        g.save(); g.translate(f.x, f.y); g.rotate(f.a); g.scale(f.size, f.size);
        g.fillStyle = "rgba(0,30,40,0.18)"; g.beginPath(); g.ellipse(6, 10, 22, 7, 0, 0, 7); g.fill(); // shadow on bed
        g.fillStyle = `hsl(${f.hue} 85% 58%)`;
        g.beginPath(); g.ellipse(0, 0, 22, 8, 0, 0, 7); g.fill();
        g.save(); g.translate(-18, 0); g.rotate(wag); g.beginPath(); g.moveTo(0, 0); g.lineTo(-16, -9); g.quadraticCurveTo(-11, 0, -16, 9); g.closePath(); g.fill(); g.restore();
        g.fillStyle = "rgba(255,255,255,0.75)"; g.beginPath(); g.ellipse(4, -2, 7, 3, 0.2, 0, 7); g.fill();
        g.restore();
      }
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", resize); removeEventListener("pointerdown", onDown); };
  }, []);

  return <canvas ref={ref} className="water-decor" aria-hidden="true" />;
}
