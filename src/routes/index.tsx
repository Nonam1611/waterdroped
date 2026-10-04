import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { CloudRain, RotateCcw, Waves } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WaterSurface } from "@/components/WaterSurface";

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

  return (
    <main className="water-app">
      <WaterSurface rain={rain} clearRef={clearRef} />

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
          <span className="water-tools-label">ATMOSPHERE</span>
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