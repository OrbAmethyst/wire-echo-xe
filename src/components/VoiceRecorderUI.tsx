"use client";

/* WhatsApp-style voice recording UI.
   While recording: a white pill with a pulsing green dot, live waveform bars
   and a timer — no transcript text.
   After stopping: the recording stays as a playable draft with play, timer,
   discard and send controls. */

import { useRef, useState } from "react";

export function fmtVoice(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
}

/* 3px bar + 3px gap is the original rhythm. Many more bars, clipped by the
   container, keep that exact ratio at any frame width. */
const BARS = Array.from({ length: 120 }, (_, i) => i);

export function RecordingBar({ secs }: { secs: number }) {
  return (
    <div className="flex-1 flex items-center gap-2.5 px-3 rounded-full min-w-0" style={{ background: "#fff", height: 42 }}>
      <span className="shrink-0 rounded-full" style={{
        width: 10, height: 10, background: "#00A884", animation: "waRecPulse 1.3s ease-out infinite",
      }} />
      <div className="flex items-center gap-[3px] h-6 flex-1 min-w-0 overflow-hidden">
        {BARS.map((i) => (
          <span key={i} className="block rounded-full shrink-0" style={{
            width: 3, height: "100%",
            background: ["#00A884", "#06CF9C", "#9DE8D2"][i % 3],
            transformOrigin: "center",
            animation: `waWave ${0.65 + (i % 5) * 0.11}s ease-in-out ${(i % 7) * 0.07}s infinite alternate`,
          }} />
        ))}
      </div>
      <span className="shrink-0" style={{ fontSize: 12.5, color: "#667781", fontVariantNumeric: "tabular-nums" }}>{fmtVoice(secs)}</span>
    </div>
  );
}

export function DraftVoiceBar({ audioUrl, secs, onDiscard }: {
  audioUrl: string;
  secs: number;
  onDiscard: () => void;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);

  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (a.paused) { void a.play(); setPlaying(true); }
    else { a.pause(); setPlaying(false); }
  };

  return (
    <div className="flex-1 flex items-center gap-2 px-3 rounded-full min-w-0" style={{ background: "#fff", height: 42 }}>
      <button type="button" onClick={toggle} aria-label={playing ? "Pause draft voice note" : "Play draft voice note"}
        className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center"
        style={{ background: "#00A884" }}>
        {playing
          ? <svg width="9" height="9" viewBox="0 0 12 12" fill="#fff"><rect x="2" y="1.5" width="3" height="9" rx="1" /><rect x="7" y="1.5" width="3" height="9" rx="1" /></svg>
          : <svg width="9" height="9" viewBox="0 0 12 12" fill="#fff"><path d="M3 1.8v8.4L10.5 6z" /></svg>}
      </button>
      <div className="flex items-center gap-[3px] h-5 flex-1 min-w-0 overflow-hidden">
        {BARS.map((i) => (
          <span key={i} className="block rounded-full shrink-0" style={{
            width: 3, height: `${28 + (i * 37) % 68}%`,
            background: i / BARS.length <= (secs > 0 ? time / secs : 0) ? "#00A884" : "#B8C4CA",
          }} />
        ))}
      </div>
      <span className="shrink-0" style={{ fontSize: 12, color: "#667781", fontVariantNumeric: "tabular-nums" }}>{fmtVoice(time)} / {fmtVoice(secs)}</span>
      <button type="button" onClick={onDiscard} aria-label="Discard voice note"
        className="shrink-0 w-6 h-6 flex items-center justify-center">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#667781" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 10v6M14 10v6" />
        </svg>
      </button>
      <audio ref={ref} src={audioUrl} preload="metadata" className="hidden"
        onLoadedMetadata={() => setTime(0)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
    </div>
  );
}
