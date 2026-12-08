# WhatsApp flow — build status

> **Deployed.** `main` — https://wire-echo-xe.vercel.app

## Done — deployed build

### Splash
- [x] Rebuilt from the resized Figma frames: desktop `2254:468`, mobile `2250:426`.
- [x] Adopted the resized type scale: pink `#FF57B5` 18.3px title, 13.7px body, 13.7px stars, 48.6px footer.
- [x] Exact copy kept: WIRE, “hackin ‘25”, `4.5 · 6.6K`, “Start flow”.
- [x] Exact glass card assets, star icons, arrow, and white Headout wordmark.
- [x] Dark purple canvas with the two blurred glows and wavy card silhouette.
- [x] Desktops 1512×982 verified; mobile 393×852 verified; 320px and short landscape scale down.
- [x] “Start flow” is the only entry point; no auto-advance. Subtle lift into the chat.

### Chat — WhatsApp-native
- [x] Palette moved to WhatsApp tokens: `#F0F2F5` chrome, `#EFEAE2` wallpaper, white incoming, `#D9FDD3` outgoing, `#00A884` accent, `#111B21` text.
- [x] WhatsApp Web two-pane layout restored (sidebar, search, chat row, header, composer).
- [x] Mobile WhatsApp layout restored (green `#008069` header, white icons, same composer).
- [x] Bubble radii, tails, timestamps, blue read ticks, typing indicator.
- [x] WhatsApp doodle wallpaper, toned down so it reads as texture, not decoration.
- [x] Headout branding only in the business avatar/name.
- [x] Figma profile picture used for the avatar (white Headout mark on `#8000FF`), with the Figma verified badge recoloured to WhatsApp green `#25D366`.

### Rating + review actions
- [x] Three reply buttons inline: **5 ⭐ / 4 ⭐ / More**.
- [x] **More** opens a WhatsApp-style bottom sheet with ratings **5 → 1**; tap, backdrop, close or swipe down to dismiss.
- [x] Selected reply disappears like a real interactive message, and the answer is sent as a normal bubble.
- [x] Review actions are WhatsApp reply buttons: **Add Images / Retry / Post Review** (never more than three).
- [x] “View Live Review” is a WhatsApp CTA button.

### Language scope
- [x] Translation removed completely: clone-card toggle, `/api/translate`, `translateToEnglish`, en/hi branching.
- [x] New reviews store `language: "en"` and do not write `textEnglish` (DB column kept for legacy rows).
- [x] English-only system message in-flow: “Voice reviews are English-only in this prototype. You can also type below.”
- [x] Composer placeholder: “Type your review in English”.
- [x] Non-English voice notes are rejected with a clear message rather than a transliterated guess.

### Voice transcription
- [x] Client keeps the recorder’s real MIME type (`audio/webm`, `audio/mp4`, `audio/ogg`).
- [x] Server derives the Whisper filename from the real MIME type, with magic-byte sniffing as a fallback.
- [x] Provider errors are logged (status, extension, bytes, content-type, error body).
- [x] One retry on 429/5xx; the recording is kept if transcription fails so the guest can retry or type.
- [x] Verified: English M4A transcribes; the same M4A mislabelled as `audio/webm` still transcribes; Hindi returns `unsupported: true`.

### Performance
- [x] Vercel functions pinned to `bom1` (Mumbai), next to the Turso primary in `ap-south-1`; no more US↔India round trip per query.
- [x] `/experience` route loading skeleton commits navigation immediately on click.
- [x] Click → skeleton: **10 ms**; click → live review page: **~380 ms** (was ~1,150 ms).
- [x] Warm `/experience` TTFB: **0.22–0.45 s** (was 0.63–1.03 s; cold was 3.08 s).

### Motion + polish
- [x] Subtle splash entrance, message entrance, sheet slide, button sheen.
- [x] `prefers-reduced-motion` respected.
- [x] Focus states on splash CTA, reply buttons, sheet rows, composer and send button.
- [x] Desktop + mobile flows tested end-to-end, including photo upload, publish, and the live review page.

## Still open

- [ ] Real-device voice pass: iOS Safari (MP4), Android Chrome (WebM), Firefox (OGG), desktop Safari/Chrome.
- [ ] Long recordings vs. the Vercel 4.5 MB request-body limit and Groq’s 25 MB limit.
- [ ] Cross-browser visual pass for splash fonts/glow rendering (Chrome, Safari, Firefox).
- [ ] First-load-after-idle cold start on `/experience`; masked by the loading skeleton, but still worth measuring on the day.
