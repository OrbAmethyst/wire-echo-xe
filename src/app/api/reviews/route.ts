import { NextResponse } from "next/server";
import { readReviews, writeReviews } from "@/lib/store";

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
  media?: Array<{ type: "image" | "audio"; url: string }>;
}

export async function GET() {
  const reviews = await readReviews();
  return NextResponse.json({ reviews });
}

/* Upsert — mirrors WIRE's dbService.saveReview: merge non-null fields into an
   existing review for the same bookingId, otherwise prepend a new one. */
export async function POST(request: Request) {
  try {
    const patch = (await request.json()) as Partial<ReviewRecord>;
    if (!patch.bookingId && !patch.id) {
      return NextResponse.json({ error: "bookingId or id required" }, { status: 400 });
    }
    const list = await readReviews();
    const idx = list.findIndex(
      (r) => (patch.bookingId && r.bookingId === patch.bookingId) || (patch.id && r.id === patch.id)
    );

    if (idx >= 0) {
      const merged = { ...list[idx] };
      for (const [k, v] of Object.entries(patch)) {
        if (v !== null && v !== undefined && v !== "") {
          (merged as Record<string, unknown>)[k] = v;
        }
      }
      if (patch.media?.length) {
        const seen = new Set((merged.media ?? []).map((m) => m.url));
        merged.media = [...(merged.media ?? []), ...patch.media.filter((m) => !seen.has(m.url))];
      }
      list[idx] = merged;
    } else {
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
        language: patch.language ?? "en",
        media: patch.media ?? [],
      };
      list.unshift(record); // newest first — shows up in the carousel on refresh
    }

    await writeReviews(list);
    return NextResponse.json({ ok: true, count: list.length });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
