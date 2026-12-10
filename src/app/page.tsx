"use client";

/* eslint-disable @next/next/no-img-element */

/* =====================================================================
   WhatsApp review demo — the full review-collection conversation,
   simulated on-screen (portfolio demo). Flow:
   splash → greeting → interactive rating (5 / 4 / More + swipe sheet) →
   detailed review (voice note in English → preview → send, or typed) →
   photos → thank-you + "view your live review" CTA → Edge clone page.
   Translation is intentionally out of scope: voice reviews are English-only.
   ===================================================================== */

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Splash from "@/components/Splash";
import { DraftVoiceBar, RecordingBar } from "@/components/VoiceRecorderUI";
import type { ReviewRecord } from "@/app/api/reviews/route";
import { makeAlias } from "@/lib/alias";

/* ---------- conversation script ---------- */

const RATING_FULL = [
  { key: "5", label: "5 ⭐️" },
  { key: "4", label: "4 ⭐️" },
  { key: "3", label: "3 ⭐️" },
  { key: "2", label: "2 ⭐️" },
  { key: "1", label: "1 ⭐️" },
] as const;

/* WhatsApp interactive messages allow three reply buttons. The first two are
   the common answers; "More" opens the full 5→1 sheet. */
const RATING_QUICK = [
  { key: "5", label: "5 ⭐️" },
  { key: "4", label: "4 ⭐️" },
  { key: "more", label: "More" },
] as const;

const RATING_SHEET = [
  { key: "5", title: "5 stars", sub: "Excellent" },
  { key: "4", title: "4 stars", sub: "Good" },
  { key: "3", title: "3 stars", sub: "Okay" },
  { key: "2", title: "2 stars", sub: "Not great" },
  { key: "1", title: "1 star", sub: "Poor" },
] as const;

const EXPERIENCE = "Edge NYC";

/* WhatsApp-native palette, warmed slightly so it does not feel like a flat
   screenshot of the app. Branding stays in the business avatar only. */
const WA_GREEN = "#00A884";
const WA_GREEN_DARK = "#008069";
const WA_WALL = "#EFEAE2";
const WA_PANEL = "#F0F2F5";
const WA_TEXT = "#111B21";
const WA_MUTED = "#667781";
const WA_HAIRLINE = "#E9EDEF";
const WA_TICK = "#53BDEB";
const AVATAR_PURPLE = "#8000FF";

const now = () => new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* On a phone the chat fills the device itself; the mock window stays on desktop. */
function useIsMobile() {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return mobile;
}

type AwaitKind = "rating" | "review" | "preview" | "post";

type Msg = {
  id: number;
  dir: "in" | "out";
  kind: "text" | "chips" | "audio" | "image" | "system";
  text?: string;
  footer?: string;
  options?: readonly { key: string; label: string }[];
  /** which `awaiting` state makes these chips tappable */
  awaitKey?: AwaitKind | "view";
  audioUrl?: string;
  audioDuration?: number;
  imageUrl?: string;
  time: string;
  status: "sent" | "read";
};

/* ---------- speech recognition typing ---------- */

interface SRResultEvent {
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}
interface SRLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SRResultEvent) => void) | null;
  start: () => void;
  stop: () => void;
}

/* ---------- silence detection for voice notes ---------- */

/** Polite retry-or-type message shown when a recording contains no speech. */
const NO_SPEECH_MESSAGE =
  "Sorry, we couldn't hear anything there — it stayed quiet on our end. Would you like to try again, a little closer to the mic? You can also type your review instead, whichever works best for you.";

/* A frame counts as voiced only above this RMS. Digital silence sits at 0
   and post-processing room tone usually below ~0.005, while even very quiet
   speech registers above 0.008 in bursts; borderline cases fall through to
   the server-side no-speech gate. The level monitor runs via
   requestAnimationFrame, so voiced time accumulates in small increments. */
const VOICE_RMS_THRESHOLD = 0.008;
const MIN_VOICED_MS = 180;

function audioLevel(samples: Float32Array): { rms: number; peak: number } {
  let sum = 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i];
    sum += v * v;
    const a = Math.abs(v);
    if (a > peak) peak = a;
  }
  return { rms: Math.sqrt(sum / samples.length), peak };
}

function hasLikelySpeech(args: { voicedMs: number; maxPeak: number; browserText: string }): boolean {
  if (args.browserText.trim()) return true; // browser recognition heard words
  if (args.voicedMs >= MIN_VOICED_MS) return true;
  return args.maxPeak >= 0.35 && args.voicedMs >= 80; // short, loud burst (e.g. one word)
}

/* =====================================================================
   COMPONENT
   ===================================================================== */

export default function WhatsAppDemo() {
  const [phase, setPhase] = useState<"splash" | "chat">("splash");
  const [splashLeaving, setSplashLeaving] = useState(false);
  const enteredRef = useRef(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [typing, setTyping] = useState(false);
  const [input, setInput] = useState("");
  const [awaiting, setAwaiting] = useState<AwaitKind | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const aliasRef = useRef("");
  const isMobile = useIsMobile();
  const [reviewText, setReviewText] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recSecs, setRecSecs] = useState(0);
  const [draft, setDraft] = useState<{ blob: Blob; url: string; secs: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState("");
  const [busy, setBusy] = useState(false);
  const audioMediaUrlRef = useRef<string | null>(null);
  const uploadedImageUrlsRef = useRef<string[]>([]);
  const draftRef = useRef<{ blob: Blob; url: string; secs: number } | null>(null);

  const chatRef = useRef<HTMLDivElement>(null);
  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => { if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight; });
  }, []);

  /* ---------- primitives ---------- */

  const push = useCallback((m: Omit<Msg, "id" | "time" | "status"> & { time?: string }) => {
    setMessages((p) => [...p, { id: p.length + 1, time: m.time ?? now(), status: "sent", ...m } as Msg]);
    scrollToEnd();
  }, [scrollToEnd]);

  const receive = useCallback(async (m: Omit<Msg, "id" | "time" | "status" | "dir">, delay = 400) => {
    setTyping(true); scrollToEnd();
    await sleep(delay);
    setTyping(false);
    push({ ...m, dir: "in" });
  }, [push, scrollToEnd]);

  const markRead = useCallback(() => {
    setTimeout(() => setMessages((p) => p.map((m) => (m.dir === "out" ? { ...m, status: "read" as const } : m))), 250);
  }, []);

  /* ---------- fresh reviewer identity on every visit ---------- */
  useEffect(() => {
    const id = `demo-${Math.random().toString(36).slice(2, 10)}`;
    setSessionId(id);
    aliasRef.current = makeAlias(id);
  }, []);

  /* ---------- splash → chat ---------- */
  const enterChat = useCallback(() => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    setSplashLeaving(true);
    window.setTimeout(() => setPhase("chat"), 340);
  }, []);

  useEffect(() => { if (phase === "chat") scrollToEnd(); }, [phase, scrollToEnd]);
  useEffect(scrollToEnd, [messages, typing, recording, draft, notice, scrollToEnd]);

  /* ---------- opening messages: greeting → rating chips ---------- */
  useEffect(() => {
    if (phase !== "chat") return;
    let cancelled = false;
    (async () => {
      await sleep(620);
      if (cancelled) return;
      const who = aliasRef.current || "Explorer";
      await receive({ kind: "text", text: `Hey ${who} 👋 Thanks for checking out ${EXPERIENCE} with Headout! Hope you had a blast and that it was worth every second.` }, 320);
      if (cancelled) return;
      await receive({
        kind: "chips", awaitKey: "rating",
        text: "Quick vibe check — how did it hold up? Tap a rating below before the post-trip glow wears off 👇",
        options: RATING_QUICK,
      }, 320);
      if (cancelled) return;
      setAwaiting("rating");
    })();
    return () => { cancelled = true; };
  }, [phase, receive]);

  /* ---------- flow steps ---------- */

  const complete = useCallback(async () => {
    const who = aliasRef.current || "Explorer";
    await receive({
      kind: "chips", awaitKey: "view",
      text: `Locked in! 🎉 Your review is now live under ${who}. Tap below to see it on the page.`,
      options: [{ key: "view", label: "View Live Review" }],
    }, 400);
  }, [receive]);

  const submitAndComplete = useCallback(async () => {
    setBusy(true);
    const sentiment = (rating ?? 5) >= 4 ? "positive" : "negative";
    const displayName = aliasRef.current || `Traveler ${sessionId.slice(-4).toUpperCase()}`;
    const record: ReviewRecord = {
      id: `wa-${sessionId}-${Date.now()}`,
      bookingId: sessionId,
      channel: "demo",
      name: displayName,
      initial: displayName[0].toUpperCase(),
      type: "Solo",
      avatar: null,
      link: null,
      rating,
      text: reviewText,
      sentiment,
      language: "en",
      daysAgo: 0,
      date: "Just now",
      createdAt: new Date().toISOString(),
      media: [
        ...uploadedImageUrlsRef.current.map((url) => ({ type: "image" as const, url })),
        ...(audioMediaUrlRef.current ? [{ type: "audio" as const, url: audioMediaUrlRef.current }] : []),
      ],
    };
    let saved = false;
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record),
      });
      saved = res.ok;
      if (saved) {
        try { sessionStorage.setItem("echo-last-review", JSON.stringify(record)); } catch { /* private mode */ }
      }
    } catch { /* network failure — fall through to the retry prompt */ }
    setBusy(false);
    if (!saved) {
      setNotice("Couldn't publish — tap Post Review to try again.");
      setTimeout(() => setNotice(null), 3200);
      setAwaiting(uploadedImageUrlsRef.current.length ? "post" : "preview");
      return;
    }
    await complete();
  }, [rating, reviewText, sessionId, complete]);

  const showPreview = useCallback(async (text: string) => {
    setAwaiting(null);
    await receive({
      kind: "chips", awaitKey: "preview",
      text: `Here's what we got:\n"${text}"\n\nHappy with this, or want another take? You can also add a few photos to show off the view.`,
      options: [
        { key: "photo", label: "Add Images" },
        { key: "retry", label: "Retry" },
        { key: "post", label: "Post Review" },
      ],
    }, 400);
    setAwaiting("preview");
  }, [receive]);

  const handleRating = useCallback(async (key: string) => {
    const opt = RATING_FULL.find((o) => o.key === key);
    if (!opt) return;
    setSheetOpen(false);
    setRating(Number(key));
    push({ dir: "out", kind: "text", text: `${key} ⭐` });
    markRead();
    setAwaiting(null);
    await sleep(120);
    await receive({
      kind: "text",
      text: "Noted! Care to drop a few words on what stood out?\n\nDon't feel like typing? Send a voice note in English — we'll transcribe it right here so you can check the words before posting. 🎙️",
    }, 420);
    push({
      dir: "in", kind: "system",
      text: "Voice reviews are English-only in this prototype. You can also type below.",
    });
    setAwaiting("review");
  }, [markRead, push, receive]);

  /* ---------- transcription (Whisper, English only) ---------- */

  const getTranscript = useCallback(async (blob: Blob): Promise<{ text: string; unsupported: boolean; failed: boolean; noSpeech: boolean }> => {
    try {
      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": blob.type || "audio/webm" },
        body: blob,
      });
      if (res.ok) {
        const d = (await res.json()) as { text?: unknown; unsupported?: unknown; noSpeech?: unknown };
        return {
          text: d?.text ? String(d.text) : "",
          unsupported: d?.unsupported === true,
          failed: false,
          noSpeech: d?.noSpeech === true,
        };
      }
      return { text: "", unsupported: false, failed: true, noSpeech: false };
    } catch {
      return { text: "", unsupported: false, failed: true, noSpeech: false };
    }
  }, []);

  /* ---------- mic: record → preview draft → send ---------- */

  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const srRef = useRef<SRLike | null>(null);
  const transcriptRef = useRef("");
  const startedAt = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const levelRafRef = useRef<number | null>(null);
  const levelActiveRef = useRef(false); // true only once the analyser ran while the context was running
  const voicedMsRef = useRef(0);
  const maxPeakRef = useRef(0);

  const stopLevelMonitor = useCallback(() => {
    if (levelRafRef.current !== null) {
      cancelAnimationFrame(levelRafRef.current);
      levelRafRef.current = null;
    }
    const ctx = audioCtxRef.current;
    audioCtxRef.current = null;
    if (ctx) void ctx.close().catch(() => { /* already closed */ });
  }, []);

  const discardDraft = useCallback(() => {
    const d = draftRef.current;
    if (d) URL.revokeObjectURL(d.url);
    draftRef.current = null;
    setDraft(null);
    setNotice(null);
    setAwaiting("review");
  }, []);

  const stopRecording = useCallback(() => {
    try { recRef.current?.stop(); } catch { /* already stopped */ }
    try { srRef.current?.stop(); } catch { /* not started */ }
  }, []);

  const startRecording = useCallback(async () => {
    if (draftRef.current) return; // send or discard the current draft first
    if (typeof navigator === "undefined" || !navigator.mediaDevices) {
      setNotice("Microphone unavailable — please type your review instead.");
      return;
    }
    try {
      setNotice(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      transcriptRef.current = "";
      levelActiveRef.current = false;
      voicedMsRef.current = 0;
      maxPeakRef.current = 0;
      rec.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const levelActive = levelActiveRef.current;
        const voicedMs = voicedMsRef.current;
        const maxPeak = maxPeakRef.current;
        stopLevelMonitor();
        levelActiveRef.current = false;
        voicedMsRef.current = 0;
        maxPeakRef.current = 0;
        /* Keep the browser's real container (WebM, MP4 or OGG). Declaring
           WebM for a Safari/MP4 recording is what broke Whisper before. */
        const type = rec.mimeType || chunksRef.current[0]?.type || "audio/webm";
        const blob = new Blob(chunksRef.current, { type });
        const url = URL.createObjectURL(blob);
        const secs = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000));

        /* Nothing spoken: record nothing, show no draft — just ask politely
           to try again or type instead. The recording is discarded here and
           never uploaded or transcribed. Only applied when the level
           monitor actually ran; if WebAudio was unavailable/suspended we
           fall through to the normal draft flow and the server-side
           no-speech gate decides instead. */
        if (levelActive && !hasLikelySpeech({ voicedMs, maxPeak, browserText: transcriptRef.current })) {
          URL.revokeObjectURL(url);
          setRecording(false);
          setAwaiting("review");
          void receive({ kind: "text", text: NO_SPEECH_MESSAGE }, 350);
          return;
        }

        const next = { blob, url, secs };
        draftRef.current = next;
        setDraft(next);
        setRecording(false);
        setAwaiting(null);
        setNotice("Preview your note, then tap send ↑");
        setTimeout(() => setNotice(null), 2400);
      };
      recRef.current = rec;
      startedAt.current = Date.now();
      rec.start();
      setRecording(true);

      /* Live level monitor: tracks voiced time and peak level so a silent
         take can be discarded in onstop before any draft is shown. Optional —
         if WebAudio is unavailable the server-side no-speech gate still
         protects the transcript. */
      try {
        const AC = window.AudioContext
          ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AC) {
          const ctx = new AC();
          audioCtxRef.current = ctx;
          void ctx.resume().catch(() => { /* suspended context: monitor stays silent-safe */ });
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 2048;
          source.connect(analyser);
          /* Chain through a silent gain to the destination so the analyser
             is part of the rendered graph and actually updates. */
          const mute = ctx.createGain();
          mute.gain.value = 0;
          analyser.connect(mute);
          mute.connect(ctx.destination);
          const samples = new Float32Array(analyser.fftSize);
          let lastTs = performance.now();
          const tick = (ts: number) => {
            if (ctx.state === "running") {
              levelActiveRef.current = true;
              analyser.getFloatTimeDomainData(samples);
              const { rms, peak } = audioLevel(samples);
              if (peak > maxPeakRef.current) maxPeakRef.current = peak;
              if (rms > VOICE_RMS_THRESHOLD) voicedMsRef.current += ts - lastTs;
            }
            lastTs = ts;
            levelRafRef.current = requestAnimationFrame(tick);
          };
          levelRafRef.current = requestAnimationFrame(tick);
        }
      } catch { /* level monitor is best-effort */ }

      /* Browser recognition is only a fallback; English only. */
      const w = window as unknown as { webkitSpeechRecognition?: new () => SRLike; SpeechRecognition?: new () => SRLike };
      const Ctor = w.webkitSpeechRecognition ?? w.SpeechRecognition;
      if (Ctor) {
        const sr = new Ctor();
        sr.lang = "en-US";
        sr.interimResults = true;
        sr.continuous = true;
        sr.onresult = (e: SRResultEvent) => {
          let out = "";
          for (let i = 0; i < e.results.length; i++) out += e.results[i][0].transcript;
          transcriptRef.current = out;
        };
        sr.start();
        srRef.current = sr;
      }
    } catch {
      stopLevelMonitor();
      setNotice("Microphone unavailable — please type your review instead.");
    }
  }, [receive, stopLevelMonitor]);

  const sendDraft = useCallback(async () => {
    const d = draftRef.current;
    if (!d || busy) return;
    setBusy(true);
    setNotice("Transcribing…");
    const browserText = transcriptRef.current.trim();
    const result = await getTranscript(d.blob);

    if (result.unsupported) {
      setNotice("That sounded like another language. Voice reviews are English-only in this prototype — try again in English, or type your review.");
      setBusy(false);
      return;
    }
    if (result.noSpeech) {
      /* Silent / ambient-only take (e.g. fan noise passed the level check but
         Whisper found no speech): discard it, record nothing, ask politely. */
      discardDraft();
      await receive({ kind: "text", text: NO_SPEECH_MESSAGE }, 350);
      setBusy(false);
      return;
    }
    if (result.failed && !browserText) {
      setNotice("Transcription failed — try again, or type your review.");
      setBusy(false);
      return;
    }
    const fallback = /^[\x00-\x7F\s]*$/.test(browserText) ? browserText : "";
    const text = result.text.trim() || fallback;
    if (!text) {
      discardDraft();
      await receive({ kind: "text", text: NO_SPEECH_MESSAGE }, 350);
      setBusy(false);
      return;
    }

    /* Success: now the audio can enter the chat and the draft can be cleared. */
    draftRef.current = null;
    setDraft(null);
    setReviewText(text);
    push({ dir: "out", kind: "audio", audioUrl: d.url, audioDuration: d.secs });
    markRead();
    setNotice("Uploading audio…");
    try {
      const res = await fetch("/api/upload?type=audio", {
        method: "POST",
        headers: { "Content-Type": d.blob.type || "audio/webm" },
        body: d.blob,
      });
      if (res.ok) {
        const data = await res.json();
        audioMediaUrlRef.current = data.url;
      } else {
        setNotice("Audio upload failed — transcript still saved");
        await sleep(1200);
      }
    } catch {
      setNotice("Audio upload failed — transcript still saved");
      await sleep(1200);
    }
    setNotice(null);
    await showPreview(text);
    setBusy(false);
  }, [busy, discardDraft, getTranscript, markRead, push, receive, showPreview]);

  /* recording timer */
  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setRecSecs(Math.round((Date.now() - startedAt.current) / 1000)), 500);
    return () => clearInterval(t);
  }, [recording]);

  /* stop the level monitor if the page goes away mid-take */
  useEffect(() => () => stopLevelMonitor(), [stopLevelMonitor]);

  /* ---------- images ---------- */
  const fileRef = useRef<HTMLInputElement>(null);
  const onFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 1) {
      setNotice("Only one photo can be added right now — extra images discarded");
      setTimeout(() => setNotice(null), 2600);
    }
    const f = files?.[0];
    e.target.value = "";
    if (!f) return;
    setAwaiting(null);
    setNotice("Uploading photo…");

    let url: string | null = null;
    for (let attempt = 0; attempt < 2 && !url; attempt += 1) {
      try {
        const res = await fetch(`/api/upload?type=image`, { method: "POST", headers: { "Content-Type": f.type || "image/jpeg" }, body: f });
        if (res.ok) {
          const d = await res.json();
          if (typeof d?.url === "string" && d.url.startsWith("https://")) url = d.url;
        }
      } catch { /* retry once */ }
      if (!url && attempt === 0) await sleep(350);
    }

    push({ dir: "out", kind: "image", imageUrl: URL.createObjectURL(f) });
    markRead();
    setNotice(null);

    if (!url) {
      await receive({
        kind: "text",
        text: "Hmm, that photo didn't finish uploading, so I left it off the review. Tap Add Images to try again — or post without it.",
      }, 350);
      await receive({
        kind: "chips", awaitKey: "post",
        text: "What next?",
        options: [
          { key: "photo", label: "Add Images" },
          { key: "post", label: "Post Review" },
        ],
      }, 350);
      setAwaiting("post");
      return;
    }

    const uploaded = url;
    uploadedImageUrlsRef.current = [...uploadedImageUrlsRef.current, uploaded];
    await sleep(150);
    await receive({
      kind: "chips", awaitKey: "post",
      text: "Photo added 📸 — nice one! Want another take, or post it now?",
      options: [
        { key: "retry", label: "Retry" },
        { key: "post", label: "Post Review" },
      ],
    }, 350);
    setAwaiting("post");
  }, [push, markRead, receive]);

  /* ---------- chip taps ---------- */
  const onChip = useCallback(async (awaitKey: string | undefined, key: string) => {
    if (awaitKey === "rating" && awaiting === "rating") {
      if (key === "more") { setSheetOpen(true); return; }
      void handleRating(key);
      return;
    }
    if (awaitKey === "preview" && awaiting === "preview") {
      if (key === "photo") { fileRef.current?.click(); return; }
      if (key === "retry") {
        setAwaiting(null);
        setReviewText(null);
        audioMediaUrlRef.current = null;
        await sleep(100);
        await receive({
          kind: "text",
          text: "No worries — let's take another pass. Type it again or send a fresh voice note in English. 🎙️",
        }, 350);
        setAwaiting("review");
        return;
      }
      if (key === "post") {
        setAwaiting(null);
        await submitAndComplete();
      }
      return;
    }
    if (awaitKey === "post" && awaiting === "post") {
      if (key === "photo") { fileRef.current?.click(); return; }
      if (key === "retry") {
        setAwaiting(null);
        setReviewText(null);
        audioMediaUrlRef.current = null;
        await sleep(100);
        await receive({
          kind: "text",
          text: "No worries — let's take another pass. Type it again or send a fresh voice note in English. 🎙️",
        }, 350);
        setAwaiting("review");
        return;
      }
      setAwaiting(null);
      await submitAndComplete();
      return;
    }
  }, [awaiting, handleRating, receive, submitAndComplete]);

  /* ---------- typed input ---------- */
  const sendText = useCallback(async () => {
    const text = input.trim();
    if (!text || recording || busy || draft) return;
    setInput("");
    push({ dir: "out", kind: "text", text });
    markRead();

    if (awaiting === "rating") {
      const m = text.match(/([1-5])/);
      await handleRating(m ? m[1] : "5");
    } else if (awaiting === "review") {
      setReviewText(text);
      await showPreview(text);
    }
  }, [input, awaiting, recording, busy, draft, push, markRead, handleRating, showPreview]);

  /* ---------- derived ---------- */
  const canSend = (awaiting === "rating" || awaiting === "review") && !recording && !busy;
  const typingSend = input.trim().length > 0;
  const mainActionDisabled = busy || (!recording && !draft && !canSend);

  /* =====================================================================
     RENDER
     ===================================================================== */

  const wallpaper = {
    backgroundColor: WA_WALL,
    backgroundImage: "url(/images/wa-wallpaper.svg)",
    backgroundRepeat: "repeat",
    backgroundSize: "340px 340px",
  } as const;

  const encryptionNotice = (
    <div className="wa-encrypt">
      <svg className="shrink-0 mt-[1px]" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#54656F" strokeWidth="1.6" aria-hidden>
        <rect x="4" y="10" width="16" height="11" rx="2.5" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </svg>
      <span>
        Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them.{" "}
        <span className="underline underline-offset-2">Learn more</span>
      </span>
    </div>
  );

  const messagesArea = (
    <div ref={chatRef} className="relative flex-1 overflow-y-auto wa-chat-scroll" style={{ ...wallpaper, padding: isMobile ? "12px 3.4% 28px" : "18px 4% 36px" }}>
      <div className="w-full min-h-full flex flex-col">
        {encryptionNotice}
        <div className="pt-5">
          <DayStamp label="TODAY" />
          <div className="mt-3 space-y-1.5">
            {messages.map((m) => <Bubble key={m.id} m={m} disabled={busy} awaiting={awaiting} onChip={onChip} />)}
            {typing && <TypingBubble />}
          </div>
        </div>
      </div>
    </div>
  );

  const composer = (
    <div className="relative shrink-0" style={{ background: WA_PANEL }}>
      {notice && (
        <div className="absolute -top-10 left-0 right-0 flex justify-center pointer-events-none px-4 z-10">
          <span className="wa-toast">{notice}</span>
        </div>
      )}
      <div className="flex items-center gap-1.5 px-2.5 py-2">
        {!recording && !draft && (isMobile ? (
          <button onClick={() => { if (awaiting === "preview") fileRef.current?.click(); }} aria-label="Add attachment"
            className="wa-icon w-9 h-9 shrink-0 flex items-center justify-center rounded-full" style={{ color: "#54656F", opacity: awaiting === "preview" ? 1 : 0.8 }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          </button>
        ) : (
          <>
            <button aria-label="Emoji" className="wa-icon w-9 h-9 shrink-0 flex items-center justify-center rounded-full" style={{ color: "#54656F" }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5c1.6 1.6 5.4 1.6 7 0" /><path d="M9 9.5h.1M15 9.5h.1" strokeWidth="2.4" strokeLinecap="round" /></svg>
            </button>
            <button onClick={() => { if (awaiting === "preview") fileRef.current?.click(); }} aria-label="Attach file"
              className="wa-icon w-9 h-9 shrink-0 flex items-center justify-center rounded-full" style={{ color: "#54656F", opacity: awaiting === "preview" ? 1 : 0.75 }}>
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M20 11.5l-8.4 8.4a5 5 0 0 1-7.1-7.1l8.9-8.9a3.4 3.4 0 0 1 4.8 4.8l-8.9 8.9a1.8 1.8 0 0 1-2.5-2.5l8.2-8.2" /></svg>
            </button>
          </>
        ))}

        {recording ? (
          <RecordingBar secs={recSecs} />
        ) : draft ? (
          <DraftVoiceBar audioUrl={draft.url} secs={draft.secs} onDiscard={discardDraft} />
        ) : (
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") void sendText(); }}
            disabled={!canSend}
            placeholder={awaiting === "review" ? "Type your review in English" : canSend ? "Message" : "…"}
            className="wa-input flex-1 min-w-0 px-3.5 outline-none"
            style={{ height: 42, fontSize: 14.5, color: WA_TEXT }}
          />
        )}

        {isMobile && !recording && !draft && (
          <button onClick={() => { if (awaiting === "preview") fileRef.current?.click(); }} aria-label="Camera"
            className="wa-icon w-9 h-9 shrink-0 flex items-center justify-center rounded-full" style={{ color: "#54656F", opacity: awaiting === "preview" ? 1 : 0.8 }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M3 8a2 2 0 0 1 2-2h2l1.5-2h7L17 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="3.5" /></svg>
          </button>
        )}
        <button
          onClick={() => {
            if (recording) stopRecording();
            else if (draft) void sendDraft();
            else if (awaiting === "review" && !typingSend) void startRecording();
            else void sendText();
          }}
          disabled={mainActionDisabled}
          className="wa-send w-11 h-11 rounded-full flex items-center justify-center shrink-0"
          style={{ background: WA_GREEN, opacity: recording || draft || canSend ? 1 : 0.45 }}
          aria-label={recording ? "Stop recording" : draft ? "Send voice note" : awaiting === "review" && !typingSend ? "Record voice note" : "Send"}
        >
          {recording ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="#fff"><path d="M6 6h12v12H6z" /></svg>
          ) : draft ? (
            <svg width="19" height="19" viewBox="0 0 24 24" fill="#fff"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z" /></svg>
          ) : awaiting === "review" && !typingSend ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="#fff"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z" /></svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="#fff"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z" /></svg>
          )}
        </button>
      </div>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void onFile(e)} />
    </div>
  );

  const avatar = (size: number, ring: string) => (
    <div className="relative shrink-0">
      <div className="rounded-full overflow-hidden flex items-center justify-center"
        style={{ width: size, height: size, background: AVATAR_PURPLE }}>
        <img src="/images/wa/headout-mark.svg" alt="" aria-hidden
          style={{ width: "53.1%", height: "auto", display: "block" }} />
      </div>
      <span className="absolute -right-0.5 -bottom-0.5 rounded-full border-2"
        style={{ width: size * 0.3, height: size * 0.3, background: "#25D366", borderColor: ring }} />
    </div>
  );

  const chatTitle = (
    <div className="flex items-center gap-1.5 min-w-0">
      <span className="truncate" style={{ fontSize: 16, fontWeight: 500, color: WA_TEXT }}>headout</span>
      <img src="/images/wa/badge-verified.svg" alt="Verified" width={16} height={16} style={{ display: "block" }} />
    </div>
  );

  const mobileTitle = (
    <div className="flex items-center gap-1.5 min-w-0">
      <span className="truncate" style={{ fontSize: 16.5, fontWeight: 500, color: "#fff" }}>headout</span>
      <img src="/images/wa/badge-verified.svg" alt="Verified" width={16} height={16} style={{ display: "block" }} />
    </div>
  );

  const statusLine = (
    <div style={{ fontSize: 12.5, color: typing ? WA_GREEN : WA_MUTED }}>
      {typing ? "typing…" : "online"}
    </div>
  );

  const mobileStatus = (
    <div style={{ fontSize: 12.5, color: typing ? "#D9FDD3" : "rgba(255,255,255,.82)" }}>
      {typing ? "typing…" : "online"}
    </div>
  );

  const splash = phase === "splash" ? <Splash leaving={splashLeaving} onEnter={enterChat} /> : null;
  const ratingSheet = sheetOpen ? (
    <RatingSheet
      onClose={() => setSheetOpen(false)}
      onPick={(key) => { setSheetOpen(false); void handleRating(key); }}
    />
  ) : null;

  const last = [...messages].reverse().find((m) => m.kind !== "system");
  const preview = !last
    ? "Hi there! 👋 How was your experience?"
    : last.text ?? (last.kind === "audio" ? "Voice note" : last.kind === "image" ? "Photo" : "Tap to continue");

  /* ---------- phone: the device itself is the frame ---------- */
  if (isMobile) {
    return (
      <div className="wa-chat relative flex flex-col w-screen h-[100dvh] overflow-hidden" style={{ background: WA_WALL }}>
        <div className="shrink-0 flex items-center gap-2 px-2.5 py-2" style={{ background: WA_GREEN_DARK }}>
          <button aria-label="Back" className="wa-icon-light w-9 h-9 shrink-0 flex items-center justify-center rounded-full" style={{ color: "#fff" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          {avatar(38, WA_GREEN_DARK)}
          <div className="min-w-0 flex-1">{mobileTitle}{mobileStatus}</div>
          <button aria-label="Video call" className="wa-icon-light w-9 h-9 shrink-0 flex items-center justify-center rounded-full" style={{ color: "#fff" }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><rect x="2" y="6" width="14" height="12" rx="3" /><path d="M16 10l6-3v10l-6-3z" /></svg>
          </button>
          <button aria-label="Call" className="wa-icon-light w-9 h-9 shrink-0 flex items-center justify-center rounded-full" style={{ color: "#fff" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M6 2l3 5-2 2a13 13 0 0 0 8 8l2-2 5 3-1 5a2 2 0 0 1-2 2A19 19 0 0 1 1 5a2 2 0 0 1 2-2z" /></svg>
          </button>
        </div>
        {messagesArea}
        {composer}
        {splash}
        {ratingSheet}
      </div>
    );
  }

  /* ---------- desktop: WhatsApp Web two-pane layout ---------- */
  return (
    <div className="wa-chat relative w-screen h-[100dvh] flex overflow-hidden" style={{ background: "#D9DBD5" }}>
      <aside className="hidden md:flex w-[32%] max-w-[430px] min-w-[300px] shrink-0 flex-col" style={{ background: "#fff", borderRight: `1px solid ${WA_HAIRLINE}` }}>
        <div className="h-[59px] shrink-0 flex items-center justify-between px-4" style={{ background: WA_PANEL, color: "#54656F" }}>
          <div className="flex items-center gap-4">
            <button aria-label="Communities" className="wa-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-5 6-5s6 1.7 6 5" /><circle cx="18" cy="9" r="2" /><path d="M16 15c3 0 5 1.5 5 4" /></svg></button>
            <button aria-label="Status" className="wa-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /></svg></button>
            <button aria-label="Chats" className="wa-icon" style={{ color: WA_GREEN }}><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.5 2 2 6.1 2 11.2c0 1.9.7 3.6 1.9 5.1L2 22l5.9-1.7a9.8 9.8 0 0 0 4.1.9h.1c5.4 0 9.9-4.1 9.9-9.2S17.4 2 12 2z" /></svg></button>
          </div>
          <div className="flex items-center gap-4">
            <button aria-label="New chat" className="wa-icon"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 5h16v12H8l-4 3z" /><path d="M9 10h6M12 7v6" /></svg></button>
            <button aria-label="Menu" className="wa-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg></button>
          </div>
        </div>
        <div className="px-3 pb-2.5 pt-1.5">
          <div className="flex items-center gap-2 rounded-lg px-3 h-9" style={{ background: WA_PANEL, color: "#8696A0" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></svg>
            <span style={{ fontSize: 13.5 }}>Search or start new chat</span>
            <svg className="ml-auto" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M4 12h16M4 17h10" /></svg>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          <div className="flex items-start gap-3 px-3 py-3.5" style={{ background: WA_PANEL }}>
            {avatar(48, WA_PANEL)}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate" style={{ fontSize: 15.5, fontWeight: 500, color: WA_TEXT }}>headout</span>
                <span style={{ fontSize: 11.5, color: WA_MUTED }}>now</span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <span className="truncate" style={{ fontSize: 13.5, color: WA_MUTED }}>{preview}</span>
              </div>
            </div>
          </div>
          <div className="h-px" style={{ background: WA_HAIRLINE }} />
        </div>
        <div className="shrink-0 px-4 py-4 flex items-start gap-2" style={{ borderTop: `1px solid ${WA_HAIRLINE}`, color: "#8696A0", fontSize: 11.5, lineHeight: "17px" }}>
          <svg className="shrink-0 mt-0.5" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#54656F" strokeWidth="1.6"><rect x="4" y="10" width="16" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
          <span>Your personal messages are <span style={{ color: WA_GREEN }}>end-to-end encrypted</span></span>
        </div>
      </aside>

      <main className="relative flex-1 min-w-0 flex flex-col">
        <div className="h-[59px] shrink-0 flex items-center gap-3 px-5" style={{ background: WA_PANEL, borderBottom: `1px solid ${WA_HAIRLINE}` }}>
          {avatar(40, WA_PANEL)}
          <div className="min-w-0">{chatTitle}{statusLine}</div>
          <div className="ml-auto flex items-center gap-4" style={{ color: "#54656F" }}>
            <button aria-label="Search" className="wa-icon"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></svg></button>
            <button aria-label="Menu" className="wa-icon"><svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg></button>
          </div>
        </div>
        {messagesArea}
        {composer}
      </main>

      {splash}
      {ratingSheet}
    </div>
  );
}

/* =====================================================================
   RATING SHEET — WhatsApp-style bottom sheet, all ratings 5 → 1
   ===================================================================== */

function RatingSheet({ onClose, onPick }: { onClose: () => void; onPick: (key: string) => void }) {
  const [drag, setDrag] = useState(0);
  const startY = useRef<number | null>(null);
  const dragValue = useRef(0);
  const dragging = useRef(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const endDrag = () => {
    dragging.current = false;
    if (dragValue.current > 90) onClose();
    dragValue.current = 0;
    setDrag(0);
  };

  return (
    <div className="wa-sheet-root" role="dialog" aria-modal="true" aria-label="Choose a rating">
      <button type="button" className="wa-sheet-backdrop" aria-label="Close ratings" onClick={onClose} />
      <div
        className="wa-sheet"
        style={{ transform: `translateY(${drag}px)`, transition: dragging.current ? "none" : "transform .22s cubic-bezier(.2,.8,.3,1)" }}
        onTouchStart={(e) => { startY.current = e.touches[0].clientY; dragging.current = true; }}
        onTouchMove={(e) => {
          if (startY.current == null) return;
          dragValue.current = Math.max(0, e.touches[0].clientY - startY.current);
          setDrag(dragValue.current);
        }}
        onTouchEnd={endDrag}
      >
        <div className="wa-sheet-grab" aria-hidden />
        <div className="wa-sheet-head">
          <div>
            <div className="wa-sheet-title">Rate your visit</div>
            <div className="wa-sheet-sub">Edge NYC · Headout</div>
          </div>
          <button type="button" className="wa-sheet-close" aria-label="Close ratings" onClick={onClose}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>

        <div className="wa-sheet-list">
          {RATING_SHEET.map((r) => (
            <button key={r.key} type="button" className="wa-sheet-row" onClick={() => onPick(r.key)}>
              <span className="wa-sheet-star" aria-hidden>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="#F2B01E"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5L2.6 9.4l6.5-.9z" /></svg>
              </span>
              <span className="wa-sheet-copy">
                <span className="wa-sheet-row-title">{r.title}</span>
                <span className="wa-sheet-row-sub">{r.sub}</span>
              </span>
              <svg className="wa-sheet-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
            </button>
          ))}
        </div>
        <div className="wa-sheet-safe" />
      </div>
    </div>
  );
}

/* =====================================================================
   CHAT PIECES
   ===================================================================== */

function DayStamp({ label }: { label: string }) {
  return (
    <div className="flex justify-center">
      <span className="wa-day">{label}</span>
    </div>
  );
}

function Bubble({ m, disabled, awaiting, onChip }: {
  m: Msg;
  disabled: boolean;
  awaiting: AwaitKind | null;
  onChip: (awaitKey: string | undefined, key: string) => void;
}) {
  const isIn = m.dir === "in";
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const interactive = !disabled && isIn && m.awaitKey !== undefined && m.awaitKey !== "view" && awaiting === m.awaitKey;

  if (m.kind === "system") {
    return (
      <div className="flex justify-center py-0.5">
        <div className="wa-system">{m.text}</div>
      </div>
    );
  }

  if (m.kind === "image" && m.imageUrl) {
    return (
      <div className={`flex ${isIn ? "justify-start" : "justify-end"}`}>
        <div className="wa-photo">
          <img src={m.imageUrl} alt="Shared review photo" />
          <div className="wa-photo-meta">
            <span>{m.time}</span>
            {!isIn && (
              <svg width="16" height="11" viewBox="0 0 16 11" fill={m.status === "read" ? WA_TICK : "#fff"} aria-label={m.status === "read" ? "Read" : "Sent"}>
                <path d="M11.07.65l-5.7 5.9-1.4-1.4-.9.94L5.37 8.4 12 1.6z" /><path d="M15.07.65l-5.7 5.9-1.4-1.4-.9.94 3.3 3.31L17 1.6z" />
              </svg>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex ${isIn ? "justify-start" : "justify-end"}`}>
      <div
        className={`wa-bubble ${isIn ? "wa-bubble-in" : "wa-bubble-out"}`}
        style={{ background: isIn ? "#fff" : "#D9FDD3" }}
      >
        {m.kind === "text" && <div className="whitespace-pre-wrap">{m.text}</div>}

        {m.kind === "chips" && (
          <>
            <div className="whitespace-pre-wrap">{m.text}</div>
            {m.options?.length ? (
              isIn && (m.awaitKey === "view" || awaiting === m.awaitKey) ? (
                <div className="mt-2 space-y-1.5">
                  {m.options.map((o) => {
                    if (m.awaitKey === "view") {
                      return (
                        <Link key={o.key} href="/experience?newReview=1" className="wa-cta">
                          {o.label}
                        </Link>
                      );
                    }
                    return (
                      <button key={o.key} onClick={() => void onChip(m.awaitKey, o.key)} disabled={!interactive}
                        className="wa-reply" aria-label={o.label}>
                        {o.label}
                      </button>
                    );
                  })}
                </div>
              ) : null
            ) : null}
          </>
        )}

        {m.kind === "audio" && (
          <div className="flex items-center gap-2.5 py-0.5" style={{ minWidth: 210 }}>
            <button
              onClick={() => { const a = audioRef.current; if (!a) return; if (playing) { a.pause(); setPlaying(false); } else { void a.play(); setPlaying(true); } }}
              className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ background: WA_GREEN }} aria-label="Play voice note">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="#fff">{playing ? <path d="M6 5h4v14H6zM14 5h4v14h-4z" /> : <path d="M7 5l12 7-12 7z" />}</svg>
            </button>
            <div className="flex items-end gap-[2px] h-5">
              {[3, 7, 11, 16, 12, 8, 14, 18, 10, 6, 13, 9, 5, 15, 11, 7].map((h, i) => (
                <span key={i} className="w-[2.5px] rounded-full" style={{ height: h, background: playing ? (i % 2 ? "#06CF9C" : WA_GREEN) : "#B8C4CA" }} />
              ))}
            </div>
            <span style={{ fontSize: 11, color: WA_MUTED }}>{m.audioDuration ?? 0}s</span>
            <audio ref={audioRef} src={m.audioUrl} onEnded={() => setPlaying(false)} className="hidden" />
          </div>
        )}

        <div className="wa-meta">
          <span>{m.time}</span>
          {!isIn && (
            <svg width="16" height="11" viewBox="0 0 16 11" fill={m.status === "read" ? WA_TICK : "#8696A0"} aria-label={m.status === "read" ? "Read" : "Sent"}>
              <path d="M11.07.65l-5.7 5.9-1.4-1.4-.9.94L5.37 8.4 12 1.6z" /><path d="M15.07.65l-5.7 5.9-1.4-1.4-.9.94 3.3 3.31L17 1.6z" />
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}

function TypingBubble() {
  return (
    <div className="flex justify-start">
      <div className="wa-bubble wa-bubble-in flex items-center gap-1.5" style={{ background: "#fff", padding: "11px 14px" }}>
        {[0, 1, 2].map((i) => (
          <span key={i} className="w-1.5 h-1.5 rounded-full" style={{ background: "#8696A0", animation: `waDot 1.2s ${i * 0.2}s infinite ease-in-out` }} />
        ))}
      </div>
    </div>
  );
}
