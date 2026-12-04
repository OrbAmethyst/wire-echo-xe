"use client";

/* Standalone example of my own bordered review thumbnail.
   Every dimension is a fixed CSS pixel value — no Figma frame, no scaling. */

import { useEffect, useRef, useState } from "react";
import BorderedThumb, { THUMB_SIZE } from "@/components/BorderedThumb";

const PHOTO = "https://wire-echo-reviews-media-xe.s3.ap-southeast-2.amazonaws.com/IMAGE-2026-12-03T14-41-38-54pmem.png";

function DemoCard({ width, label }: { width: number; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [m, setM] = useState<{ w: number; h: number; border: string; radius: string } | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const btn = ref.current?.querySelector("button");
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const cs = getComputedStyle(btn);
    setM({ w: Math.round(r.width), h: Math.round(r.height), border: cs.borderTopWidth, radius: cs.borderTopLeftRadius });
  }, []);

  return (
    <div style={{ width, maxWidth: "100%" }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: "#666666", letterSpacing: ".6px", marginBottom: 8 }}>{label}</div>
      <div ref={ref} className="bg-white" style={{
        position: "relative", borderRadius: 12, padding: "12px 14px 14px", minHeight: 88,
        boxShadow: "rgba(227,227,227,.5) 0px -4px 0px 0px inset, rgb(226,226,226) 0px 2px 6px -2px, rgb(226,226,226) 0px 0px 0px 1px",
      }}>
        <BorderedThumb src={PHOTO} alt="review photo" style={{ right: 12, top: 10 }} onOpen={() => setOpen(true)} />
        <div className="flex items-center gap-2.5" style={{ paddingRight: THUMB_SIZE + 20 }}>
          <div className="w-9 h-9 shrink-0 rounded-full overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/avatar-2.jpg" alt="Marycruz H" className="w-full h-full object-cover" />
          </div>
          <div className="min-w-0">
            <div style={{ fontSize: 13.5, fontWeight: 600, lineHeight: "18px", color: "#444444" }}>Marycruz H</div>
            <div style={{ fontSize: 10.8, fontWeight: 300, lineHeight: "18px", color: "#666666", whiteSpace: "nowrap" }}>Couple • Verified booking</div>
          </div>
        </div>
        <div className="flex items-center gap-2" style={{ marginTop: 6 }}>
          <span style={{ fontSize: 12, lineHeight: 1, color: "#E5006E" }}>★★★★★</span>
          <span style={{ color: "#E5006E", fontSize: 12.6, fontWeight: 500 }}>5/5</span>
          <span style={{ color: "#9CA3AF", fontSize: 11 }}>•</span>
          <span style={{ color: "#444444", fontSize: 12.6, fontWeight: 500 }}>Nov 2026</span>
        </div>
      </div>
      <div style={{ fontSize: 10, color: "#9CA3AF", marginTop: 8, fontVariantNumeric: "tabular-nums" }}>
        {m ? `${m.w}×${m.h}px · border ${m.border} · radius ${m.radius}` : "measuring…"}
      </div>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-8" style={{ background: "rgba(0,0,0,.85)" }} onClick={() => setOpen(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={PHOTO} alt="Review photo" className="max-w-full max-h-full rounded-lg" />
          <button type="button" className="absolute top-6 right-6 text-white" aria-label="Close" style={{ fontSize: 24 }}>×</button>
        </div>
      )}
    </div>
  );
}

export default function ThumbExample() {
  return (
    <div className="min-h-screen px-8 py-12" style={{ background: "#F8F8F8" }}>
      <div className="text-center mb-10">
        <div style={{ fontSize: 18.9, fontWeight: 600, color: "#222222" }}>My bordered thumbnail — resolution check</div>
        <div style={{ fontSize: 12.6, color: "#666666", marginTop: 4 }}>
          Universal {THUMB_SIZE}px square · fixed 4px white border · 12px outer / 8px inner radius · no scaling, always square
        </div>
      </div>
      <div className="flex flex-col items-center gap-10">
        <DemoCard width={390} label="390px — phone" />
        <DemoCard width={768} label="768px — tablet" />
        <DemoCard width={1112} label="1112px — desktop container" />
      </div>
      <div className="text-center mt-10" style={{ fontSize: 11, color: "#9CA3AF" }}>
        Tap the thumbnail on any card to open the photo
      </div>
    </div>
  );
}
