import { NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { rateLimit } from "@/lib/rate-limit";

/* Mumbai is also the closest function region to the ap-southeast-2 bucket. */
export const preferredRegion = "bom1";

/* Server-side S3 upload — keys never reach the browser.
   Accepts a raw Blob (audio/* or image/*) via POST with ?type=audio|image.
   Returns a permanent public URL stored in the review's media[]. */

const REGION = process.env.AWS_REGION!;
const BUCKET = process.env.AWS_S3_BUCKET!;
const MAX_BYTES = 5 * 1024 * 1024;

/* Only formats browsers can display and Groq can transcribe. In particular,
   this blocks SVG/HTML uploads that could be served from the bucket domain. */
const ALLOWED_TYPES = new Set([
  "image/jpeg", "image/png", "image/webp", "image/gif", "image/avif",
  "audio/webm", "audio/mp4", "audio/mpeg", "audio/ogg", "audio/wav",
]);

const s3 = new S3Client({
  region: REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

function extOf(contentType: string): string {
  if (contentType === "image/jpeg") return "jpg";
  if (contentType === "image/png") return "png";
  if (contentType === "image/webp") return "webp";
  if (contentType === "image/gif") return "gif";
  if (contentType === "image/avif") return "avif";
  if (contentType.startsWith("audio/mp4")) return "m4a";
  if (contentType === "audio/mpeg") return "mp3";
  if (contentType === "audio/ogg") return "ogg";
  if (contentType === "audio/wav") return "wav";
  if (contentType === "audio/webm") return "webm";
  /* Anything else was rejected by ALLOWED_TYPES above. */
  return "bin";
}

export async function POST(request: Request) {
  if (!rateLimit(request, "upload", 8)) {
    return NextResponse.json({ error: "Too many uploads — try again shortly" }, { status: 429 });
  }

  try {
    const url = new URL(request.url);
    const type = (url.searchParams.get("type") ?? "file").toLowerCase();
    if (type !== "image" && type !== "audio") {
      return NextResponse.json({ error: "type must be image or audio" }, { status: 400 });
    }

    const contentType = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!ALLOWED_TYPES.has(contentType)) {
      return NextResponse.json({ error: "Unsupported file type" }, { status: 415 });
    }

    const blob = await request.blob();
    if (!blob.size) return NextResponse.json({ error: "empty file" }, { status: 400 });
    if (blob.size > MAX_BYTES) {
      return NextResponse.json({ error: "File too large (5 MB max)" }, { status: 413 });
    }

    const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const rand = Math.random().toString(36).slice(2, 8);
    const key = `${type === "audio" ? "AUDIO" : "IMAGE"}-${ts}-${rand}.${extOf(contentType)}`;

    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        Body: Buffer.from(await blob.arrayBuffer()),
        ContentType: contentType,
      })
    );

    const publicUrl = `https://${BUCKET}.s3.${REGION}.amazonaws.com/${key}`;
    return NextResponse.json({ url: publicUrl, key });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
