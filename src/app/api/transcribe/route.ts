import { NextResponse } from "next/server";

/* Voice-note transcription via Groq (whisper-large-v3).
   English only by design: we detect the spoken language, and if it is not
   English we return a flag instead of a transliterated guess. The browser's
   recorded container is preserved (Safari MP4, Firefox OGG, Chromium WebM) so
   Whisper receives a correctly named file.

   Silence gate: Whisper notoriously hallucinates phrases like "Thank you."
   on silent or ambient-noise audio. We reject transcripts whose segments
   report high no-speech probability (or weak log-probability), plus exact
   known silence hallucinations when speech confidence is not high. */

const MAX_BYTES = 20 * 1024 * 1024;

type WhisperSegment = {
  text?: string;
  avg_logprob?: number;
  no_speech_prob?: number;
  compression_ratio?: number;
};

type WhisperResult =
  | { ok: true; text: string; language: string | null; segments: WhisperSegment[] }
  | { ok: false; status: number; detail: string };

async function runWhisper(key: string, blob: Blob, ext: string): Promise<WhisperResult> {
  const fd = new FormData();
  fd.append("file", blob, `voice-note.${ext}`);
  fd.append("model", "whisper-large-v3");
  fd.append("response_format", "verbose_json");
  fd.append("temperature", "0");

  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: fd,
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    return { ok: false, status: res.status, detail };
  }
  const data = (await res.json()) as { text?: string; language?: string; segments?: WhisperSegment[] };
  return { ok: true, text: data.text ?? "", language: data.language ?? null, segments: data.segments ?? [] };
}

function isEnglish(language: string | null | undefined): boolean {
  if (!language) return true; // no detection — keep the transcript
  const l = language.trim().toLowerCase();
  return l === "en" || l === "eng" || l === "english";
}

/* Whole-transcript phrases Whisper invents on silence / room tone. Only
   applied when the segment scores do not confidently indicate speech, so a
   genuine confident "thank you so much, great tour" etc. is untouched. */
const SILENCE_HALLUCINATIONS = new Set([
  "thank you",
  "thanks",
  "thank you so much",
  "thanks for watching",
  "thank you for watching",
  "bye",
  "bye bye",
  "goodbye",
  "the end",
  "you",
  "ok",
  "okay",
]);

function isNoSpeech(text: string, segments: WhisperSegment[]): boolean {
  /* Unicode-aware: stripping to ASCII would erase non-Latin scripts
     (Hindi, Arabic, CJK…) and misclassify clear foreign speech as silence
     before the language check ever runs. Built via RegExp because the
     project tsconfig target predates unicode property escape literals. */
  const normalized = text
    .toLowerCase()
    .replace(new RegExp("[^\\p{L}\\p{N}]+", "gu"), " ")
    .trim()
    .replace(/\s+/g, " ");
  if (!normalized) return true; // empty or punctuation only

  const scored = segments.filter(
    (s) => typeof s.no_speech_prob === "number" || typeof s.avg_logprob === "number",
  );
  if (scored.length) {
    /* Every segment thinks there was no speech, or speech was very unlikely
       and the words themselves were low-confidence. */
    if (scored.every((s) => (s.no_speech_prob ?? 0) > 0.6)) return true;
    if (scored.every((s) => (s.no_speech_prob ?? 0) > 0.15 && (s.avg_logprob ?? 0) < -0.9)) return true;

    const confident = scored.every(
      (s) => (s.no_speech_prob ?? 1) < 0.35 && (s.avg_logprob ?? 0) > -1,
    );
    if (!confident && SILENCE_HALLUCINATIONS.has(normalized)) return true;
    return false;
  }

  /* No segment scores returned — fall back to the exact-phrase list. */
  return SILENCE_HALLUCINATIONS.has(normalized);
}

function ascii(head: Uint8Array, start: number, end: number): string {
  let out = "";
  for (let i = start; i < end; i += 1) out += String.fromCharCode(head[i]);
  return out;
}

/* The request body is the only source of truth. Content-Type can be missing,
   generic or wrong on some browsers, so magic-byte sniffing is the safety net. */
async function detectExt(blob: Blob, contentType: string): Promise<string> {
  const type = contentType.split(";")[0].trim().toLowerCase();
  if (type.includes("wav")) return "wav";
  if (type.includes("ogg")) return "ogg";
  if (type.includes("mpeg") || type.includes("mp3")) return "mp3";
  if (type.includes("mp4") || type.includes("m4a") || type.includes("aac")) return "m4a";
  if (type.includes("webm")) return "webm";
  if (type.includes("flac")) return "flac";

  const head = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  if (head.length >= 4) {
    if (ascii(head, 0, 4) === "RIFF") return "wav";
    if (ascii(head, 0, 4) === "OggS") return "ogg";
    if (ascii(head, 4, 8) === "ftyp") return "m4a";
    if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return "webm";
    if (ascii(head, 0, 3) === "ID3") return "mp3";
  }
  return "webm";
}

export async function POST(request: Request) {
  const key = process.env.GROQ_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "Transcription is not configured", reason: "not_configured" }, { status: 501 });
  }

  try {
    const contentType = request.headers.get("content-type") || "";
    const blob = await request.blob();
    if (!blob.size) return NextResponse.json({ error: "Empty audio", reason: "empty_audio" }, { status: 400 });
    if (blob.size > MAX_BYTES) {
      return NextResponse.json({ error: "Voice note too long", reason: "too_large" }, { status: 413 });
    }

    const ext = await detectExt(blob, contentType);

    let result = await runWhisper(key, blob, ext);
    /* One retry for provider hiccups (429/5xx) — the take is never lost. */
    if (!result.ok && (result.status === 429 || result.status >= 500)) {
      await new Promise((r) => setTimeout(r, 700));
      result = await runWhisper(key, blob, ext);
    }

    if (!result.ok) {
      console.error("[transcribe] Groq failed", {
        status: result.status,
        ext,
        bytes: blob.size,
        contentType,
        detail: result.detail.slice(0, 400),
      });
      return NextResponse.json({ error: "Transcription unavailable", reason: "provider_error" }, { status: 502 });
    }

    if (isNoSpeech(result.text, result.segments)) {
      return NextResponse.json({ text: "", language: "en", unsupported: false, noSpeech: true });
    }

    if (!isEnglish(result.language)) {
      return NextResponse.json({
        text: "",
        language: "en",
        unsupported: true,
        detected: result.language,
      });
    }

    return NextResponse.json({ text: result.text, language: "en", unsupported: false, noSpeech: false });
  } catch (e) {
    console.error("[transcribe] failed", (e as Error).message);
    return NextResponse.json({ error: (e as Error).message, reason: "server_error" }, { status: 500 });
  }
}
