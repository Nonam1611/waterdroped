import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CloudRain, ImageIcon, Link2, Loader2, RotateCcw, Sparkles, Upload, Waves } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { WaterSurface, type WaterBackground } from "@/components/WaterSurface";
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

const isVideo = (s: string) => /\.(mp4|webm|ogv|mov|m4v)(\?|#|$)/i.test(s);

function Index() {
  const [rain, setRain] = useState(false);
  const clearRef = useRef<(() => void) | null>(null);
  const [params, setParams] = useState<WaterParams>(DEFAULT_PARAMS);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const generate = useServerFn(generateWaterParams);
  const [background, setBackground] = useState<WaterBackground | null>(null);
  const [bgOpen, setBgOpen] = useState(false);
  const [bgUrl, setBgUrl] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const url = q.get("bg");
    if (url) setBackground({ url, kind: q.get("type") === "video" || isVideo(url) ? "video" : "image" });
  }, []);

  const applyUrl = (url: string) => {
    const u = new URL(window.location.href);
    if (url) u.searchParams.set("bg", url); else u.searchParams.delete("bg");
    u.searchParams.delete("type");
    window.history.replaceState(null, "", u);
  };

  return (
    <main className="water-app">
      <WaterSurface rain={rain} clearRef={clearRef} params={params} background={background}
        onBackgroundError={() => { setBackground(null); applyUrl(""); setStatus("Không tải được hình nền (link có thể chặn truy cập)."); }} />

      <div className="water-bg-panel">
        <Button variant="waterIcon" size="icon" onClick={() => setBgOpen((v) => !v)} aria-label="Đổi hình nền" title="Đổi hình nền" aria-expanded={bgOpen}>
          <ImageIcon size={17} strokeWidth={1.8} />
        </Button>
        {bgOpen && (
          <div className="water-bg-menu">
            <span className="water-tools-label">HÌNH NỀN · ẢNH HOẶC VIDEO</span>
            <form className="water-ai" onSubmit={(e) => {
              e.preventDefault();
              const url = bgUrl.trim();
              if (!/^https?:\/\//i.test(url)) { setStatus("Link phải bắt đầu bằng http(s)://"); return; }
              setBackground({ url, kind: isVideo(url) ? "video" : "image" }); applyUrl(url); setStatus("Đã đổi hình nền");
            }}>
              <input value={bgUrl} onChange={(e) => setBgUrl(e.target.value)} placeholder="Dán link ảnh / video…" aria-label="Link hình nền" />
              <Button type="submit" variant="waterIcon" size="icon" aria-label="Áp dụng link" title="Áp dụng link"><Link2 size={17} strokeWidth={1.8} /></Button>
            </form>
            <div className="water-bg-row">
              <Button variant="water" onClick={() => fileRef.current?.click()}><Upload size={16} /><span>Từ thiết bị</span></Button>
              <Button variant="water" onClick={() => { setBackground(null); applyUrl(""); setStatus("Đã về nền mặc định"); }}><RotateCcw size={16} /><span>Mặc định</span></Button>
            </div>
            <input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setBackground({ url: URL.createObjectURL(f), kind: f.type.startsWith("video") ? "video" : "image" });
              applyUrl(""); setStatus(`Đã đổi hình nền: ${f.name}`);
              e.target.value = "";
            }} />
          </div>
        )}
      </div>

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