/* Design review page — three waveform treatments for the voice-note composer.
   All three use the original 3px bar / 3px gap geometry; only the palette changes. */

const BARS = Array.from({ length: 120 }, (_, i) => i);

type Variant = "classic" | "minimal" | "emerald";

const OPTIONS: { id: Variant; name: string; note: string; tag: string }[] = [
  {
    id: "classic",
    name: "Classic pulse",
    note: "WhatsApp's familiar red record dot with alternating red and green bars. The current live version.",
    tag: "Current",
  },
  {
    id: "minimal",
    name: "Minimal — two colours",
    note: "Only WhatsApp dark green and a slightly greyed-out bar. No red at all. Quietest option.",
    tag: "Minimal",
  },
  {
    id: "emerald",
    name: "Emerald shades",
    note: "Three greens, no red. Applied to the live recording bar.",
    tag: "Selected",
  },
];

function barColor(variant: Variant, i: number) {
  if (variant === "classic") return i % 4 === 0 ? "#EA4335" : "#128C7E";
  if (variant === "minimal") return i % 3 === 0 ? "#128C7E" : "#C4CDD1";
  return ["#128C7E", "#4FAF9A", "#9CCFC1"][i % 3];
}

function Waveform({ variant }: { variant: Variant }) {
  return (
    <div className="flex-1 flex items-center gap-2.5 px-3 rounded-full min-w-0" style={{ background: "#fff", height: 42 }}>
      <span className="shrink-0 rounded-full" style={{
        width: 10, height: 10,
        background: variant === "classic" ? "#EA4335" : "#128C7E",
        animation: "waRecPulse 1.3s ease-out infinite",
      }} />
      <div className="flex items-center gap-[3px] h-6 flex-1 min-w-0 overflow-hidden">
        {BARS.map((i) => (
          <span key={i} className="block rounded-full shrink-0" style={{
            width: 3, height: "100%",
            background: barColor(variant, i),
            animation: `waWave ${0.65 + (i % 5) * 0.11}s ease-in-out ${(i % 7) * 0.07}s infinite alternate`,
          }} />
        ))}
      </div>
      <span className="shrink-0" style={{ fontSize: 12.5, color: "#667781", fontVariantNumeric: "tabular-nums" }}>0:04</span>
    </div>
  );
}

export default function VoiceBarsPage() {
  return (
    <main className="min-h-screen px-5 py-12"
      style={{ background: "#F0EEE6", backgroundImage: "url(/images/wa-wallpaper.svg)", backgroundSize: "320px 320px" }}>
      <div className="mx-auto max-w-[720px]">
        <header className="mb-10">
          <div style={{ fontSize: 12, letterSpacing: "0.08em", color: "#667781", textTransform: "uppercase" }}>Design review</div>
          <h1 className="mt-2" style={{ fontSize: 30, lineHeight: "36px", fontWeight: 600, color: "#1F2C34" }}>Voice note waveform</h1>
          <p className="mt-3" style={{ fontSize: 14, lineHeight: "22px", color: "#54656F" }}>
            Same bar geometry as before — <b>3px bars with 3px gaps</b> — but with far more bars so the animation fills the full composer width. Only the colour treatment changes between options.
          </p>
        </header>

        <div className="space-y-8">
          {OPTIONS.map((o) => (
            <section key={o.id} className="rounded-2xl bg-white p-5" style={{ boxShadow: "0 6px 24px rgba(31,44,52,.08)" }}>
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-1 rounded-full" style={{ background: "#E8F5EF", color: "#128C7E", fontSize: 11, fontWeight: 600 }}>{o.tag}</span>
                <h2 style={{ fontSize: 17, fontWeight: 600, color: "#1F2C34" }}>{o.name}</h2>
              </div>
              <p className="mt-2" style={{ fontSize: 13, lineHeight: "20px", color: "#667781" }}>{o.note}</p>
              <div className="mt-5 rounded-xl px-2.5 py-2" style={{ background: "#F0F2F5" }}>
                <Waveform variant={o.id} />
              </div>
            </section>
          ))}
        </div>

        <p className="mt-10 text-center" style={{ fontSize: 12, color: "#8696a0" }}>
          Pick one and I&apos;ll apply it to the live recording bar.
        </p>
      </div>
    </main>
  );
}
