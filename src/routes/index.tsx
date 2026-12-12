import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  CloudRain,
  Copy,
  Download,
  Eye,
  EyeOff,
  Volume2,
  VolumeX,
  Film,
  ImageIcon,
  Link2,
  Loader2,
  Maximize2,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
  Waves,
  Sun,
  Leaf,
  SlidersHorizontal,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { WaterSurface, type WaterBackground, type Lighting, type Season, type WaterPhysics, type Quality, DEFAULT_PHYSICS } from "@/components/WaterSurface";
import { AccountPanel } from "@/components/AccountPanel";
import { DesktopUpdateModal } from "@/components/DesktopUpdateModal";
import { DecorLayer, type DecorItem, type DecorKind } from "@/components/DecorLayer";
import { Fish, Trees, Shell, Moon, Check, Tornado, Wind } from "lucide-react";
import { WATER_SCENES } from "@/lib/water-scenes";
const DECOR_TOOLS: [DecorKind, string][] = [["sand", "Cát"], ["starfish", "Sao biển"], ["coral", "San hô"], ["shell", "Vỏ sò"], ["moss", "Rêu"], ["algae", "Tảo"]];
import { generateWaterParams } from "@/lib/water-ai.functions";
import { DEFAULT_PARAMS, type WaterParams } from "@/lib/water-params";
import { getCapability, limitFishCount } from "@/lib/device-capability";
import {
  checkDesktopUpdate,
  copyTextToClipboard,
  exportSnapshotToFile,
  getAutoCheckUpdatesPref,
  importSnapshotFromFile,
  isTauri,
  isTauriDesktop,
  loadSnapshotFromAppData,
  openLocalMediaFile,
  saveGifToDisk,
  saveSnapshotToAppData,
  sendDesktopNotification,
  setAutoCheckUpdatesPref,
  subscribeBeforeClose,
  subscribeDesktopMenu,
  toggleDesktopFullscreen,
  type DesktopUpdateInfo,
  type StillwaterSnapshot,
  type UpdateProgress,
} from "@/lib/desktop-bridge";
import {
  collectGraphicsDiagnostics,
  formatDiagnosticsSummary,
} from "@/lib/graphics-diagnostics";

const LIGHT_ORDER: Lighting[] = ["default", "day", "sunset", "night"];
const LIGHT_LABEL: Record<Lighting, string> = { default: "Ánh sáng gốc", day: "Ngày", sunset: "Hoàng hôn", night: "Đêm" };
const SEASON_ORDER: Season[] = ["none", "spring", "summer", "autumn", "winter"];
const SEASON_LABEL: Record<Season, string> = { none: "Không mùa", spring: "Xuân", summer: "Hạ", autumn: "Thu", winter: "Đông" };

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
const isImage = (s: string) => /\.(jpe?g|png|webp|gif|avif|bmp|svg)(\?|#|$)/i.test(s);
async function detectKind(url: string): Promise<"image" | "video"> {
  if (isVideo(url)) return "video";
  if (isImage(url)) return "image";
  try {
    const r = await fetch(url, { method: "HEAD" });
    return (r.headers.get("content-type") ?? "").startsWith("video") ? "video" : "image";
  } catch {
    try {
      const r = await fetch(url, { headers: { Range: "bytes=0-0" } });
      return (r.headers.get("content-type") ?? "").startsWith("video") ? "video" : "image";
    } catch { return "image"; }
  }
}

function Index() {
  const capability = getCapability();
  const [rain, setRain] = useState(false);
  const [lighting, setLighting] = useState<Lighting>("default");
  const [season, setSeason] = useState<Season>("none");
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

  const [hidden, setHidden] = useState(false);
  const [physics, setPhysics] = useState<WaterPhysics>(DEFAULT_PHYSICS);
  const [physOpen, setPhysOpen] = useState(false);
  const [gifBusy, setGifBusy] = useState(false);
  const [quality, setQuality] = useState<Quality>("auto");
  const [showFps, setShowFps] = useState(false);
  const [fps, setFps] = useState("");
  const [foam, setFoam] = useState(1);
  const [sound, setSound] = useState(false);
  const [decorOpen, setDecorOpen] = useState(false);
  const [decorTool, setDecorTool] = useState<DecorKind | null>(null);
  const [decor, setDecor] = useState<DecorItem[]>([]);
  const [fishCount, setFishCount] = useState(0);
  const [sceneOpen, setSceneOpen] = useState(false);
  const [vortexMode, setVortexMode] = useState(false);
  const [glow, setGlow] = useState(false);
  const [flow, setFlow] = useState(false);
  const [streamMode, setStreamMode] = useState(false);
  const [desktopMode, setDesktopMode] = useState(false);
  const [nativeTauri, setNativeTauri] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<DesktopUpdateInfo | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [updateProgress, setUpdateProgress] = useState<UpdateProgress | null>(null);
  const [updateError, setUpdateError] = useState("");
  const [autoCheckUpdates, setAutoCheckUpdates] = useState(true);
  const [updatingApp, setUpdatingApp] = useState(false);
  const vortexShare = useRef<{ x: number; y: number; s: number }[]>([]);
  const hydratedRef = useRef(false);
  const prevBlobBgRef = useRef<string | null>(null);

  const buildSnapshot = useCallback(
    (): StillwaterSnapshot => ({
      version: 1,
      params,
      physics,
      lighting,
      season,
      foam,
      sound,
      rain,
      fishCount,
      decor,
    }),
    [params, physics, lighting, season, foam, sound, rain, fishCount, decor],
  );

  const applySnapshot = useCallback(
    (snap: StillwaterSnapshot) => {
      setParams(snap.params);
      setPhysics(snap.physics);
      setLighting(snap.lighting);
      setSeason(snap.season);
      setFoam(snap.foam);
      setSound(snap.sound);
      setRain(snap.rain);
      setFishCount(limitFishCount(snap.fishCount, capability.maxFish));
      setDecor(snap.decor);
    },
    [capability.maxFish],
  );

  const snapshotRef = useRef(buildSnapshot);
  snapshotRef.current = buildSnapshot;

  useEffect(() => {
    setDesktopMode(isTauriDesktop());
    setNativeTauri(isTauri());
    let active = true;
    (async () => {
      const savedDesktop = await loadSnapshotFromAppData();
      if (!active) return;
      if (savedDesktop) {
        applySnapshot(savedDesktop);
        hydratedRef.current = true;
        return;
      }
      try {
        const s = JSON.parse(localStorage.getItem("sw-decor") ?? "null");
        if (s) {
          setDecor(s.items ?? []);
          setFishCount(limitFishCount(Number(s.fish ?? 0), capability.maxFish));
        }
      } catch {
        /* ignore */
      }
      hydratedRef.current = true;
    })();
    return () => {
      active = false;
    };
  }, [applySnapshot, capability.maxFish]);

  useEffect(() => {
    const prev = prevBlobBgRef.current;
    const next = background?.url && background.url.startsWith("blob:") ? background.url : null;
    if (prev && prev !== next) {
      URL.revokeObjectURL(prev);
    }
    prevBlobBgRef.current = next;
  }, [background]);

  useEffect(() => {
    localStorage.setItem("sw-decor", JSON.stringify({ items: decor, fish: fishCount }));
  }, [decor, fishCount]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    const timer = setTimeout(() => {
      void saveSnapshotToAppData(buildSnapshot());
    }, 350);
    return () => clearTimeout(timer);
  }, [buildSnapshot]);

  useEffect(() => {
    const flushState = () => {
      if (hydratedRef.current) {
        void saveSnapshotToAppData(snapshotRef.current());
      }
    };
    const onVisibility = () => {
      if (document.hidden) {
        flushState();
        void import("@/lib/water-audio").then((m) => m.stopAudio());
      } else if (sound) {
        void import("@/lib/water-audio").then((m) => m.startAudio());
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flushState);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flushState);
    };
  }, [sound]);

  useEffect(() => {
    if (!decorTool) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element)?.classList?.contains("water-canvas")) return;
      setDecor((d) => [...d.slice(-59), { k: decorTool, x: e.clientX / innerWidth, y: e.clientY / innerHeight, s: 0.8 + Math.random() * 0.5, r: Math.random() * 6.28 * (decorTool === "coral" || decorTool === "algae" ? 0.05 : 1) }]);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [decorTool]);
  useEffect(() => {
    if (!sound) return;
    let audio: typeof import("@/lib/water-audio") | null = null;
    let rainT: ReturnType<typeof setTimeout>;
    const onDown = (e: PointerEvent) => { if ((e.target as Element)?.classList?.contains("water-canvas")) audio?.plink(1); };
    import("@/lib/water-audio").then((m) => { audio = m; m.startAudio(); });
    window.addEventListener("pointerdown", onDown);
    const tick = () => { if (rainRef2.current) audio?.plink(0.35); rainT = setTimeout(tick, 250 + Math.random() * 600); };
    tick();
    return () => { window.removeEventListener("pointerdown", onDown); clearTimeout(rainT); audio?.stopAudio(); };
  }, [sound]);
  const rainRef2 = useRef(false);
  rainRef2.current = rain;
  useEffect(() => { if (sound) import("@/lib/water-audio").then((m) => m.setRainSound(rain)); }, [rain, sound]);
  const showFpsRef = useRef(false);
  showFpsRef.current = showFps;

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const url = q.get("bg");
    if (!url) return;
    const t = q.get("type");
    if (t === "video" || t === "image") setBackground({ url, kind: t });
    else detectKind(url).then((kind) => setBackground({ url, kind }));
  }, []);

  const applyUrl = (url: string) => {
    const u = new URL(window.location.href);
    if (url) u.searchParams.set("bg", url); else u.searchParams.delete("bg");
    u.searchParams.delete("type");
    window.history.replaceState(null, "", u);
  };

  const handleOpenLocalBackground = useCallback(async () => {
    if (isTauri()) {
      try {
        const media = await openLocalMediaFile();
        if (media) {
          setBackground({ url: media.url, kind: media.kind });
          applyUrl("");
          setStatus(`Đã đổi hình nền: ${media.name}`);
        }
        return;
      } catch (err) {
        setStatus(err instanceof Error ? err.message : "Không đọc được tệp hình nền đã chọn.");
        return;
      }
    }
    fileRef.current?.click();
  }, []);

  const handleExportGif = useCallback(async () => {
    const cv = document.querySelector<HTMLCanvasElement>(".water-canvas");
    if (!cv || gifBusy) return;
    setGifBusy(true);
    try {
      const { recordGif } = await import("@/lib/record-gif");
      const blob = await recordGif(cv, 5, 10, 360, (p) =>
        setStatus(`Đang quay GIF… ${Math.round(p * 100)}%`),
      );
      const saved = await saveGifToDisk(blob, "stillwater.gif");
      if (saved) {
        setStatus(
          isTauri()
            ? "Đã lưu GIF vào máy"
            : "Đã tạo GIF (tải về máy, không lưu trên mạng)",
        );
      } else {
        setStatus("Đã hủy lưu GIF");
      }
    } catch {
      setStatus("Không tạo được GIF (nền từ link có thể chặn).");
    } finally {
      setGifBusy(false);
    }
  }, [gifBusy]);

  const handleCheckUpdates = useCallback(async (silent = false) => {
    if (!isTauriDesktop()) return;
    if (!silent) {
      setStatus("Đang kiểm tra bản cập nhật…");
      setUpdateError("");
    }
    try {
      const info = await checkDesktopUpdate();
      setUpdateInfo(info);
      if (info.available) {
        setUpdateModalOpen(true);
        setStatus(`Có phiên bản mới v${info.version ?? ""} sẵn sàng cài đặt.`);
        if (silent) {
          void sendDesktopNotification(
            "Stillwater có bản cập nhật mới",
            `Phiên bản v${info.version ?? ""} đã sẵn sàng để tải về và xác thực chữ ký.`,
          );
        }
      } else if (!silent) {
        setUpdateModalOpen(true);
        setStatus("Stillwater đang ở phiên bản mới nhất.");
      }
    } catch {
      if (!silent) {
        setUpdateError(
          "Không kiểm tra được cập nhật lúc này (chưa có bản ký số phát hành hoặc thiết bị đang ngoại tuyến).",
        );
        setUpdateInfo((prev) => prev ?? { available: false, currentVersion: "1.0.0" });
        setUpdateModalOpen(true);
        setStatus("Không kiểm tra được cập nhật lúc này.");
      }
    }
  }, []);

  const handleInstallUpdate = useCallback(async () => {
    if (!updateInfo?.installAndRelaunch || updatingApp) return;
    setUpdatingApp(true);
    setUpdateError("");
    setUpdateProgress({ downloaded: 0, percent: 0 });
    setStatus("Đang tải và xác thực chữ ký bản cập nhật…");
    try {
      await updateInfo.installAndRelaunch((progress) => {
        setUpdateProgress(progress);
      });
    } catch {
      setUpdateError("Cập nhật thất bại hoặc chữ ký xác thực không hợp lệ.");
      setStatus("Cập nhật thất bại hoặc chữ ký không hợp lệ.");
      setUpdatingApp(false);
    }
  }, [updateInfo, updatingApp]);

  useEffect(() => {
    if (!desktopMode) return;
    const enabled = getAutoCheckUpdatesPref();
    setAutoCheckUpdates(enabled);
    if (!enabled) return;
    const timer = setTimeout(() => {
      void handleCheckUpdates(true);
    }, 3000);
    return () => clearTimeout(timer);
  }, [desktopMode, handleCheckUpdates]);

  useEffect(() => {
    if (!desktopMode) return;
    let unlistenMenu: (() => void) | undefined;
    let unlistenClose: (() => void) | undefined;

    void subscribeDesktopMenu(async (action) => {
      switch (action) {
        case "menu-open-bg":
          await handleOpenLocalBackground();
          break;
        case "menu-save-preset": {
          const ok = await exportSnapshotToFile(snapshotRef.current());
          setStatus(ok ? "Đã lưu tệp cấu hình" : "Đã hủy lưu cấu hình");
          break;
        }
        case "menu-load-preset": {
          try {
            const loadedSnap = await importSnapshotFromFile();
            if (loadedSnap) {
              applySnapshot(loadedSnap);
              setStatus(`Đã nạp cấu hình: ${loadedSnap.params.name}`);
            }
          } catch {
            setStatus("Tệp cấu hình không hợp lệ.");
          }
          break;
        }
        case "menu-export-gif":
          await handleExportGif();
          break;
        case "menu-toggle-ui":
          setHidden((v) => !v);
          break;
        case "menu-clear-ripples":
          clearRef.current?.();
          break;
        case "menu-toggle-rain":
          setRain((v) => !v);
          break;
        case "menu-toggle-sound":
          setSound((v) => !v);
          break;
        case "menu-diagnostics": {
          const report = collectGraphicsDiagnostics();
          setStatus(formatDiagnosticsSummary(report));
          break;
        }
        case "menu-check-updates":
          await handleCheckUpdates();
          break;
      }
    }).then((fn) => {
      unlistenMenu = fn;
    });

    void subscribeBeforeClose(() => {
      void saveSnapshotToAppData(snapshotRef.current());
    }).then((fn) => {
      unlistenClose = fn;
    });

    return () => {
      unlistenMenu?.();
      unlistenClose?.();
    };
  }, [desktopMode, applySnapshot, handleOpenLocalBackground, handleExportGif, handleCheckUpdates]);

  return (
    <main className={`water-app ${hidden ? "ui-hidden" : ""}`}>
      <WaterSurface rain={rain} clearRef={clearRef} params={params} background={background} lighting={lighting} season={season} physics={physics} quality={quality} foam={foam} glow={glow} flow={flow} streamMode={streamMode} vortex={vortexMode} vortexShared={vortexShare}
        onFps={(f, l) => { if (showFpsRef.current) setFps(`${f} FPS · ${l.toUpperCase()}`); }}
        onBackgroundError={() => { setBackground(null); applyUrl(""); setStatus("Không tải được hình nền (link có thể chặn truy cập)."); }} />
      <DecorLayer items={decor} fishCount={fishCount} vortices={vortexShare} />

      {showFps && fps && <span className="water-fps">{fps}</span>}
      <Button variant="waterIcon" size="icon" className="water-hide-toggle" onClick={() => setHidden((v) => !v)}
        aria-label={hidden ? "Hiện giao diện" : "Ẩn giao diện"} title={hidden ? "Hiện giao diện" : "Ẩn giao diện"}>
        {hidden ? <Eye size={17} strokeWidth={1.8} /> : <EyeOff size={17} strokeWidth={1.8} />}
      </Button>

      <Button variant="waterIcon" size="icon" className="water-sound-toggle" onClick={() => setSound((v) => !v)} aria-pressed={sound}
        aria-label={sound ? "Tắt âm thanh" : "Bật âm thanh"} title={sound ? "Tắt âm thanh" : "Bật âm thanh"}>
        {sound ? <Volume2 size={17} strokeWidth={1.8} /> : <VolumeX size={17} strokeWidth={1.8} />}
      </Button>

      <div className="water-scenes-panel">
        <Button variant="waterIcon" size="icon" onClick={() => setSceneOpen((v) => !v)} aria-label="Bối cảnh" title="Bối cảnh" aria-expanded={sceneOpen}>
          <Trees size={17} strokeWidth={1.8} />
        </Button>
        {sceneOpen && <div className="water-bg-menu water-scenes-menu">
          <span className="water-tools-label">BỐI CẢNH</span>
          {WATER_SCENES.map((scene) => <Button key={scene.id} variant="water" onClick={() => {
            setParams(scene.params); setPhysics(scene.physics); setLighting(scene.lighting); setSeason(scene.season);
            setFoam(scene.foam); setSound(scene.sound); setRain(scene.rain); setFishCount(scene.fish);
            setDecor(scene.decor.map((item) => ({ ...item }))); setDecorTool(null); clearRef.current?.();
            setSceneOpen(false); setStatus(`Đã áp dụng: ${scene.name}`);
          }}>
            {scene.id === "koi" ? <Trees size={17} /> : scene.id === "reef" ? <Shell size={17} /> : <Moon size={17} />}
            <span>{scene.name}</span>
            {params === scene.params && <Check size={15} />}
          </Button>)}
        </div>}
      </div>

      <AccountPanel params={params} bgUrl={background?.url ?? null} onStatus={setStatus}
        onLoad={(p, bg) => { if (p) setParams(p); if (bg) detectKind(bg).then((kind) => { setBackground({ url: bg, kind }); applyUrl(bg); }); }} />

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
              setStatus("Đang tải hình nền…");
              detectKind(url).then((kind) => { setBackground({ url, kind }); applyUrl(url); setStatus(kind === "video" ? "Đã đổi nền video động" : "Đã đổi hình nền"); });
            }}>
              <input value={bgUrl} onChange={(e) => setBgUrl(e.target.value)} placeholder="Dán link ảnh / video…" aria-label="Link hình nền" />
              <Button type="submit" variant="waterIcon" size="icon" aria-label="Áp dụng link" title="Áp dụng link"><Link2 size={17} strokeWidth={1.8} /></Button>
            </form>
            <div className="water-bg-row">
              <Button variant="water" onClick={() => void handleOpenLocalBackground()}><Upload size={16} /><span>Từ thiết bị</span></Button>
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
            <p>{streamMode ? "Một dòng suối êm đềm." : "Touch the water."}</p>
            <span className="water-subline">{streamMode ? "Nước chảy từ trên xuống" : "Tap · drag · linger"}</span>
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
          <Button variant="water" onClick={() => setLighting((v) => LIGHT_ORDER[(LIGHT_ORDER.indexOf(v) + 1) % 4] ?? "default")} aria-label="Đổi ánh sáng">
            <Sun size={17} strokeWidth={1.8} /><span>{LIGHT_LABEL[lighting]}</span>
          </Button>
          <Button variant="water" onClick={() => setSeason((v) => SEASON_ORDER[(SEASON_ORDER.indexOf(v) + 1) % 5] ?? "none")} aria-label="Đổi mùa">
            <Leaf size={17} strokeWidth={1.8} /><span>{SEASON_LABEL[season]}</span>
          </Button>
          <Button variant="water" onClick={() => setDecorOpen((v) => !v)} aria-expanded={decorOpen} aria-label="Trang trí">
            <Fish size={17} strokeWidth={1.8} /><span>Trang trí</span>
          </Button>
          {decorOpen && (
            <div className="water-physics">
              <span className="water-tools-label">TRANG TRÍ · CHỌN RỒI CHẠM VÀO NƯỚC ĐỂ ĐẶT</span>
              <div className="water-bg-row">
                {DECOR_TOOLS.map(([k, label]) => (
                  <Button key={k} variant="water" aria-pressed={decorTool === k} onClick={() => setDecorTool((v) => (v === k ? null : k))}
                    style={decorTool === k ? { outline: "2px solid currentColor" } : undefined}><span>{label}</span></Button>
                ))}
              </div>
              <label className="water-physics-row">
                <span>Cá</span>
                <input type="range" min={0} max={capability.maxFish} step={1} value={Math.min(fishCount, capability.maxFish)} onChange={(e) => setFishCount(limitFishCount(Number(e.target.value), capability.maxFish))} />
                <output>{Math.min(fishCount, capability.maxFish)}</output>
              </label>
              <div className="water-bg-row">
                <Button variant="water" onClick={() => setDecor((d) => d.slice(0, -1))}><span>Hoàn tác</span></Button>
                <Button variant="water" onClick={() => setDecor([])}><RotateCcw size={16} /><span>Dọn sạch đáy</span></Button>
              </div>
            </div>
          )}
          <Button variant="water" onClick={() => setPhysOpen((v) => !v)} aria-expanded={physOpen} aria-label="Advanced Physics">
            <SlidersHorizontal size={17} strokeWidth={1.8} /><span>Physics</span>
          </Button>
          {physOpen && (
            <div className="water-physics">
              <span className="water-tools-label">ADVANCED PHYSICS</span>
              {([["strength", "Wave Strength", 0.2, 2.5], ["speed", "Wave Speed", 0.4, 2], ["refraction", "Refraction", 0.3, 2.5], ["wind", "Wind", 0, 2]] as const).map(([k, label, min, max]) => (
                <label key={k} className="water-physics-row">
                  <span>{label}</span>
                  <input type="range" min={min} max={max} step={0.01} value={physics[k]} onChange={(e) => setPhysics((p) => ({ ...p, [k]: Number(e.target.value) }))} />
                  <output>{physics[k].toFixed(2)}×</output>
                </label>
              ))}
              <label className="water-physics-row">
                <span>Foam</span>
                <input type="range" min={0} max={2} step={0.01} value={foam} onChange={(e) => setFoam(Number(e.target.value))} />
                <output>{foam.toFixed(2)}×</output>
              </label>
              <span className="water-tools-label">QUALITY</span>
              <div className="water-bg-row">
                {(["auto", "low", "medium", "high", "ultra"] as const).map((q) => (
                  <Button key={q} variant="water" className="water-q" aria-pressed={quality === q} onClick={() => setQuality(q)}>{q === "auto" ? "Auto" : q.charAt(0).toUpperCase() + q.slice(1)}</Button>
                ))}
              </div>
              <label className="water-physics-row"><span>FPS counter</span><input type="checkbox" checked={showFps} onChange={(e) => { setShowFps(e.target.checked); if (!e.target.checked) setFps(""); }} /></label>
              <div className="water-bg-row">
                <Button variant="water" onClick={() => setPhysics(DEFAULT_PHYSICS)}><RotateCcw size={16} /><span>Reset Physics</span></Button>
                <Button variant="water" onClick={async () => {
                  const ok = await copyTextToClipboard(JSON.stringify(params, null, 2));
                  setStatus(ok ? "Đã sao chép thông số mặt nước" : "Không sao chép được.");
                }}><Copy size={16} /><span>Sao chép</span></Button>
              </div>
              {nativeTauri && (
                <>
                  <span className="water-tools-label">
                    {desktopMode ? "DESKTOP CONTROLS" : "DEVICE CONTROLS"}
                  </span>
                  <div className="water-bg-row">
                    <Button variant="water" onClick={async () => {
                      const ok = await exportSnapshotToFile(buildSnapshot());
                      if (ok) setStatus("Đã lưu cấu hình ra tệp");
                    }}><Save size={16} /><span>Lưu tệp</span></Button>
                    <Button variant="water" onClick={async () => {
                      try {
                        const snap = await importSnapshotFromFile();
                        if (snap) { applySnapshot(snap); setStatus(`Đã nạp: ${snap.params.name}`); }
                      } catch { setStatus("Tệp cấu hình không hợp lệ."); }
                    }}><Download size={16} /><span>Mở tệp</span></Button>
                    {desktopMode && (
                      <Button variant="water" onClick={() => void toggleDesktopFullscreen()}><Maximize2 size={16} /><span>Toàn màn hình</span></Button>
                    )}
                    <Button variant="water" onClick={() => setStatus(formatDiagnosticsSummary(collectGraphicsDiagnostics()))}><Sparkles size={16} /><span>Đồ họa</span></Button>
                    {desktopMode && (
                      <Button variant="water" onClick={() => void handleCheckUpdates()}><RefreshCw size={16} /><span>Cập nhật</span></Button>
                    )}
                  </div>
                  {desktopMode && updateInfo?.available && updateInfo.installAndRelaunch && (
                    <Button variant="water" disabled={updatingApp} onClick={() => setUpdateModalOpen(true)}>
                      <RefreshCw size={16} className={updatingApp ? "animate-spin" : ""} />
                      <span>{updatingApp ? "Đang cài đặt…" : `Cài đặt v${updateInfo.version ?? "mới"}`}</span>
                    </Button>
                  )}
                </>
              )}
            </div>
          )}
          <Button variant="water" disabled={gifBusy} aria-label="Tạo GIF 5 giây" onClick={() => void handleExportGif()}>
            <Film size={17} strokeWidth={1.8} /><span>{gifBusy ? "Đang quay…" : "GIF 5s"}</span>
          </Button>
          <Button variant="water" onClick={() => setRain((value) => !value)} aria-pressed={rain} aria-label={rain ? "Turn rain off" : "Turn rain on"}>
            <CloudRain size={17} strokeWidth={1.8} />
            <span>Rain</span>
            <span className={`rain-indicator ${rain ? "is-on" : ""}`} />
          </Button>
          <Button variant="water" onClick={() => { setVortexMode((v) => !v); setStatus(vortexMode ? "Đã tắt chế độ xoáy" : "Xoáy nước: chạm để thả xoáy, hoặc giữ tay tại chỗ để tạo xoáy"); }} aria-pressed={vortexMode} aria-label="Chế độ xoáy nước">
            <Tornado size={17} strokeWidth={1.8} />
            <span>Xoáy</span>
          </Button>
          <Button variant="water" onClick={() => { setGlow((v) => !v); setStatus(glow ? "Đã tắt phát quang" : "Phát quang: khuấy nước để thấy ánh sáng xanh neon"); }} aria-pressed={glow} aria-label="Biển phát quang">
            <Sparkles size={17} strokeWidth={1.8} />
            <span>Phát quang</span>
          </Button>
          <Button variant="water" onClick={() => { setFlow((v) => !v); setStatus(flow ? "Đã tắt dòng chảy" : "Dòng chảy: vuốt dài để tạo dòng nước cuộn"); }} aria-pressed={flow} aria-label="Dòng chảy">
            <Wind size={17} strokeWidth={1.8} />
            <span>Dòng chảy</span>
          </Button>
          <Button variant="water" className="water-stream-toggle" onClick={() => { setStreamMode((v) => !v); setStatus(streamMode ? "Đã trở về mặt nước tĩnh" : "Đã bật chế độ Suối: dòng nước chảy từ trên xuống"); }} aria-pressed={streamMode} aria-label="Chế độ Suối" title="Chế độ Suối">
            <Waves size={17} strokeWidth={1.8} />
            <span>Suối</span>
          </Button>
        </div>
      </div>
      {desktopMode && (
        <DesktopUpdateModal
          open={updateModalOpen}
          updateInfo={updateInfo}
          progress={updateProgress}
          installing={updatingApp}
          errorMessage={updateError}
          autoCheck={autoCheckUpdates}
          onToggleAutoCheck={(enabled) => {
            setAutoCheckUpdates(enabled);
            setAutoCheckUpdatesPref(enabled);
          }}
          onInstall={() => void handleInstallUpdate()}
          onClose={() => setUpdateModalOpen(false)}
        />
      )}
    </main>
  );
}