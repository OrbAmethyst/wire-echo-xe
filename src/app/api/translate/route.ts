import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";

/* Translate review text to English with a Groq chat model.
   This translates the transcription only — never the audio — so the guest can
   keep their original-language transcript or post an English version. */

export async function POST(request: Request) {
  if (!rateLimit(request, "translate", 20)) {
    return NextResponse.json({ error: "Too many translations — try again shortly" }, { status: 429 });
  }
  const key = process.env.GROQ_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "GROQ_API_KEY not configured" }, { status: 501 });
  }
  try {
    const body = (await request.json()) as { text?: unknown };
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text || text.length > 2000) {
      return NextResponse.json({ error: "text required (1–2000 chars)" }, { status: 400 });
    }

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        max_tokens: 1024,
        messages: [
          {
            role: "system",
            content: "You are a professional translator. Translate the user's message into natural, faithful English. Preserve names, places, tone and meaning. Output only the translated text — no quotes, labels or commentary.",
          },
          { role: "user", content: text },
        ],
      }),
    });
    if (!res.ok) {
      return NextResponse.json({ error: `Groq error ${res.status}` }, { status: 502 });
    }
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const out = data.choices?.[0]?.message?.content?.trim() ?? "";
    if (!out) return NextResponse.json({ error: "empty translation" }, { status: 502 });
    return NextResponse.json({ text: out });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
