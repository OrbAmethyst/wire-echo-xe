import { NextResponse } from "next/server";
import { isEnglishLanguage } from "@/lib/language";
import { rateLimit } from "@/lib/rate-limit";
import { readReviews, upsertReview, writeReviews } from "@/lib/store";
import { translateToEnglish } from "@/lib/translate";

export interface ReviewRecord {
  id: string;
  channel: string;              // "seed" | "whatsapp"
  bookingId: string | null;     // WhatsApp phone number (waId)
  name: string;
  type: string;
  rating: number | null;
  avatar: string | null;
  initial: string;
  text: string | null;
  link: string | null;
  date: string;
  daysAgo: number;
  createdAt: string | null;
  sentiment?: string | null;
  language?: string | null;
  /* Precomputed English translation of `text` for non-English reviews. */
  textEnglish?: string | null;
  media?: Array<{ type: "image" | "audio"; url: string }>;
}

export async function GET() {
  const reviews = await readReviews();
  return NextResponse.json({ reviews });
}

/* Upsert — mirrors WIRE's dbService.saveReview: merge non-null fields into an
   existing review for the same bookingId, otherwise prepend a new one. */
export async function POST(request: Request) {
  if (!rateLimit(request, "reviews", 10)) {
    return NextResponse.json({ error: "Too many reviews — try again shortly" }, { status: 429 });
  }
  try {
    const patch = (await request.json()) as Partial<ReviewRecord>;
    if (!patch.bookingId && !patch.id) {
      return NextResponse.json({ error: "bookingId or id required" }, { status: 400 });
    }

    /* The write endpoint is public — keep payloads small and well-shaped. */
    const tooLong = (value: unknown, max: number) => typeof value === "string" && value.length > max;
    if (
      tooLong(patch.bookingId, 120) || tooLong(patch.id, 120) ||
      tooLong(patch.name, 80) || tooLong(patch.initial, 2) ||
      tooLong(patch.type, 40) || tooLong(patch.channel, 20) ||
      tooLong(patch.text, 2000) || tooLong(patch.date, 40) ||
      tooLong(patch.language, 20) || tooLong(patch.textEnglish, 4000) ||
      tooLong(patch.sentiment, 40) ||
      tooLong(patch.link, 2048) || tooLong(patch.avatar, 2048)
    ) {
      return NextResponse.json({ error: "A field is too long" }, { status: 400 });
    }
    if (patch.rating != null && (!Number.isInteger(patch.rating) || patch.rating < 1 || patch.rating > 5)) {
      return NextResponse.json({ error: "Rating must be between 1 and 5" }, { status: 400 });
    }
    if (patch.media != null) {
      if (
        !Array.isArray(patch.media) || patch.media.length > 4 ||
        patch.media.some(
          (m) => !m || (m.type !== "image" && m.type !== "audio") ||
            typeof m.url !== "string" || m.url.length > 2048 ||
            !/^https?:\/\//.test(m.url)
        )
      ) {
        return NextResponse.json({ error: "Invalid media — max 4 image/audio URLs" }, { status: 400 });
      }
    }
    const language = patch.language ?? "en";
    /* Precompute the English version once, at publish time, so the clone card
       can switch instantly. Fail open: a failed translation never blocks the
       original-language review from being saved. */
    let textEnglish = typeof patch.textEnglish === "string" && patch.textEnglish.trim()
      ? patch.textEnglish.trim()
      : null;
    if (!textEnglish && patch.text?.trim() && !isEnglishLanguage(language)) {
      textEnglish = (await translateToEnglish(patch.text)) || null;
    }

    const record: ReviewRecord = {
      id: patch.id ?? `wa-${patch.bookingId}-${Date.now()}`,
      channel: patch.channel ?? "whatsapp",
      bookingId: patch.bookingId ?? null,
      name: patch.name ?? patch.bookingId ?? "Guest",
      type: patch.type ?? "Solo",
      rating: patch.rating ?? null,
      avatar: patch.avatar ?? null,
      initial: (patch.initial ?? (patch.name ?? "G"))[0]?.toUpperCase(),
      text: patch.text ?? null,
      link: patch.link ?? "Read more",
      date: patch.date ?? "Just now",
      daysAgo: patch.daysAgo ?? 0,
      createdAt: patch.createdAt ?? new Date().toISOString(),
      sentiment: patch.sentiment ?? null,
      language,
      textEnglish,
      media: patch.media ?? [],
    };

    /* The app always sends an id — a single upsert avoids a full read + table
       rewrite on every submission. */
    if (patch.id) {
      await upsertReview(record);
      return NextResponse.json({ ok: true, count: 1 });
    }

    const list = await readReviews();
    const idx = list.findIndex((r) => r.bookingId && r.bookingId === patch.bookingId);
    if (idx >= 0) {
      const merged = { ...list[idx] };
      for (const [k, v] of Object.entries(patch)) {
        if (v !== null && v !== undefined && v !== "") {
          (merged as Record<string, unknown>)[k] = v;
        }
      }
      if (textEnglish) merged.textEnglish = textEnglish;
      if (patch.media?.length) {
        const seen = new Set((merged.media ?? []).map((m) => m.url));
        merged.media = [...(merged.media ?? []), ...patch.media.filter((m) => !seen.has(m.url))];
      }
      list[idx] = merged;
    } else {
      list.unshift(record); // newest first — shows up in the carousel on refresh
    }

    await writeReviews(list);
    return NextResponse.json({ ok: true, count: list.length });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
