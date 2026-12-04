"use client";

import type { CSSProperties } from "react";

/* My own review thumbnail — no Figma scaling.
   64px is a universal thumbnail size; every dimension is a fixed CSS pixel
   value so the frame never distorts at different viewport widths.
   4px border + 12px outer radius / 8px inner radius keeps it a rounded
   square rather than a circle. */
export const THUMB_SIZE = 64;

export default function BorderedThumb({
  src,
  alt,
  style,
  onOpen,
}: {
  src: string;
  alt: string;
  style?: CSSProperties;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open ${alt}`}
      className="block cursor-pointer transition-transform active:scale-95"
      style={{
        position: "absolute",
        zIndex: 10,
        width: THUMB_SIZE,
        height: THUMB_SIZE,
        aspectRatio: "1 / 1",
        flexShrink: 0,
        boxSizing: "border-box",
        padding: 0,
        border: "4px solid #FFFFFF",
        borderRadius: 12,
        background: "#FFFFFF",
        overflow: "hidden",
        boxShadow: "0 3px 10px rgba(0, 0, 0, 0.12)",
        ...style,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="block w-full h-full object-cover" style={{ borderRadius: 8 }} />
    </button>
  );
}
