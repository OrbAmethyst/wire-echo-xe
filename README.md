# Echo

**Post-purchase reviews, collected inside a WhatsApp conversation.**

Echo is a working prototype of a review-collection flow that feels like a normal chat. A guest opens the link, answers a rating, sends a typed or voice review, adds a photo, and posts it — then lands on the live experience page with their review highlighted.

> The WhatsApp surface is a **simulation** for this portfolio. There is no WhatsApp Business API or WATI integration. Everything behind it — transcription, media upload, storage, and the live page — is real.

**Live demo:** [wire-echo-xe.vercel.app](https://wire-echo-xe.vercel.app) · [Live experience page](https://wire-echo-xe.vercel.app/experience)

## The flow

1. A `headout` notification appears, then the conversation opens with a travel-themed reviewer alias.
2. The guest taps a rating (`5 ⭐️` … `1 ⭐️`).
3. They type a review or record a voice note. Voice notes are transcribed with Groq Whisper (multilingual — 99 languages including Hindi, auto-detected), with the browser's speech recognition as a fallback and typing as the last resort. Pass `?language=hi` (ISO-639-1) to `/api/transcribe` to force a language.
4. The transcript is shown for approval, with **Add Images / Retry / Post Review**. After a photo, the options become **Retry / Post Review**.
5. Non-English voice notes are published in their original language **and** stored with an English translation (`textEnglish`). On the clone page, each such review card has a one-click **Translate to English / Show original** toggle — no reprocessing at read time.
6. Posting writes the review to Turso and uploads media to S3.
7. **View Live Review** opens the Edge NYC clone with `?newReview=1`, scrolls to the carousel, and highlights the new review.

Every visit gets a fresh booking ID and a deterministic alias (for example, `Swift Voyager 834`), so each run publishes a new review instead of editing an old one.

## Screenshots

| WhatsApp — phone | WhatsApp — desktop |
|---|---|
| ![WhatsApp chat on a phone](docs/screenshots/whatsapp-mobile.png) | ![WhatsApp Web layout on desktop](docs/screenshots/whatsapp-desktop.png) |

| Live page — phone | Live page — desktop |
|---|---|
| ![Edge clone on a phone](docs/screenshots/experience-mobile.png) | ![Edge clone on desktop](docs/screenshots/experience-desktop.png) |

## How it works

```mermaid
flowchart LR
  A[Visitor opens /] --> B[Simulated WhatsApp chat]
  B --> C[Rating + typed or voice review]
  C --> D[/api/transcribe]
  C --> E[/api/upload]
  D --> F[/api/reviews]
  E --> F
  F --> G[(Turso reviews)]
  F --> H[(S3 media)]
  G --> I[/experience?newReview=1]
  H --> I
```

| Route | Purpose |
|---|---|
| `/` | WhatsApp review flow — the entry point |
| `/experience` | Edge NYC clone, the "live" review page |
| `/whatsapp` | Redirect to `/` for old links |
| `/api/reviews` | GET feed, POST upsert by `bookingId` |
| `/api/transcribe` | Groq Whisper transcription (multilingual, auto-detect) |
| `/api/translate` | Groq text translation of a transcript to English |
| `/api/upload` | Server-side image/audio upload to S3 |

Review dates are derived from `createdAt` on every read, so they stay accurate over time. The first read auto-creates the `reviews` table and seeds it from `src/data/reviews.json` if it is empty. If Turso is not configured, the store falls back to that flat file.

## Run locally

```bash
npm install
cp .env.example .env
# fill in the values you need (Turso is optional locally)
npm run dev
# or: npm run dev -- -p 8766
```

Open `http://localhost:3000/` (or your chosen port). The WhatsApp flow starts immediately; follow it through to `/experience`.

### Environment variables

| Variable | Required | Used for |
|---|---|---|
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | Production | Hosted review store; falls back to `src/data/reviews.json` |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `AWS_S3_BUCKET` | For media | S3 uploads for photos and voice notes |
| `GROQ_API_KEY` | Optional | Server-side transcription when the browser has no speech recognition |

Secrets stay server-side and are never bundled into the browser. The public endpoints validate payloads, cap upload size to 5 MB, allow only web-safe image/audio types, and apply best-effort per-IP rate limits.

## Deployment

The project is deployed on Vercel at **`wire-echo-xe.vercel.app`**. The GitHub repository is connected, so pushes to `main` deploy automatically. Set the same environment variables in Vercel's production, preview, and development environments.

## Stack

Next.js App Router · React · TypeScript · Tailwind CSS · Turso (libSQL) · AWS S3 · Groq Whisper · Web Speech API
