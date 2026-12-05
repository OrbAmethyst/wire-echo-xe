import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { translateToEnglish } from "@/lib/translate";

/* On-demand fallback used by the clone page for older reviews that were saved
   before English translations were precomputed. New reviews already carry
   textEnglish, so the card usually switches instantly without this call. */

export async function POST(request: Request) {
  if (!rateLimit(request, "translate", 20)) {
    return NextResponse.json({ error: "Too many translations — try again shortly" }, { status: 429 });
  }
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "GROQ_API_KEY not configured" }, { status: 501 });
  }
  try {
    const body = (await request.json()) as { text?: unknown };
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text || text.length > 2000) {
      return NextResponse.json({ error: "text required (1–2000 chars)" }, { status: 400 });
    }
    const out = await translateToEnglish(text);
    if (!out) return NextResponse.json({ error: "translation unavailable" }, { status: 502 });
    return NextResponse.json({ text: out });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
