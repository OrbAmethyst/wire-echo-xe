/* Translate a review transcript into English with a Groq chat model.
   Text-only on purpose: the recorded audio is never re-processed or translated.
   Returns "" on any failure so callers can fail open and keep the original
   language review instead of losing it. */

export async function translateToEnglish(text: string): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  const source = text.trim();
  if (!key || !source) return "";
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        max_tokens: 1024,
        messages: [
          {
            role: "system",
            content: "You are a professional translator. Translate the user's message into natural, faithful English. Preserve names, places, tone and meaning. Output only the translated text — no quotes, labels or commentary.",
          },
          { role: "user", content: source },
        ],
      }),
    });
    if (!res.ok) return "";
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return data.choices?.[0]?.message?.content?.trim() ?? "";
  } catch {
    return "";
  }
}
