import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";

interface Slide {
  id: string;
  label: string;
  img: string;
  caption: string;
}

const SLIDES: Slide[] = [
  {
    id: "overview",
    label: "Overview",
    img: "/brand/hero-banner.png",
    caption:
      "Hero overview: voice-first desktop agent synced cleanly to REM Mobile PWA.",
  },
  {
    id: "desktop",
    label: "Desktop & Pairing",
    img: "/brand/desktop-showcase.png",
    caption:
      "Floating desktop command bar alongside built-in QR and custom 6-digit PIN pairing deck.",
  },
  {
    id: "mobile",
    label: "Mobile PWA",
    img: "/brand/mobile-showcase.png",
    caption:
      "Installable mobile interface: remote power wake, voice dictation, media keys, and live screen peek.",
  },
  {
    id: "themes",
    label: "Adaptive Themes",
    img: "/brand/themes-showcase.png",
    caption:
      "Bundled adaptive character theme palettes alongside pure monochrome B&W studio mode.",
  },
  {
    id: "architecture",
    label: "Architecture",
    img: "/brand/architecture.png",
    caption:
      "Cloudflare Workers + KV reverse relay decoupling the fixed phone origin from tunnel restarts.",
  },
];

export function ShowcaseApp() {
  const [index, setIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!expanded) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setExpanded(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [expanded]);

  const active = SLIDES[index];

  return (
    <div className="app-pane">
      <div className="showcase-toolbar">
        <div
          className="showcase-tabs"
          role="tablist"
          aria-label="REM project views"
        >
          {SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={idx === index}
              className={`tab-pill ${idx === index ? "active" : ""}`}
              onClick={() => setIndex(idx)}
            >
              {slide.label}
            </button>
          ))}
        </div>

        <div className="deck-nav">
          <button
            type="button"
            className="secondary-btn small"
            onClick={() =>
              setIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)
            }
            aria-label="Previous slide"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            type="button"
            className="secondary-btn small"
            onClick={() => setIndex((prev) => (prev + 1) % SLIDES.length)}
            aria-label="Next slide"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <figure className="showcase-figure">
        <img
          src={active.img}
          alt={active.caption}
          onClick={() => setExpanded(true)}
        />
        <figcaption>
          <span>{active.caption}</span>
          <button
            type="button"
            className="secondary-btn small"
            onClick={() => setExpanded(true)}
          >
            <Maximize2 size={13} aria-hidden="true" />
            <span>Expand</span>
          </button>
        </figcaption>
      </figure>

      {expanded &&
        createPortal(
          <div
            className="os-lightbox"
            role="dialog"
            aria-modal="true"
            onClick={() => setExpanded(false)}
          >
            <button
              type="button"
              className="lightbox-close"
              onClick={() => setExpanded(false)}
              aria-label="Close expanded view"
            >
              <X size={18} />
            </button>
            <img
              src={active.img}
              alt={active.caption}
              onClick={(e) => e.stopPropagation()}
            />
            <p>{active.caption}</p>
          </div>,
          document.body,
        )}
    </div>
  );
}
