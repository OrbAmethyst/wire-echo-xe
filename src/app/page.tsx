"use client";

/* =====================================================================
   WhatsApp-style review demo — the full review-collection conversation,
   simulated on-screen (portfolio demo). Flow:
   greeting → interactive rating (5/4/More + swipe sheet) → detailed review
   (voice note recorded → preview → send, or typed) → photos → thank-you +
   "view your live review" CTA → Edge clone page at /experience (?newReview=1).
   Transport is on-screen; the ingest pipeline (parse → Groq → upsert
   store → page) is identical to a real webhook integration.
   ===================================================================== */

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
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

const RATING_QUICK = RATING_FULL;

const EXPERIENCE = "Edge NYC";

const now = () => new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* On a phone the chat fills the device itself; the mock phone stays on desktop. */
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
  kind: "text" | "chips" | "audio" | "image";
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

/* =====================================================================
   COMPONENT
   ===================================================================== */

export default function WhatsAppDemo() {
  const [phase, setPhase] = useState<"splash" | "chat">("splash");
  const [banner, setBanner] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [typing, setTyping] = useState(false);
  const [input, setInput] = useState("");
  const [awaiting, setAwaiting] = useState<AwaitKind | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const aliasRef = useRef("");
  const isMobile = useIsMobile();
  const [reviewText, setReviewText] = useState<string | null>(null);
  /* Language Whisper detected for the current preview (e.g. "Hindi"), and
     whether the guest chose to post the English translation. */
  const [sourceLang, setSourceLang] = useState<string | null>(null);
  const [reviewTranslated, setReviewTranslated] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recSecs, setRecSecs] = useState(0);
  const [draft, setDraft] = useState<{ blob: Blob; url: string; secs: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState("");
  const [busy, setBusy] = useState(false);
  const [audioMediaUrl, setAudioMediaUrl] = useState<string | null>(null);
  const [uploadedImageUrls, setUploadedImageUrls] = useState<string[]>([]);
  const audioMediaUrlRef = useRef<string | null>(null);
  const uploadedImageUrlsRef = useRef<string[]>([]);
  const draftRef = useRef<{ blob: Blob; url: string; secs: number } | null>(null);
  /* ISO-639-1 code Whisper detected for the last voice note (e.g. "hi"). */
  const detectedLangRef = useRef<string>("en");

  const chatRef = useRef<HTMLDivElement>(null);
  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => { if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight; });
  }, []);

  /* ---------- primitives ---------- */

  const push = useCallback((m: Omit<Msg, "id" | "time" | "status"> & { time?: string }) => {
    setMessages((p) => [...p, { id: p.length + 1, time: m.time ?? now(), status: "sent", ...m } as Msg]);
    scrollToEnd();
  }, []);

  const receive = useCallback(async (m: Omit<Msg, "id" | "time" | "status" | "dir">, delay = 400) => {
    setTyping(true); scrollToEnd();
    await sleep(delay);
    setTyping(false);
    push({ ...m, dir: "in" });
  }, [push]);

  const markRead = useCallback(() => {
    setTimeout(() => setMessages((p) => p.map((m) => (m.dir === "out" ? { ...m, status: "read" as const } : m))), 250);
  }, []);

  /* ---------- fresh reviewer identity on every visit ----------
     No stored booking: each mount mints a new id + deterministic alias, so a
     new visit always publishes a new review instead of editing an old one. */
  useEffect(() => {
    const id = `demo-${Math.random().toString(36).slice(2, 10)}`;
    setSessionId(id);
    aliasRef.current = makeAlias(id);
  }, []);

  /* ---------- splash → chat ---------- */
  useEffect(() => {
    if (phase !== "splash") return;
    const t = setTimeout(() => { setPhase("chat"); setBanner(true); }, 1400);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(scrollToEnd, [messages, typing, recording, draft, notice, scrollToEnd]);

  /* ---------- opening messages: greeting → rating chips ---------- */
  useEffect(() => {
    if (phase !== "chat") return;
    let cancelled = false;
    (async () => {
      await sleep(400); // notification banner settles
      if (cancelled) return;
      setBanner(false);
      const who = aliasRef.current || "Explorer";
      await receive({ kind: "text", text: `Hey ${who} 👋 Thanks for checking out ${EXPERIENCE} with Headout! Hope you had a blast and that it was worth every second.` }, 350);
      if (cancelled) return;
      await receive({
        kind: "chips", awaitKey: "rating",
        text: "Quick vibe check—how did it hold up? Tap a rating below before the post-trip glow wears off 👇",
        options: RATING_QUICK,
      }, 350);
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
      options: [{ key: "view", label: "👀 View Live Review" }],
    }, 400);
  }, [receive]);

  const submitAndComplete = useCallback(async () => {
    setBusy(true);
    const sentiment = (rating ?? 5) >= 4 ? "positive" : "negative";
    /* Zero-input identity: the deterministic alias is generated at session start. */
    const displayName = aliasRef.current || `Traveler ${sessionId.slice(-4).toUpperCase()}`;
    /* The live page renders on the server in a different region from this
       write, so its read can trail the primary briefly. Hand it this exact
       record through sessionStorage so the CTA shows the review instantly. */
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
      language: detectedLangRef.current,
      daysAgo: 0,
      date: "Just now",
      createdAt: new Date().toISOString(),
      media: [...uploadedImageUrlsRef.current.map((url) => ({ type: "image" as const, url })), ...(audioMediaUrlRef.current ? [{ type: "audio" as const, url: audioMediaUrlRef.current }] : [])],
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
  }, [rating, reviewText, sessionId, messages, complete, uploadedImageUrls, audioMediaUrl]);

  /* Text-only translation: the audio is never re-processed or translated. */
  const translateText = useCallback(async (text: string): Promise<string> => {
    try {
      const res = await fetch("/api/translate", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }),
      });
      if (res.ok) { const d = await res.json(); return typeof d?.text === "string" ? d.text : ""; }
    } catch { /* fall through to the original text */ }
    return "";
  }, []);

  const showPreview = useCallback(async (text: string, detected: string | null = null, translated = false) => {
    setAwaiting(null);
    const canTranslate = !translated && !!detected && detected !== "English";
    const intro = translated
      ? "Translated to English:"
      : canTranslate ? `Here's what we got — detected ${detected}:` : "Here's what we got:";
    await receive({
      kind: "chips", awaitKey: "preview",
      text: `${intro}\n"${text}"\n\nHappy with this, or want another take? You can also toss in a few photos to show off the view.`,
      options: [
        { key: "photo", label: "📸 Add Images" },
        { key: "retry", label: "🔄 Retry" },
        ...(canTranslate ? [{ key: "translate", label: "🌐 Translate to English" }] : []),
        { key: "post", label: "✅ Post Review" },
      ],
    }, 400);
    setAwaiting("preview");
  }, [receive]);

  /* Turn the current transcript into English while keeping the flow intact. */
  const translateReview = useCallback(async () => {
    const original = reviewText;
    if (!original || busy) return;
    setAwaiting(null);
    setNotice("Translating to English…");
    const english = await translateText(original);
    setNotice(null);
    if (!english) {
      setNotice("Couldn't translate — you can still post the original");
      setTimeout(() => setNotice(null), 2600);
      setAwaiting("preview");
      return;
    }
    setReviewText(english);
    setReviewTranslated(true);
    detectedLangRef.current = "en";
    /* Freeze the earlier preview so only the newest chip set is interactive. */
    setMessages((prev) => prev.map((m) => (m.dir === "in" && m.awaitKey === "preview" ? { ...m, awaitKey: undefined } : m)));
    await showPreview(english, null, true);
  }, [reviewText, busy, translateText, showPreview]);

  const handleRating = useCallback(async (key: string) => {
    const opt = RATING_FULL.find((o) => o.key === key);
    if (!opt) return;
    setRating(Number(key));
    push({ dir: "out", kind: "text", text: opt.label });
    markRead();
    setAwaiting(null);
    await sleep(100);
    await receive({
      kind: "text",
      text: "Noted! Care to drop a few words on what stood out?\n\nDon't feel like typing? Send a voice note instead—we'll transcribe it for you automatically. You'll see the exact text right here first so you can keep it or start over before anything goes live. 🎙️",
    }, 400);
    setAwaiting("review");
  }, [markRead, push, receive]);

  /* ---------- transcription (Whisper auto-detect → browser live fallback) ---------- */

  /* Whisper large v3 is multilingual and auto-detects language, so Hindi (and
     90+ others) work without extra setup. An optional ISO-639-1 `language`
     hint can be forced per call. */
  const getTranscript = useCallback(async (blob: Blob, language = ""): Promise<{ text: string; language: string | null }> => {
    try {
      const url = language ? `/api/transcribe?language=${encodeURIComponent(language)}` : "/api/transcribe";
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "audio/webm" }, body: blob });
      if (res.ok) {
        const d = await res.json();
        return { text: d?.text ? String(d.text) : "", language: d?.language ? String(d.language) : null };
      }
    } catch { /* offline / no key — browser result or typed fallback applies */ }
    return { text: "", language: null };
  }, []);

  /* ---------- mic: record → preview draft → send ---------- */

  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const srRef = useRef<SRLike | null>(null);
  const transcriptRef = useRef("");
  const startedAt = useRef(0);

  const discardDraft = useCallback(() => {
    const d = draftRef.current;
    if (d) URL.revokeObjectURL(d.url);
    draftRef.current = null;
    setDraft(null);
    setAwaiting("review");
  }, []);

  const stopRecording = useCallback(() => {
    try { recRef.current?.stop(); } catch { /* already stopped */ }
    try { srRef.current?.stop(); } catch { /* not started */ }
  }, []);

  const startRecording = useCallback(async () => {
    if (draftRef.current) return; // send or discard the current draft first
    if (typeof navigator === "undefined" || !navigator.mediaDevices) {
      setNotice("Microphone unavailable — please type your review instead 💬");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      transcriptRef.current = "";
      rec.ondataavailable = (e) => chunksRef.current.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        const secs = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000));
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

      /* Speech recognition listens quietly — no live text in the UI.
         Its result is only used after the guest taps send. */
      const w = window as unknown as { webkitSpeechRecognition?: new () => SRLike; SpeechRecognition?: new () => SRLike };
      const Ctor = w.webkitSpeechRecognition ?? w.SpeechRecognition;
      if (Ctor) {
        const sr = new Ctor();
        /* Match the guest's device language instead of forcing English, so the
           free browser recogniser can also handle Hindi and friends. */
        sr.lang = (typeof navigator !== "undefined" && navigator.language) || "en-US";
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
      setNotice("Microphone unavailable — please type your review instead 💬");
    }
  }, []);

  const sendDraft = useCallback(async () => {
    const d = draftRef.current;
    if (!d || busy) return;
    setBusy(true);
    draftRef.current = null;
    setDraft(null);
    push({ dir: "out", kind: "audio", audioUrl: d.url, audioDuration: d.secs });
    markRead();
    setNotice("Transcribing…");
    /* Whisper first — it is multilingual and auto-detects the language, so a
       Hindi voice note no longer gets replaced by a bad English guess from the
       browser recogniser. The browser transcript is only a fallback. */
    const browserText = transcriptRef.current.trim();
    const whisper = await getTranscript(d.blob);
    const text = whisper.text.trim() || browserText;
    if (whisper.language) detectedLangRef.current = whisper.language;
    setSourceLang(whisper.language);
    setReviewTranslated(false);
    setNotice(null);
    if (text) {
      setReviewText(text);
      setNotice("Uploading audio…");
      try {
        const res = await fetch("/api/upload?type=audio", { method: "POST", headers: { "Content-Type": "audio/webm" }, body: d.blob });
        if (res.ok) {
          const data = await res.json();
          setAudioMediaUrl(data.url);
          audioMediaUrlRef.current = data.url;
        } else {
          setNotice("Audio upload failed — transcript still saved");
          await sleep(1200);
          setNotice(null);
        }
      } catch {
        setNotice("Audio upload failed — transcript still saved");
        await sleep(1200);
        setNotice(null);
      }
      setNotice(null);
      await showPreview(text, whisper.language);
    } else {
      setNotice("Couldn't hear that clearly — please type your review instead 💬");
      setAwaiting("review");
    }
    setBusy(false);
  }, [busy, getTranscript, markRead, push, showPreview]);

  /* recording timer */
  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setRecSecs(Math.round((Date.now() - startedAt.current) / 1000)), 500);
    return () => clearInterval(t);
  }, [recording]);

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

    /* Two attempts: a cold serverless start occasionally drops the first
       request. Only a real S3 URL may enter the review — a blob: preview is
       scoped to this document and would be a broken thumbnail on the live
       page, so a failed upload never gets attached. */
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

    /* Show the picked photo in the chat either way, but only persist a URL
       the live page can load in a later visit. */
    push({ dir: "out", kind: "image", imageUrl: URL.createObjectURL(f) });
    markRead();
    setNotice(null);

    const translateOption = sourceLang && sourceLang !== "English" && !reviewTranslated
      ? [{ key: "translate", label: "🌐 Translate to English" }]
      : [];

    if (!url) {
      await receive({
        kind: "text",
        text: "Hmm, that photo didn't finish uploading, so I left it off the review. Tap 📸 Add Images to try again — or post without it.",
      }, 350);
      await receive({
        kind: "chips", awaitKey: "post",
        text: "What next?",
        options: [
          { key: "photo", label: "📸 Add Images" },
          ...translateOption,
          { key: "post", label: "✅ Post Review" },
        ],
      }, 350);
      setAwaiting("post");
      return;
    }

    const uploaded = url;
    setUploadedImageUrls((p) => [...p, uploaded]);
    uploadedImageUrlsRef.current = [...uploadedImageUrlsRef.current, uploaded];
    await sleep(150);
    await receive({
      kind: "chips", awaitKey: "post",
      text: "Photo added 📸 — nice one! Want another take, or post it now?",
      options: [
        { key: "retry", label: "🔄 Retry" },
        ...translateOption,
        { key: "post", label: "✅ Post Review" },
      ],
    }, 350);
    setAwaiting("post");
  }, [push, markRead, receive, sourceLang, reviewTranslated]);

  /* ---------- chip taps ---------- */
  const onChip = useCallback(async (awaitKey: string | undefined, key: string) => {
    if (awaitKey === "rating" && awaiting === "rating") {
      void handleRating(key);
      return;
    }
    if (awaitKey === "preview" && awaiting === "preview") {
      if (key === "photo") { fileRef.current?.click(); return; }
      if (key === "translate") { void translateReview(); return; }
      if (key === "retry") {
        setAwaiting(null);
        setReviewText(null);
        setSourceLang(null);
        setReviewTranslated(false);
        detectedLangRef.current = "en";
        setAudioMediaUrl(null);
        audioMediaUrlRef.current = null;
        await sleep(100);
        await receive({
          kind: "text",
          text: "No worries — let's take another pass. Type it again or send a fresh voice note. 🎙️",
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
      if (key === "translate") { void translateReview(); return; }
      if (key === "retry") {
        setAwaiting(null);
        setReviewText(null);
        setSourceLang(null);
        setReviewTranslated(false);
        detectedLangRef.current = "en";
        setAudioMediaUrl(null);
        audioMediaUrlRef.current = null;
        await sleep(100);
        await receive({
          kind: "text",
          text: "No worries — let's take another pass. Type it again or send a fresh voice note. 🎙️",
        }, 350);
        setAwaiting("review");
        return;
      }
      setAwaiting(null);
      await submitAndComplete();
      return;
    }
  }, [awaiting, handleRating, receive, submitAndComplete, translateReview]);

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
      setSourceLang(null);
      setReviewTranslated(false);
      detectedLangRef.current = "en";
      await showPreview(text, null);
    }
  }, [input, awaiting, recording, busy, draft, push, markRead, handleRating, showPreview]);

  /* ---------- derived ---------- */
  const canSend = (awaiting === "rating" || awaiting === "review") && !recording && !busy;
  /* Typing takes priority over recording: the action button becomes Send the
     moment there is text, and flips back to the mic as soon as it is cleared. */
  const typingSend = input.trim().length > 0;
  const mainActionDisabled = busy || (!recording && !draft && !canSend);
  const stepLabel = notice
    ? notice
    : awaiting === "rating" ? "Tap a rating below 👇"
    : awaiting === "review" ? "Tap 🎤 to record, or type your review"
    : awaiting === "preview" ? "Add photos, retry, or post your review"
    : awaiting === "post" ? "Post your review when you're ready"
    : busy ? "Publishing your review…" : "…";

  /* =====================================================================
     RENDER
     ===================================================================== */
  /* ---------- shared surfaces ---------- */

  const wallpaper = {
    backgroundColor: "#F0EEE6",
    backgroundImage: "url(/images/wa-wallpaper.svg)",
    backgroundRepeat: "repeat",
    backgroundSize: "320px 320px",
  } as const;

  const encryptionNotice = (
    <div className="w-full max-w-[520px] mx-auto rounded-xl px-3.5 py-3 flex items-start gap-2.5" style={{ background: "#FFF6D8", boxShadow: "0 1px 2px rgba(0,0,0,.05)" }}>
      <svg className="shrink-0 mt-[1px]" width="14" height="14" viewBox="0 0 24 24" fill="#7A6A3F"><path d="M12 1a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V11a2 2 0 0 0-2-2h-1V6a5 5 0 0 0-5-5zm-3 5a3 3 0 0 1 6 0v3H9V6z" /></svg>
      <span className="text-[#544B36]" style={{ fontSize: 12.5, lineHeight: "18px" }}>
        Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them. <span className="underline underline-offset-2">Learn more</span>
      </span>
    </div>
  );

  const messagesArea = (
    <div ref={chatRef} className="relative flex-1 overflow-y-auto wa-chat-scroll" style={{ ...wallpaper, padding: "18px 4% 56px" }}>
      {/* Fluid column: on wide screens the chat uses the full panel (messages
          hug the sides like WhatsApp) instead of floating in a centred strip. */}
      <div className="w-full min-h-full flex flex-col">
        {encryptionNotice}
        <div className="mt-auto pt-5">
          <DayStamp label="TODAY" />
          <div className="mt-3 space-y-2.5">
            {messages.map((m) => <Bubble key={m.id} m={m} disabled={busy} awaiting={awaiting} onChip={onChip} />)}
            {typing && <TypingBubble />}
          </div>
        </div>
      </div>
      {banner && (
        <div className="absolute left-3 right-3 top-3 z-20 rounded-2xl px-3.5 py-3 flex gap-3 items-start"
          style={{ background: "#fff", boxShadow: "0 10px 30px rgba(0,0,0,.18)", animation: "waNote .35s cubic-bezier(.2,.8,.3,1)" }}>
          <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: "#128C7E" }}>
            <Image src="/images/logo.svg" alt="" width={20} height={9} style={{ filter: "brightness(0) invert(1)" }} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex justify-between gap-3"><span style={{ fontSize: 13, fontWeight: 600, color: "#111b21" }}>headout</span><span style={{ fontSize: 11, color: "#667781" }}>now</span></div>
            <div style={{ fontSize: 12.5, color: "#3b4a54", lineHeight: "18px" }}>Hi there! 👋 How was your experience?</div>
          </div>
        </div>
      )}
    </div>
  );

  const composer = (
    <div className="relative shrink-0" style={{ background: "#F0F2F5" }}>
      {(awaiting || notice) && (
        <div className="absolute -top-9 left-0 right-0 flex justify-center pointer-events-none px-4">
          <span className="px-3 py-1 rounded-full text-center" style={{ background: "rgba(255,255,255,.94)", color: "#667781", fontSize: 11, boxShadow: "0 2px 8px rgba(0,0,0,.06)" }}>{stepLabel}</span>
        </div>
      )}
      <div className="flex items-center gap-2 px-2.5 py-2">
        {!recording && !draft && (isMobile ? (
          <button onClick={() => { if (awaiting === "preview") fileRef.current?.click(); }} aria-label="Add attachment"
            className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full" style={{ color: "#54656F", opacity: awaiting === "preview" ? 1 : 0.75 }}>
            <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          </button>
        ) : (
          <>
            <button aria-label="Emoji" className="w-8 h-8 shrink-0 flex items-center justify-center" style={{ color: "#54656F" }}>
              <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5c1.6 1.6 5.4 1.6 7 0" /><path d="M9 9.5h.1M15 9.5h.1" strokeWidth="2.4" strokeLinecap="round" /></svg>
            </button>
            <button onClick={() => { if (awaiting === "preview") fileRef.current?.click(); }} aria-label="Attach file"
              className="w-8 h-8 shrink-0 flex items-center justify-center" style={{ color: "#54656F", opacity: awaiting === "preview" ? 1 : 0.65 }}>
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
            placeholder={awaiting === "review" ? "Type your review" : canSend ? "Message" : "…"}
            className="flex-1 min-w-0 px-4 rounded-full text-[#111b21] placeholder-[#8696a0] outline-none"
            style={{ background: "#fff", height: 44, fontSize: 14 }}
          />
        )}

        {isMobile && !recording && !draft && (
          <button onClick={() => { if (awaiting === "preview") fileRef.current?.click(); }} aria-label="Camera"
            className="w-9 h-9 shrink-0 flex items-center justify-center" style={{ color: "#54656F", opacity: awaiting === "preview" ? 1 : 0.75 }}>
            <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M3 8a2 2 0 0 1 2-2h2l1.5-2h7L17 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="3.5" /></svg>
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
          className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95"
          style={{ background: "#128C7E", opacity: recording || draft || canSend ? 1 : 0.55 }}
          aria-label={recording ? "Stop recording" : draft ? "Send voice note" : awaiting === "review" && !typingSend ? "Record voice note" : "Send"}
        >
          {recording ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="#fff"><path d="M6 6h12v12H6z" /></svg>
          ) : draft ? (
            <svg width="19" height="19" viewBox="0 0 24 24" fill="#fff"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z" /></svg>
          ) : awaiting === "review" && !typingSend ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="#fff"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z" /></svg>
          ) : (
            <svg width="19" height="19" viewBox="0 0 24 24" fill="#fff"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z" /></svg>
          )}
        </button>
      </div>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void onFile(e)} />
    </div>
  );

  const avatar = (
    <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: "#F2E3C6" }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="#8A6D3B"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></svg>
    </div>
  );

  const chatTitle = (
    <div className="flex items-center gap-1 min-w-0">
      <span className="text-[#1F2C34] truncate" style={{ fontSize: 15, fontWeight: 600 }}>headout</span>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="#53BDEB"><path d="M12 2l2.4 2.4 3.4-.5.5 3.4L21 9.7l-1.6 3 1.6 3-2.7 2.4-.5 3.4-3.4-.5L12 22l-2.4-2.4-3.4.5-.5-3.4L3 14.3l1.6-3L3 8.3l2.7-2.4.5-3.4 3.4.5L12 2zm-1.2 13.3l5-5-1.4-1.4-3.6 3.6-1.6-1.6L7.8 12l3 3.3z" /></svg>
    </div>
  );

  const statusLine = <div className="text-[#667781]" style={{ fontSize: 11.5 }}>{typing ? "typing…" : "online"}</div>;

  /* ---------- phone: the device itself is the frame ---------- */
  if (isMobile) {
    return (
      <div className="relative flex flex-col w-screen h-[100dvh] overflow-hidden bg-[#F7F5F0]">
        <div className="shrink-0 flex items-center gap-2.5 px-3 py-2.5" style={{ background: "#F7F5F0", borderBottom: "1px solid #E7E3D9" }}>
          <button aria-label="Back" className="w-10 h-10 rounded-full flex items-center justify-center bg-white shadow-sm shrink-0" style={{ color: "#1F2C34" }}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          {avatar}
          <div className="min-w-0 flex-1">{chatTitle}{statusLine}</div>
          <button aria-label="Video call" className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center shrink-0" style={{ color: "#1F2C34" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><rect x="2" y="6" width="14" height="12" rx="3" /><path d="M16 10l6-3v10l-6-3z" /></svg>
          </button>
          <button aria-label="Call" className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center shrink-0" style={{ color: "#1F2C34" }}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M6 2l3 5-2 2a13 13 0 0 0 8 8l2-2 5 3-1 5a2 2 0 0 1-2 2A19 19 0 0 1 1 5a2 2 0 0 1 2-2z" /></svg>
          </button>
        </div>
        {messagesArea}
        {composer}
        {phase === "splash" && <Splash />}
      </div>
    );
  }

  /* ---------- desktop: WhatsApp Web two-pane layout ---------- */
  return (
    <div className="relative w-screen h-[100dvh] flex overflow-hidden bg-white">
      <aside className="hidden md:flex w-[32%] max-w-[430px] min-w-[300px] shrink-0 flex-col border-r border-[#E4E6EB] bg-white">
        <div className="h-14 shrink-0 flex items-center justify-between px-4" style={{ color: "#54656F" }}>
          <div className="flex items-center gap-5">
            <button aria-label="Communities"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-5 6-5s6 1.7 6 5" /><circle cx="18" cy="9" r="2" /><path d="M16 15c3 0 5 1.5 5 4" /></svg></button>
            <button aria-label="Status"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /></svg></button>
            <button aria-label="Chats"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.5 2 2 6.1 2 11.2c0 1.9.7 3.6 1.9 5.1L2 22l5.9-1.7a9.8 9.8 0 0 0 4.1.9h.1c5.4 0 9.9-4.1 9.9-9.2S17.4 2 12 2z" /></svg></button>
          </div>
          <div className="flex items-center gap-5">
            <button aria-label="New chat"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 5h16v12H8l-4 3z" /><path d="M9 10h6M12 7v6" /></svg></button>
            <button aria-label="Menu"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg></button>
          </div>
        </div>
        <div className="px-3 pb-3">
          <div className="flex items-center gap-2 rounded-lg px-3 h-9" style={{ background: "#F0F2F5", color: "#8696a0" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></svg>
            <span style={{ fontSize: 13 }}>Search or start new chat</span>
            <svg className="ml-auto" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M4 12h16M4 17h10" /></svg>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          <div className="flex items-start gap-3 px-3 py-3" style={{ background: "#F0F2F5" }}>
            {avatar}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate" style={{ fontSize: 14.5, fontWeight: 600, color: "#111b21" }}>headout</span>
                <span style={{ fontSize: 11, color: "#667781" }}>now</span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <span className="truncate" style={{ fontSize: 12.5, color: "#667781" }}>{messages.length ? messages[messages.length - 1].text ?? "Tap to continue" : "Hi there! 👋 How was your experience?"}</span>
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: "#128C7E" }} />
              </div>
            </div>
          </div>
        </div>
        <div className="shrink-0 px-4 py-4 border-t border-[#E9ECEF] flex items-start gap-2" style={{ color: "#667781", fontSize: 11.5, lineHeight: "17px" }}>
          <svg className="shrink-0 mt-0.5" width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V11a2 2 0 0 0-2-2h-1V6a5 5 0 0 0-5-5z" /></svg>
          <span>Your personal messages are <span style={{ color: "#128C7E" }}>end-to-end encrypted</span></span>
        </div>
      </aside>

      <main className="relative flex-1 min-w-0 flex flex-col">
        <div className="h-14 shrink-0 flex items-center gap-3 px-5 border-b border-[#E4E6EB] bg-white">
          {avatar}
          <div className="min-w-0">{chatTitle}{statusLine}</div>
          <div className="ml-auto flex items-center gap-5" style={{ color: "#54656F" }}>
            <button aria-label="Search"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></svg></button>
            <button aria-label="Menu"><svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg></button>
          </div>
        </div>
        {messagesArea}
        {composer}
      </main>

      {phase === "splash" && <Splash />}
    </div>
  );
}

/* =====================================================================
   CHAT PIECES
   ===================================================================== */

function Splash() {
  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center px-10 text-center"
      style={{ backgroundColor: "#F0EEE6", backgroundImage: "url(/images/wa-wallpaper.svg)", backgroundSize: "320px 320px" }}>
      <div className="w-full max-w-[340px] rounded-3xl px-7 py-9 bg-white" style={{ boxShadow: "0 18px 50px rgba(31,44,52,.12)" }}>
        <div className="w-[88px] h-[88px] rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse" style={{ background: "#128C7E" }}>
          <Image src="/images/logo.svg" alt="headout" width={58} height={19} style={{ filter: "brightness(0) invert(1)" }} />
        </div>
        <div className="text-[#1F2C34]" style={{ fontSize: 15, fontWeight: 600, lineHeight: "22px" }}>Edge NYC — WhatsApp review experience</div>
        <div className="mt-2 text-[#667781]" style={{ fontSize: 12.5 }}>Preparing your conversation…</div>
        <div className="mt-7 h-1 w-full overflow-hidden rounded-full" style={{ background: "#E8ECEA" }}>
          <div className="h-full w-1/2 rounded-full" style={{ background: "#128C7E", animation: "waSplash 1.2s ease forwards" }} />
        </div>
      </div>
    </div>
  );
}

function DayStamp({ label }: { label: string }) {
  return (
    <div className="flex justify-center">
      <span className="px-3.5 py-1.5 rounded-full" style={{ background: "rgba(255,255,255,.94)", fontSize: 11.5, fontWeight: 500, color: "#667781", boxShadow: "0 1px 2px rgba(0,0,0,.05)" }}>{label}</span>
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

  return (
    <div className={`flex ${isIn ? "justify-start" : "justify-end"}`}>
      <div
        className="rounded-[10px] px-2.5 py-1.5"
        style={{
          maxWidth: "min(78%, 720px)",
          background: isIn ? "#FFFFFF" : "#D9FDD3",
          color: "#111B21",
          borderBottomRightRadius: isIn ? 10 : 2,
          borderBottomLeftRadius: isIn ? 2 : 10,
          boxShadow: "0 1px 1px rgba(0,0,0,.08)",
        }}
      >
        {m.kind === "text" && <div className="whitespace-pre-wrap" style={{ fontSize: 14, lineHeight: "20px" }}>{m.text}</div>}

        {m.kind === "chips" && (
          <>
            <div className="whitespace-pre-wrap" style={{ fontSize: 14, lineHeight: "20px" }}>{m.text}</div>
            <div className="mt-2.5 space-y-1.5">
              {m.options?.map((o) =>
                m.awaitKey === "view" ? (
                  <Link key={o.key} href="/experience?newReview=1"
                    className="block rounded-full px-4 py-2 text-center font-medium transition-colors hover:brightness-95"
                    style={{ background: "#128C7E", color: "#fff", fontSize: 13.5 }}>{o.label} →</Link>
                ) : (
                  <button key={o.key} onClick={() => void onChip(m.awaitKey, o.key)} disabled={!interactive}
                    className="w-full rounded-full px-3 py-2 text-center font-medium transition-all"
                    style={{ background: interactive ? "#FFFFFF" : "#F4F7F5", color: "#128C7E", fontSize: 13.5, border: "1px solid #CFE3D8", opacity: interactive ? 1 : 0.55, cursor: interactive ? "pointer" : "default" }}>
                    {o.label}
                  </button>
                )
              )}
            </div>
            {m.footer && <div className="mt-2 text-right" style={{ fontSize: 11, color: "#667781" }}>{m.footer}</div>}
          </>
        )}

        {m.kind === "audio" && (
          <div className="flex items-center gap-2.5 pr-10 py-0.5" style={{ minWidth: 210 }}>
            <button
              onClick={() => { const a = audioRef.current; if (!a) return; if (playing) { a.pause(); setPlaying(false); } else { void a.play(); setPlaying(true); } }}
              className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ background: "#128C7E" }} aria-label="Play voice note">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="#fff">{playing ? <path d="M6 5h4v14H6zM14 5h4v14h-4z" /> : <path d="M7 5l12 7-12 7z" />}</svg>
            </button>
            <div className="flex items-end gap-[2px] h-5">
              {[3, 7, 11, 16, 12, 8, 14, 18, 10, 6, 13, 9, 5, 15, 11, 7].map((h, i) => (
                <span key={i} className="w-[2.5px] rounded-full" style={{ height: h, background: playing ? "#128C7E" : "#7FA69B" }} />
              ))}
            </div>
            <span style={{ fontSize: 10.5, color: "#54656F" }}>{m.audioDuration ?? 0}s</span>
            <audio ref={audioRef} src={m.audioUrl} onEnded={() => setPlaying(false)} className="hidden" />
          </div>
        )}

        {m.kind === "image" && m.imageUrl && (
          <div className="rounded-lg overflow-hidden" style={{ maxWidth: 260 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.imageUrl} alt="Shared review photo" style={{ width: 260, height: 180, objectFit: "cover", display: "block" }} />
          </div>
        )}

        <div className="flex items-center justify-end gap-1 mt-0.5" style={{ fontSize: 10.5, color: "#667781" }}>
          {m.time}
          {!isIn && (
            <svg width="16" height="11" viewBox="0 0 16 11" fill={m.status === "read" ? "#53BDEB" : "#8696a0"}>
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
      <div className="rounded-[10px] px-3 py-2.5 shadow-sm flex items-center gap-1" style={{ background: "#fff", borderBottomLeftRadius: 2 }}>
        {[0, 1, 2].map((i) => (
          <span key={i} className="w-2 h-2 rounded-full" style={{ background: "#8696a0", animation: `waDot 1.2s ${i * 0.2}s infinite ease-in-out` }} />
        ))}
      </div>
    </div>
  );
}
