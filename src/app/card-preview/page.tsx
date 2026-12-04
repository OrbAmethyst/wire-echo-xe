"use client";

/* Design experiment — header-right single straight photo + the reference
   "photos in a row above the review text" arrangement.
   Thumbnail frame from Figma node 2205:91: 138px square, 32px radius,
   16px white border, zero rotation and a soft drop shadow. */

import { useCallback, useLayoutEffect, useRef, useState } from "react";

const AUDIO_URL = "https://wire-echo-reviews-media-xe.s3.ap-southeast-2.amazonaws.com/AUDIO-2026-12-03T14-37-31-j384zz.webm";
const PHOTOS = [
  "https://wire-echo-reviews-media-xe.s3.ap-southeast-2.amazonaws.com/IMAGE-2026-12-03T14-37-35-xsvwdg.jpg",
  "https://wire-echo-reviews-media-xe.s3.ap-southeast-2.amazonaws.com/IMAGE-2026-12-03T14-37-35-j6ki83.jpg",
];
const EXTRA = "/images/hero-3.jpg";
const PINK = "#E5006E";
const SHORT_TEXT = "Super great, the kids got to meet Santa in his casual clothes and he was super friendly!";

type StudyKey = "h48" | "h60" | "h60Bare" | "h60Stack" | "h72" | "ref1" | "ref3" | "refTop";

const STUDIES: { key: StudyKey; no: string; label: string; note: string }[] = [
  { key: "h48", no: "05", label: "HEADER RIGHT · 48", note: "Single photo, compact" },
  { key: "h60", no: "06", label: "HEADER RIGHT · 60", note: "Current — bordered frame" },
  { key: "h60Bare", no: "06b", label: "HEADER RIGHT · 60 BARE", note: "Same size, no white border" },
  { key: "h60Stack", no: "06c", label: "HEADER RIGHT · 60 STACK", note: "Two photos, one tilted — old style" },
  { key: "h72", no: "07", label: "HEADER RIGHT · 72", note: "Single photo, most visible" },
  { key: "ref1", no: "08", label: "REF ROW · 1 PHOTO", note: "Reference arrangement, production-safe" },
  { key: "ref3", no: "09", label: "REF ROW · 3 PHOTOS", note: "Borderless, like the attached reference" },
  { key: "refTop", no: "10", label: "REF TOP · 1 PHOTO", note: "Photos at the very top of the card" },
];

function fmt(sec: number) {
  if (!isFinite(sec)) return "0:00";
  return `${Math.floor(sec / 60)}:${(Math.floor(sec % 60)).toString().padStart(2, "0")}`;
}

/* Thumbnail from Figma node 2205:91 — 138px, 32px radius, 16px white
   border, no rotation, single soft drop shadow. `bare` removes the frame
   entirely for the borderless reference-row look. */
function Thumb({ size, src, onOpen, bare = false }: { size: number; src: string; onOpen: (s: string) => void; bare?: boolean }) {
  const scale = size / 138;
  return (
    <div style={{ width: size, height: size, position: "relative", flexShrink: 0 }}>
      <div style={{ position: "absolute", left: 0, top: 0, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        <button type="button" onClick={() => onOpen(src)} aria-label="Open review photo"
          className="block cursor-pointer transition-transform active:scale-95"
          style={{
            width: 138, height: 138, boxSizing: "border-box", padding: 0,
            border: bare ? "none" : "16px solid #fff", borderRadius: 32, overflow: "hidden", background: "#fff",
            boxShadow: bare ? "none" : "0 6px 14px 6px rgba(0,0,0,.1)",
          }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" className="block w-full h-full object-cover" style={{ borderRadius: bare ? 32 : 16 }} />
        </button>
      </div>
    </div>
  );
}

/* The earlier stacked treatment: two 138px squares with 12px white borders,
   one rotated 15°. Used only for the header-right "stack" comparison. */
function StackedThumb({ width, onOpen }: { width: number; onOpen: (s: string) => void }) {
  const scale = width / 273;
  const square = (src: string, rotate: boolean) => (
    <button type="button" onClick={() => onOpen(src)} aria-label="Open review photo"
      className="block cursor-pointer transition-transform active:scale-95"
      style={{
        width: 138, height: 138, boxSizing: "border-box", padding: 0,
        border: "12px solid #fff", borderRadius: 32, overflow: "hidden", background: "#fff",
        transform: rotate ? "rotate(15deg)" : "none",
        boxShadow: "0 6px 14px 6px rgba(0,0,0,.2)",
      }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" className="block w-full h-full object-cover" style={{ borderRadius: 20 }} />
      <span className="block absolute inset-0 pointer-events-none" style={{
        borderRadius: 20,
        boxShadow: "inset 0 10px 8px 4px rgba(0,0,0,.15), inset 0 -10px 8px 4px rgba(0,0,0,.15), inset 14px 0 8px 4px rgba(0,0,0,.15), inset -14px 0 8px 4px rgba(0,0,0,.15)",
      }} />
    </button>
  );
  return (
    <div style={{ width, height: 234 * scale, position: "relative", flexShrink: 0 }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 273, height: 234, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        <div style={{ position: "absolute", left: 54, top: 43 }}>{square(PHOTOS[0], false)}</div>
        <div style={{ position: "absolute", left: 70.42, top: 27.43, width: 169.015, height: 169.015, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {square(PHOTOS[1], true)}
        </div>
      </div>
    </div>
  );
}

export default function CardPreview() {
  return (
    <div className="min-h-screen px-8 py-12" style={{ background: "#F8F8F8" }}>
      <div className="text-center mb-10">
        <div style={{ fontSize: 18.9, fontWeight: 600, color: "#222222" }}>Header-right single photo + reference row</div>
        <div style={{ fontSize: 12.6, color: "#666666", marginTop: 4 }}>
          Figma thumbnail 2205:91, border and borderless options · measured card height under each one
        </div>
      </div>
      <div className="flex flex-wrap items-start justify-center gap-x-7 gap-y-10">
        {STUDIES.map((s) => <PlacementCard key={s.key} study={s} />)}
      </div>
      <div className="text-center mt-10" style={{ fontSize: 11, color: "#9CA3AF" }}>
        Tap a photo to enlarge · drag the seek bar · audio + photos are real files in S3
      </div>
    </div>
  );
}

function PlacementCard({ study }: { study: (typeof STUDIES)[number] }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [lightbox, setLightbox] = useState<string | null>(null);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const update = () => setHeight(Math.round(el.getBoundingClientRect().height));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const toggle = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) { void a.play(); setPlaying(true); }
    else { a.pause(); setPlaying(false); }
  }, []);
  const seek = useCallback((v: number) => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = v;
    setTime(v);
  }, []);
  const progress = duration > 0 ? (time / duration) * 100 : 0;

  const header = (padRight = 12) => (
    <div className="flex items-center gap-2.5 px-3" style={{ paddingRight: padRight }}>
      <div className="w-9 h-9 shrink-0 rounded-full overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/avatar-2.jpg" alt="Marycruz H" className="w-full h-full object-cover" />
      </div>
      <div className="min-w-0">
        <div style={{ fontSize: 13.5, fontWeight: 600, lineHeight: "18px", color: "#444444" }}>Marycruz H</div>
        <div style={{ fontSize: 10.8, fontWeight: 300, lineHeight: "18px", color: "#666666", whiteSpace: "nowrap" }}>Couple • Verified booking</div>
      </div>
    </div>
  );

  const rating = (
    <div className="flex items-center gap-2 px-3 mt-1.5">
      <span className="inline-flex items-center" style={{ fontSize: 12, lineHeight: 1 }}>
        {[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ color: PINK }}>★</span>)}
      </span>
      <span style={{ color: PINK, fontSize: 12.6, fontWeight: 500 }}>5/5</span>
      <span style={{ color: "#9CA3AF", fontSize: 11 }}>•</span>
      <span style={{ color: "#444444", fontSize: 12.6, fontWeight: 500 }}>Nov 2026</span>
    </div>
  );

  const player = (
    <div className="flex items-center gap-2.5 min-w-0">
      <button onClick={toggle} aria-label="Play review audio"
        className="shrink-0 flex items-center justify-center rounded-full transition-transform active:scale-95"
        style={{ width: 26, height: 26, background: PINK }}>
        {playing
          ? <svg width="10" height="10" viewBox="0 0 12 12" fill="#fff"><rect x="2" y="1.5" width="3" height="9" rx="1" /><rect x="7" y="1.5" width="3" height="9" rx="1" /></svg>
          : <svg width="10" height="10" viewBox="0 0 12 12" fill="#fff"><path d="M3 1.8v8.4L10.5 6z" /></svg>}
      </button>
      <input type="range" min={0} max={duration || 1} step={0.05} value={time} onChange={(e) => seek(Number(e.target.value))}
        aria-label="Seek review audio" className="wa-seek flex-1 min-w-0"
        style={{
          appearance: "none" as const, height: 3, borderRadius: 3, outline: "none", cursor: "pointer",
          background: `linear-gradient(to right, ${PINK} ${progress}%, #E5E7EB ${progress}%)`,
        }} />
      <span style={{ fontSize: 10.8, color: "#666666", fontVariantNumeric: "tabular-nums" }} className="shrink-0">{fmt(time)} / {fmt(duration)}</span>
    </div>
  );

  const text = (
    <p style={{ fontSize: "12.6px", fontWeight: 300, lineHeight: "20px", color: "#444444", margin: 0 }}>{SHORT_TEXT}</p>
  );

  const photoRow = (photos: string[], size: number, bare = false) => (
    <div className="flex items-center gap-2 px-3 mt-2">
      {photos.map((src, i) => <Thumb key={src + i} size={size} src={src} onOpen={setLightbox} bare={bare} />)}
    </div>
  );

  let content: React.ReactNode;
  switch (study.key) {
    case "h48":
    case "h60":
    case "h60Bare":
    case "h72": {
      const size = study.key === "h48" ? 48 : study.key === "h72" ? 72 : 60;
      content = <>
        <div style={{ position: "relative" }}>
          <div style={{ position: "absolute", right: 10, top: 8, zIndex: 2 }}>
            <Thumb size={size} src={PHOTOS[0]} onOpen={setLightbox} bare={study.key === "h60Bare"} />
          </div>
          {header(size + 22)}
        </div>
        {rating}
        <div className="px-3 mt-2" style={{ paddingRight: size + 22 }}>{text}</div>
        <div className="px-3 mt-3">{player}</div>
      </>;
      break;
    }
    case "h60Stack":
      content = <>
        <div style={{ position: "relative" }}>
          <div style={{ position: "absolute", right: 8, top: 4, zIndex: 2 }}>
            <StackedThumb width={96} onOpen={setLightbox} />
          </div>
          {header(118)}
        </div>
        {rating}
        <div className="px-3 mt-2" style={{ paddingRight: 118 }}>{text}</div>
        <div className="px-3 mt-3">{player}</div>
      </>;
      break;
    case "ref1":
      content = <>
        {header()}{rating}
        {photoRow([PHOTOS[0]], 64, true)}
        <div className="px-3 mt-2">{text}</div>
        <div className="px-3 mt-3">{player}</div>
      </>;
      break;
    case "ref3":
      content = <>
        {header()}{rating}
        {photoRow([PHOTOS[0], PHOTOS[1], EXTRA], 64, true)}
        <div className="px-3 mt-2">{text}</div>
        <div className="px-3 mt-3">{player}</div>
      </>;
      break;
    case "refTop":
      content = <>
        {photoRow([PHOTOS[0]], 64)}
        <div className="mt-2">{header()}{rating}</div>
        <div className="px-3 mt-2">{text}</div>
        <div className="px-3 mt-3">{player}</div>
      </>;
      break;
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="text-center" style={{ lineHeight: 1.35 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: "#666666", letterSpacing: ".6px" }}>{study.no} — {study.label}</div>
        <div style={{ fontSize: 10, color: "#9CA3AF", marginTop: 2 }}>{study.note}</div>
      </div>
      <div ref={cardRef} className="bg-white" style={{
        width: 341, borderRadius: 12, padding: "12px 0px 14px",
        boxShadow: "rgba(227,227,227,.5) 0px -4px 0px 0px inset, rgb(226,226,226) 0px 2px 6px -2px, rgb(226,226,226) 0px 0px 0px 1px",
      }}>
        {content}
        <audio ref={audioRef} src={AUDIO_URL} preload="metadata"
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
          className="hidden" />
      </div>
      <div style={{ fontSize: 10, color: "#9CA3AF", fontVariantNumeric: "tabular-nums" }}>height {height}px</div>

      {lightbox && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-8" style={{ background: "rgba(0,0,0,.85)" }} onClick={() => setLightbox(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt="Review photo" className="max-w-full max-h-full rounded-lg" />
          <button className="absolute top-6 right-6 text-white" aria-label="Close" style={{ fontSize: 24 }}>×</button>
        </div>
      )}
    </div>
  );
}
