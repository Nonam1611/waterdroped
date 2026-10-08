// @ts-expect-error gifenc ships no types
import { GIFEncoder, quantize, applyPalette } from "gifenc";

export async function recordGif(src: HTMLCanvasElement, seconds = 5, fps = 10, width = 360, onProgress?: (p: number) => void): Promise<Blob> {
  const w = width, h = Math.round((src.height / src.width) * w) || w;
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  const enc = GIFEncoder();
  const total = seconds * fps, delay = 1000 / fps;
  for (let i = 0; i < total; i++) {
    ctx.drawImage(src, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const pal = quantize(data, 256);
    enc.writeFrame(applyPalette(data, pal), w, h, { palette: pal, delay });
    onProgress?.((i + 1) / total);
    await new Promise((r) => setTimeout(r, delay));
  }
  enc.finish();
  return new Blob([enc.bytes()], { type: "image/gif" });
}
