"use client";

/* Visual demo of the new WhatsApp-style recording flow:
   recording pill (pulsing dot + live waveform + timer) → playable draft
   with discard / send. No mic permission needed. */

import { useEffect, useRef, useState } from "react";
import { DraftVoiceBar, RecordingBar } from "@/components/VoiceRecorderUI";

const SAMPLE_AUDIO = "https://wire-echo-reviews-media-xe.s3.ap-southeast-2.amazonaws.com/AUDIO-2026-12-03T14-37-31-j384zz.webm";

type Mode = "recording" | "draft" | "sent";

export default function VoiceUIDemo() {
  const [mode, setMode] = useState<Mode>("recording");
  const [secs, setSecs] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (mode !== "recording") return;
    timer.current = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [mode]);

  const restart = () => { setSecs(0); setMode("recording"); };

  return (
    <div className="min-h-screen px-6 py-10" style={{ background: "#F8F8F8" }}>
      <div className="text-center mb-8">
        <div style={{ fontSize: 18.9, fontWeight: 600, color: "#222222" }}>WhatsApp-style voice recording UI</div>
        <div style={{ fontSize: 12.6, color: "#666666", marginTop: 4 }}>
          No live transcript while recording — pulsing dot, waveform and timer instead
        </div>
      </div>

      <div className="mx-auto" style={{ width: 390, maxWidth: "100%" }}>
        <div className="rounded-t-2xl overflow-hidden" style={{ boxShadow: "0 8px 28px rgba(0,0,0,.12)" }}>
          {/* header */}
          <div className="flex items-center gap-3 px-3 py-2.5" style={{ background: "#075E54" }}>
            <div className="w-9 h-9 rounded-full flex items-center justify-center text-white" style={{ background: "#128C7E", fontSize: 14 }}>H</div>
            <div className="flex-1 text-white" style={{ fontSize: 14, fontWeight: 600 }}>headout</div>
            <div className="text-white/80" style={{ fontSize: 11 }}>online</div>
          </div>

          {/* chat area */}
          <div className="px-3 py-5 relative" style={{ background: "#ECE5DD", minHeight: 320 }}>
            <div className="ml-auto w-fit max-w-[78%] rounded-lg px-3 py-2" style={{ background: "#DCF8C6", fontSize: 13, color: "#111b21" }}>
              Please share a detailed review of what you liked or what we can improve 🎤
              <div className="text-right" style={{ fontSize: 10, color: "#667781", marginTop: 3 }}>10:24 ✓✓</div>
            </div>
            {mode === "sent" && (
              <div className="ml-auto mt-3 w-fit max-w-[78%] rounded-lg px-3 py-2 flex items-center gap-2" style={{ background: "#DCF8C6" }}>
                <span style={{ fontSize: 20 }}>▶️</span>
                <div>
                  <div style={{ fontSize: 12, color: "#111b21" }}>Voice note · 0:03</div>
                  <div className="text-right" style={{ fontSize: 10, color: "#667781", marginTop: 2 }}>10:25 ✓✓</div>
                </div>
              </div>
            )}
            <div className="absolute left-0 right-0 bottom-0 px-3 py-2" style={{ background: "#F0F2F5" }}>
              <div className="flex items-center gap-2">
                {mode === "recording" ? (
                  <RecordingBar secs={secs} />
                ) : mode === "draft" ? (
                  <DraftVoiceBar audioUrl={SAMPLE_AUDIO} secs={3} onDiscard={restart} />
                ) : (
                  <div className="flex-1 px-3 rounded-full text-[#8696a0]" style={{ background: "#fff", height: 42, fontSize: 13.5, lineHeight: "42px" }}>Message</div>
                )}
                <button type="button" aria-label={mode === "recording" ? "Stop recording" : "Send"}
                  onClick={() => { if (mode === "recording") setMode("draft"); else if (mode === "draft") setMode("sent"); }}
                  className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                  style={{ background: "#128C7E" }}>
                  {mode === "recording"
                    ? <svg width="16" height="16" viewBox="0 0 24 24" fill="#fff"><path d="M6 6h12v12H6z" /></svg>
                    : <svg width="20" height="20" viewBox="0 0 24 24" fill="#fff"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z" /></svg>}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* controls */}
        <div className="mt-5 flex items-center justify-center gap-2">
          {(["recording", "draft", "sent"] as Mode[]).map((m) => (
            <button key={m} type="button" onClick={() => { setSecs(m === "recording" ? 0 : 3); setMode(m); }}
              className="px-3 py-1.5 rounded-full border"
              style={{ fontSize: 11.5, borderColor: mode === m ? "#128C7E" : "#D1D5DB", background: mode === m ? "#E0F2F1" : "#fff", color: mode === m ? "#075E54" : "#4B5563" }}>
              {m === "recording" ? "Recording" : m === "draft" ? "Draft / send" : "Sent"}
            </button>
          ))}
        </div>
        <div className="text-center mt-4" style={{ fontSize: 11, color: "#9CA3AF" }}>
          Tap play in the draft state — the waveform fills as it plays. Tap the bin to discard.
        </div>
      </div>
    </div>
  );
}
