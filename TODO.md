# TODO — WhatsApp Review Demo fixes (start tomorrow)

> Do not start any item without explicit permission.
> Demo flow currently verified end-to-end: greeting → rating (5/4/More + sheet) → review (voice/typed) → photos → thank-you → CTA → review live on Edge clone.

## 1. Fix the recording text overflow (BUG)
- **Problem:** While the guest is speaking (recording state), the live transcript text doesn't wrap or auto-layout — it runs on one line, escapes the phone frame, and continues typing behind the frame.
- **Fix:**
  - Contain the transcript inside the recording pill (`overflow-hidden`, `truncate` or 1–2 line clamp, `word-break`).
  - Keep the recording UI intuitive while speaking: red dot + timer + live text that grows gracefully (2-line max with ellipsis), never overflowing the bubble/frame.
  - Test with long dictation (100+ chars) at 390px width.

## 2. After a voice note: transcript + 3 options
- **Flow after the guest stops speaking and transcript is produced:**
  1. Headout bubble shows the transcript: "Here's what we heard 🎙️: …"
  2. Below it, three tappable options (in this order):
     - **Retry** → discard current audio/transcript, record again
     - **End** → finish the flow (publish review as-is)
     - **Add photos** → proceed to the photo step (can add more photos)
- **Notes:** Retry must clear the stored `reviewText` and audio; "Add photos" should allow multiple photos if we support it (see #4).

## 3. Photos must appear on the review card (Edge clone)
- **Problem:** Photos the guest attaches in the WhatsApp demo are not visible on the review card on the clone website.
- **Work:**
  - Design where attached photos live in the review card (thumbnail row under the review text, matching live Headout style if possible).
  - Click a thumbnail → open full image (lightbox/expand).
  - Persist images so they survive refresh and deployment.

## 4. Audio inside the review card (Edge clone)
- **Behavior:**
  - Typed review → text only on the card.
  - Spoken review → transcript text on the card **plus an audio player**: play button, seek bar, waveform (design/mockup to be provided by Sahil — wait for it before building).
  - Clicking play must actually play the recorded voice note.
- **Depends on:** media storage solution (#5).

## 5. Media storage + live database (rethink storage)
- **Current:** flat-file `src/data/reviews.json` on localhost; audio/images are session-only blob URLs (lost on refresh).
- **Need:** a live database so reviews + media (audio files, photos) persist and work after deploying to Vercel.
- **Candidate stack (discussed, decide tomorrow):**
  - Reviews/metadata: **Turso** (hosted SQLite, free tier) — keeps the flat-file spirit
  - Media blobs: **Cloudflare R2** (10 GB free) or Supabase Storage — Meta-style re-hosting
  - Keep the existing `/api/reviews` interface; swap the store behind it (`src/lib/store.ts`), local dev keeps the file store.
- **Also:** upload endpoint for audio/images (accept blob → store → return permanent URL).

## 6. Parking lot (not urgent)
- "Most relevant" review sorting parity check vs live site.
- Vercel deploy once storage is swapped (webhook-free demo still works serverless).
- Portfolio app icon → `/whatsapp` entry link.
- Optional: multiple-photos support in one go (currently one at a time).
