import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { CloudRain, Loader2, RotateCcw, Sparkles, Waves } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { WaterSurface } from "@/components/WaterSurface";
import { generateWaterParams } from "@/lib/water-ai.functions";
import { DEFAULT_PARAMS, type WaterParams } from "@/lib/water-params";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Stillwater — Interactive Water Ripples" },
      { name: "description", content: "A calm, interactive water surface. Touch, drag, or let the rain fall to make ripples." },
      { property: "og:title", content: "Stillwater — Interactive Water Ripples" },
      { property: "og:description", content: "A calm, interactive water surface. Touch, drag, or let the rain fall to make ripples." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [rain, setRain] = useState(false);
  const clearRef = useRef<(() => void) | null>(null);
  const [params, setParams] = useState<WaterParams>(DEFAULT_PARAMS);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const generate = useServerFn(generateWaterParams);

  return (
    <main className="water-app">
      <WaterSurface rain={rain} clearRef={clearRef} params={params} />

      <header className="water-header">
        <div className="water-brand" aria-label="Stillwater">
          <span className="water-brand-mark"><Waves size={20} strokeWidth={1.7} /></span>
          <span>stillwater<span className="brand-period">.</span></span>
        </div>
        <div className="water-header-actions">
          <span className="water-header-label">AN INTERACTIVE MOMENT OF CALM</span>
          <Button variant="waterIcon" size="icon" onClick={() => clearRef.current?.()} aria-label="Clear ripples" title="Clear ripples">
            <RotateCcw size={17} strokeWidth={1.8} />
          </Button>
        </div>
      </header>

      <div className="water-bottom">
        <div className="water-instruction">
          <span className="water-instruction-line" />
          <div>
            <span className="water-eyebrow">MAKE A MOMENT</span>
            <p>Touch the water.</p>
            <span className="water-subline">Tap · drag · linger</span>
          </div>
        </div>
        <div className="water-tools">
          <span className="water-tools-label">ATMOSPHERE · {params.name}</span>
          <form className="water-ai" onSubmit={async (e) => {
            e.preventDefault();
            if (busy || prompt.trim().length < 2) return;
            setBusy(true); setStatus("Đang tạo…");
            try { const p = await generate({ data: { prompt } }); setParams(p); setStatus(`Đã áp dụng: ${p.name}`); }
            catch (err) { setStatus(err instanceof Error ? err.message : "Có lỗi xảy ra."); }
            finally { setBusy(false); }
          }}>
            <input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Mô tả mặt nước… (vd: mật ong đặc)" aria-label="Mô tả hiệu ứng mặt nước" maxLength={500} />
            <Button type="submit" variant="waterIcon" size="icon" disabled={busy} aria-label="Tạo bằng AI" title="Tạo bằng AI">
              {busy ? <Loader2 size={17} className="animate-spin" /> : <Sparkles size={17} strokeWidth={1.8} />}
            </Button>
            <Button type="button" variant="waterIcon" size="icon" onClick={() => { setParams(DEFAULT_PARAMS); setStatus(""); }} aria-label="Về mặc định" title="Về mặc định">
              <Waves size={17} strokeWidth={1.8} />
            </Button>
          </form>
          {status && <span className="water-ai-status" role="status">{status}</span>}
          <Button variant="water" onClick={() => setRain((value) => !value)} aria-pressed={rain} aria-label={rain ? "Turn rain off" : "Turn rain on"}>
            <CloudRain size={17} strokeWidth={1.8} />
            <span>Rain</span>
            <span className={`rain-indicator ${rain ? "is-on" : ""}`} />
          </Button>
        </div>
      </div>
    </main>
  );
}