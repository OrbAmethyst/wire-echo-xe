import { createClient, type Client } from "@libsql/client";
import { promises as fs } from "fs";
import path from "path";
import type { ReviewRecord } from "@/app/api/reviews/route";

/* Storage adapter for the reviews API.
   - If TURSO_DATABASE_URL + TURSO_AUTH_TOKEN are set, use Turso (libSQL).
   - Otherwise fall back to the flat file (local dev / no-creds setup).
   The interface matches the original readReviews/writeReviews so route.ts
   does not need to change. */

const FILE = path.join(process.cwd(), "src", "data", "reviews.json");

function tursoConfig(): { url: string; authToken: string } | null {
  const url = process.env.TURSO_DATABASE_URL;
  const token = process.env.TURSO_AUTH_TOKEN;
  if (!url || !token) return null;
  return { url, authToken: token };
}

/* A fresh client per request avoids a long-lived libSQL session being pinned
   to a stale replica on reused serverless instances. Client construction is
   cheap — no network happens until the first query. */
/* The schema check used to run on every read (two extra Turso round trips).
   Cache it per function instance; a failed SELECT re-initialises it. */
let schemaReady = false;
function getClient(): Client | null {
  const cfg = tursoConfig();
  if (!cfg) return null;
  /* Be explicit even when called from a Server Component: Next patches fetch
     with a default cache, and a cached SQL response would freeze the feed. */
  const uncachedFetch: typeof fetch = (input, init) =>
    fetch(input, { ...init, cache: "no-store" });
  return createClient({ ...cfg, fetch: uncachedFetch });
}

const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  channel TEXT,
  bookingId TEXT,
  name TEXT NOT NULL DEFAULT 'Guest',
  type TEXT,
  rating INTEGER,
  avatar TEXT,
  initial TEXT,
  text TEXT,
  link TEXT,
  date TEXT,
  daysAgo INTEGER DEFAULT 0,
  createdAt TEXT,
  sentiment TEXT,
  language TEXT,
  textEnglish TEXT,
  media TEXT
)`;

async function ensureSchema(c: Client) {
  await c.execute(CREATE_TABLE);
  /* CREATE TABLE IF NOT EXISTS won't add columns to an existing table, so
     migrate the pre-translation schema in place. */
  try {
    await c.execute("ALTER TABLE reviews ADD COLUMN textEnglish TEXT");
  } catch { /* column already exists */ }
}

function rowToRecord(row: Record<string, unknown>): ReviewRecord {
  let media: ReviewRecord["media"];
  try {
    media = row.media ? (JSON.parse(String(row.media)) as ReviewRecord["media"]) : [];
  } catch {
    media = [];
  }
  return {
    id: String(row.id),
    channel: String(row.channel ?? "whatsapp"),
    bookingId: row.bookingId == null ? null : String(row.bookingId),
    name: String(row.name ?? "Guest"),
    type: String(row.type ?? "Solo"),
    rating: row.rating == null ? null : Number(row.rating),
    avatar: row.avatar == null ? null : String(row.avatar),
    initial: String(row.initial ?? "G"),
    text: row.text == null ? null : String(row.text),
    link: row.link == null ? null : String(row.link),
    date: String(row.date ?? "Just now"),
    daysAgo: Number(row.daysAgo ?? 0),
    createdAt: row.createdAt == null ? null : String(row.createdAt),
    sentiment: row.sentiment == null ? null : String(row.sentiment),
    language: row.language == null ? null : String(row.language),
    textEnglish: row.textEnglish == null ? null : String(row.textEnglish),
    media,
  };
}

async function readFlatFile(): Promise<ReviewRecord[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as ReviewRecord[];
  } catch {
    return [];
  }
}

function relativeDate(t: number): string {
  const mins = Math.floor((Date.now() - t) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 14) return "1 week ago";
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
  return new Date(t).toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

/* Older submissions could fall back to an in-memory blob: URL when an upload
   failed. Those URLs die with the tab, so drop them on read rather than render
   a permanently broken thumbnail. */
function cleanMedia(media: ReviewRecord["media"]): ReviewRecord["media"] {
  return (media ?? []).filter(
    (m) => m && (m.type === "image" || m.type === "audio") &&
      typeof m.url === "string" && /^https?:\/\//.test(m.url)
  );
}

/* Derive the displayed date from the stored timestamp so it stays accurate
   as time passes, instead of relying on a snapshot written at submit time. */
function withRelativeDate(list: ReviewRecord[]): ReviewRecord[] {
  const now = Date.now();
  return list.map((r) => {
    const t = r.createdAt ? Date.parse(r.createdAt) : NaN;
    const media = cleanMedia(r.media);
    if (Number.isNaN(t)) return { ...r, media };
    return {
      ...r,
      media,
      daysAgo: Math.max(0, Math.floor((now - t) / 86_400_000)),
      date: relativeDate(t),
    };
  });
}

export async function readReviews(): Promise<ReviewRecord[]> {
  const c = getClient();
  if (!c) return withRelativeDate(await readFlatFile());

  if (!schemaReady) {
    await ensureSchema(c);
    const countRes = await c.execute("SELECT COUNT(*) AS n FROM reviews");
    const count = Number((countRes.rows[0] as Record<string, unknown>)?.n ?? 0);

    // One-time seed: migrate the bundled flat file into Turso on first use.
    if (count === 0) {
      const seed = await readFlatFile();
      if (seed.length) await writeReviewsToTurso(c, seed);
    }
    schemaReady = true;
  }

  const load = () => c.execute("SELECT * FROM reviews ORDER BY createdAt DESC");
  let res: Awaited<ReturnType<Client["execute"]>>;
  try {
    res = await load();
  } catch {
    // Table missing (e.g. external reset) — rebuild it once, then retry.
    schemaReady = false;
    await ensureSchema(c);
    res = await load();
  }
  return withRelativeDate(res.rows.map((r) => rowToRecord(r as Record<string, unknown>)));
}

async function writeReviewsToTurso(c: Client, list: ReviewRecord[]) {
  /* One atomic batch over HTTP instead of a stateful interactive transaction.
     Serverless instances have no long-lived socket, so batching keeps the
     write to a single round trip and avoids multi-second hangs. */
  await c.batch(
    [
      "DELETE FROM reviews",
      ...list.map((r) => ({
        sql: `INSERT INTO reviews (id, channel, bookingId, name, type, rating, avatar, initial, text, link, date, daysAgo, createdAt, sentiment, language, textEnglish, media) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        args: [
          r.id,
          r.channel,
          r.bookingId,
          r.name,
          r.type,
          r.rating,
          r.avatar,
          r.initial,
          r.text,
          r.link,
          r.date,
          r.daysAgo,
          r.createdAt,
          r.sentiment ?? null,
          r.language ?? null,
          r.textEnglish ?? null,
          JSON.stringify(r.media ?? []),
        ],
      })),
    ],
    "write"
  );
}

/* Fast path for a single submitted review: one upsert instead of reading and
   rewriting the whole table. The app always supplies a deterministic id. */
export async function upsertReview(r: ReviewRecord): Promise<void> {
  const c = getClient();
  if (!c) {
    const list = await readFlatFile();
    const idx = list.findIndex(
      (row) => row.id === r.id || (r.bookingId && row.bookingId === r.bookingId)
    );
    if (idx >= 0) list[idx] = { ...list[idx], ...r };
    else list.unshift(r);
    await fs.writeFile(FILE, JSON.stringify(list, null, 2));
    return;
  }

  if (!schemaReady) { await ensureSchema(c); schemaReady = true; }
  await c.execute({
    sql: `INSERT INTO reviews (id, channel, bookingId, name, type, rating, avatar, initial, text, link, date, daysAgo, createdAt, sentiment, language, textEnglish, media)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
          ON CONFLICT(id) DO UPDATE SET
            channel=excluded.channel, bookingId=excluded.bookingId, name=excluded.name,
            type=excluded.type, rating=excluded.rating, avatar=excluded.avatar,
            initial=excluded.initial, text=excluded.text, link=excluded.link,
            date=excluded.date, daysAgo=excluded.daysAgo, createdAt=excluded.createdAt,
            sentiment=excluded.sentiment, language=excluded.language,
            textEnglish=excluded.textEnglish, media=excluded.media`,
    args: [
      r.id,
      r.channel,
      r.bookingId,
      r.name,
      r.type,
      r.rating,
      r.avatar,
      r.initial,
      r.text,
      r.link,
      r.date,
      r.daysAgo,
      r.createdAt,
      r.sentiment ?? null,
      r.language ?? null,
      r.textEnglish ?? null,
      JSON.stringify(r.media ?? []),
    ],
  });
}

export async function writeReviews(list: ReviewRecord[]): Promise<void> {
  const c = getClient();
  if (!c) {
    await fs.writeFile(FILE, JSON.stringify(list, null, 2));
    return;
  }
  if (!schemaReady) { await ensureSchema(c); schemaReady = true; }
  await writeReviewsToTurso(c, list);
}
