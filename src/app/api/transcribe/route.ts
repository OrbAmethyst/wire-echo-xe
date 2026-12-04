import { NextResponse } from "next/server";

/* Voice-note transcription via Groq (whisper-large-v3) — free-tier friendly.
   Only called when the browser's built-in Web Speech API produced no text.
   Without GROQ_API_KEY this returns 501 and the demo falls back to typing. */

export async function POST(request: Request) {
  const key = process.env.GROQ_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "GROQ_API_KEY not configured" }, { status: 501 });
  }
  try {
    const blob = await request.blob();
    if (!blob.size) return NextResponse.json({ error: "empty audio" }, { status: 400 });

    const fd = new FormData();
    fd.append("file", blob, "voice-note.webm");
    fd.append("model", "whisper-large-v3");
    fd.append("response_format", "json");

    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: fd,
    });
    if (!res.ok) {
      return NextResponse.json({ error: `Groq error ${res.status}` }, { status: 502 });
    }
    const data = (await res.json()) as { text?: string };
    return NextResponse.json({ text: data.text ?? "" });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
