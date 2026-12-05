import { NextResponse } from "next/server";

/* Voice-note transcription via Groq (whisper-large-v3) — free-tier friendly.
   Whisper is multilingual (99 languages, incl. Hindi) and auto-detects the
   spoken language when no hint is supplied. Callers may pass
   `?language=hi` (ISO-639-1) to force a language and improve accuracy.
   Only called when the browser's built-in Web Speech API produced no usable
   text. Without GROQ_API_KEY this returns 501 and the demo falls back to typing. */

export async function POST(request: Request) {
  const key = process.env.GROQ_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "GROQ_API_KEY not configured" }, { status: 501 });
  }
  try {
    const blob = await request.blob();
    if (!blob.size) return NextResponse.json({ error: "empty audio" }, { status: 400 });

    /* Optional ISO-639-1 hint (`hi`, `en`, `es` …). Anything else means
       "auto-detect", which is Whisper's default. */
    const rawLang = new URL(request.url).searchParams.get("language") ?? "";
    const language = /^[a-z]{2,3}$/i.test(rawLang) ? rawLang.toLowerCase() : "";

    /* Keep the real container extension — Whisper sniffs by filename. */
    const type = (request.headers.get("content-type") || "audio/webm").toLowerCase();
    const ext = type.includes("wav") ? "wav"
      : type.includes("ogg") ? "ogg"
      : type.includes("mpeg") || type.includes("mp3") ? "mp3"
      : type.includes("mp4") || type.includes("m4a") ? "m4a"
      : "webm";

    const fd = new FormData();
    fd.append("file", blob, `voice-note.${ext}`);
    fd.append("model", "whisper-large-v3");
    fd.append("response_format", "verbose_json");
    fd.append("temperature", "0");
    if (language) fd.append("language", language);

    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: fd,
    });
    if (!res.ok) {
      return NextResponse.json({ error: `Groq error ${res.status}` }, { status: 502 });
    }
    const data = (await res.json()) as { text?: string; language?: string };
    return NextResponse.json({ text: data.text ?? "", language: data.language ?? language ?? null });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
