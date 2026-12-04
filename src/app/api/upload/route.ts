import { NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

/* Server-side S3 upload — keys never reach the browser.
   Accepts a raw Blob (audio/webm or image/*) via POST with ?type=audio|image.
   Returns a permanent public URL stored in the review's media[]. */

const REGION = process.env.AWS_REGION!;
const BUCKET = process.env.AWS_S3_BUCKET!;

const s3 = new S3Client({
  region: REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

function extOf(contentType: string): string {
  if (contentType.startsWith("audio/")) return "webm";
  if (contentType === "image/png") return "png";
  if (contentType === "image/webp") return "webp";
  if (contentType === "image/gif") return "gif";
  return "jpg";
}

function prefixOf(type: string): string {
  if (type === "audio") return "AUDIO";
  if (type === "image") return "IMAGE";
  return "FILE";
}

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const type = (url.searchParams.get("type") ?? "file").toLowerCase();
    const contentType = request.headers.get("content-type") ?? "application/octet-stream";
    const blob = await request.blob();
    if (!blob.size) return NextResponse.json({ error: "empty file" }, { status: 400 });

    const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const rand = Math.random().toString(36).slice(2, 8);
    const key = `${prefixOf(type)}-${ts}-${rand}.${extOf(contentType)}`;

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
