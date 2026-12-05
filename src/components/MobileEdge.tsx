"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import BorderedThumb from "@/components/BorderedThumb";
import { useReviewTranslation } from "@/components/useReviewTranslation";
import type { ReviewRecord } from "@/app/api/reviews/route";

type Review = ReviewRecord;
const PINK = "#E5006E";
const CHECK = "#22913A";

const HIGHLIGHTS = [
  "Get more value with access to both indoor immersive exhibits and the outdoor observation deck in one ticket. Explore immersive indoor installations with light, reflections, and interactive elements inspired by the energy of NYC before reaching the sky deck.",
  "Experience NYC from the highest outdoor sky deck 1100 feet above the ground, with breathtaking 360° skyline views of the Statue of Liberty, Central Park, and much more.",
  "Step onto the thrilling glass floor platform and enjoy a unique perspective above the city.",
  "Ideal for families, couples, and budget-conscious travelers looking for a complete NYC experience.",
  "Upgrade to the Flex Pass for anytime access, opt for the Express Pass to skip all lines, or elevate your experience with a beverage add-on.",
];

const INCLUSIONS = [
  { label: "Timed entry to Edge Observation Deck" },
  { label: "Access to:", children: [
    "Immersive indoor installations and multimedia experiences inspired by the energy of NYC, including the city’s largest Kaleidoscope, Pulse infinity room, Reflections, a two-level space of 260+ spinning mirrors that follow you and trigger light shows, and much more",
    "Indoor observation deck (Level 100)", "Outdoor sky deck", "Glass floor",
    "Angled glass walls", "Skyline steps", "Eastern point",
    "Skyline Bar & Café for light bites and drinks (cost not included in ticket)",
  ]},
  { label: "Flexible, any-time entry (as per the option selected)" },
  { label: "Priority access (as per the option selected)" },
  { label: "Beverage add-on (as per the option selected)" },
];

const FEATURES = [
  { icon: "/images/icon-dex.svg", title: "Includes immersive AI audio guide", desc: "Download Dex for an interactive experience with stories, maps, & audio." },
  { icon: "/images/icon-clock.svg", title: "Flexible", desc: "Once you start, experience at your pace" },
  { icon: "/images/icon-cancellation.svg", title: "Free cancellation", desc: "Cancel for free up to 24 hours before the experience" },
  { icon: "/images/icon-bnpl.svg", title: "Book now, pay later", desc: "Book now without paying anything upfront. Pay later with no extra fees." },
];

const HERO_IMAGES = ["/images/hero-main.jpg", "/images/hero-1.jpg", "/images/hero-2.jpg", "/images/hero-3.jpg", "/images/hero-4.jpg"];

function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex items-center" style={{ fontSize: size, lineHeight: 1 }}>
      {[1, 2, 3, 4, 5].map((i) => <span key={i} style={{ color: i <= rating ? PINK : "#C7C7C7" }}>★</span>)}
    </span>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.5"
      style={{ transform: open ? "none" : "rotate(180deg)", transition: "transform .2s" }}><path d="M18 15l-6-6-6 6" /></svg>
  );
}

function Accordion({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-[#E5E7EB]">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
        className="w-full flex items-center justify-between py-5">
        <h2 style={{ fontSize: 20, fontWeight: 700, lineHeight: "28px", color: "#222222" }}>{title}</h2>
        <Chevron open={open} />
      </button>
      {open && <div className="pb-6">{children}</div>}
    </section>
  );
}

function fmtAudio(sec: number) {
  if (!isFinite(sec)) return "0:00";
  return `${Math.floor(sec / 60)}:${Math.floor(sec % 60).toString().padStart(2, "0")}`;
}

function AudioPlayer({ src }: { src: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const progress = duration > 0 ? (time / duration) * 100 : 0;
  return (
    <>
      <div className="flex items-center gap-2.5 mt-3">
        <button type="button" aria-label={playing ? "Pause" : "Play"}
          onClick={() => { const a = ref.current; if (!a) return; if (a.paused) { void a.play(); } else { a.pause(); } }}
          className="shrink-0 flex items-center justify-center rounded-full"
          style={{ width: 28, height: 28, background: PINK }}>
          {playing
            ? <svg width="10" height="10" viewBox="0 0 12 12" fill="#fff"><rect x="2" y="1.5" width="3" height="9" rx="1" /><rect x="7" y="1.5" width="3" height="9" rx="1" /></svg>
            : <svg width="10" height="10" viewBox="0 0 12 12" fill="#fff"><path d="M3 1.8v8.4L10.5 6z" /></svg>}
        </button>
        <input type="range" min={0} max={duration || 1} step={0.05} value={time}
          onChange={(e) => { const a = ref.current; const v = Number(e.target.value); if (a) a.currentTime = v; setTime(v); }}
          aria-label="Seek audio" className="wa-seek flex-1 min-w-0"
          style={{ appearance: "none", height: 3, borderRadius: 3, outline: "none", cursor: "pointer",
            background: `linear-gradient(to right, ${PINK} ${progress}%, #E5E7EB ${progress}%)` }} />
        <span className="shrink-0" style={{ fontSize: 11, color: "#666", fontVariantNumeric: "tabular-nums" }}>{fmtAudio(time)} / {fmtAudio(duration)}</span>
      </div>
      <audio ref={ref} src={src} preload="metadata" className="hidden"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
    </>
  );
}

function ReviewCard({ r, carousel = false }: { r: Review; carousel?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);

  const photo = r.media?.find((m) => m.type === "image")?.url ?? null;
  const audio = r.media?.find((m) => m.type === "audio")?.url ?? null;
  const { text: shownText, showEnglish, canTranslate, loading, failed, sourceLang, toggle } = useReviewTranslation(r);
  const text = shownText ?? "";
  const clamped = !expanded && text.length > 170;
  return (
    <div className="relative bg-white" style={carousel ? { width: 326, minWidth: 326, borderRadius: 12, padding: 12, boxShadow: "rgb(226 226 226) 0 0 0 1px" } : { padding: "28px 0", borderBottom: "1px solid #E2E2E2" }}>
      <div className="flex items-start gap-3">
        {r.avatar
          ? <div className="shrink-0 rounded-full overflow-hidden" style={{ width: 40, height: 40 }}><Image src={r.avatar} alt={r.name} width={40} height={40} className="object-cover w-full h-full" /></div>
          : <div className="shrink-0 rounded-full flex items-center justify-center text-white" style={{ width: 40, height: 40, background: "#8B5CF6", fontSize: 16, fontWeight: 500 }}>{r.initial}</div>}
        <div className="min-w-0 flex-1">
          <div style={{ fontSize: 16, fontWeight: 600, lineHeight: "20px", color: "#222" }}>{r.name}</div>
          <div style={{ fontSize: 12, fontWeight: 300, lineHeight: "16px", color: "#666" }}>{r.date}</div>
        </div>
        {photo && <BorderedThumb src={photo} alt={`${r.name}'s review`} style={{ position: "relative" }} onOpen={() => setLightbox(photo)} />}
      </div>
      <div className="flex items-center gap-2 mt-2">
        <Stars rating={r.rating ?? 0} size={16} />
        <span style={{ color: PINK, fontSize: 14, fontWeight: 500 }}>{r.rating ?? 0}/5</span>
      </div>
      <p style={{ fontSize: 14, fontWeight: 300, lineHeight: "20px", color: "#444", marginTop: 8,
        ...(clamped ? { display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" } : {}) }}>
        {text}
      </p>
      {text.length > 170 && (
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}
          className="mt-1 inline-flex items-center gap-1" style={{ fontSize: 14, color: "#222" }}>
          {expanded ? "Read less −" : "Read more +"}
        </button>
      )}
      {r.link && r.link !== "Read more" && (
        <a href="#" className="block mt-1" style={{ fontSize: 14, color: "#0F43BD" }}>{r.link}</a>
      )}
      {canTranslate && (
        <div className="mt-1 flex items-center gap-2 flex-wrap">
          <button type="button" onClick={() => void toggle()}
            style={{ fontSize: 13, fontWeight: 500, color: "#0F43BD", textDecoration: "underline", textUnderlineOffset: 2 }}>
            {loading ? "Translating…" : showEnglish ? "Show original" : "Translate to English"}
          </button>
          {showEnglish && <span style={{ fontSize: 11, color: "#666" }}>Translated from {sourceLang}</span>}
          {failed && !showEnglish && <span style={{ fontSize: 11, color: "#B42318" }}>Translation unavailable</span>}
        </div>
      )}
      {audio && <AudioPlayer src={audio} />}
      {lightbox && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-6" style={{ background: "rgba(0,0,0,.85)" }} onClick={() => setLightbox(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt="Review photo" className="max-w-full max-h-full rounded-lg" />
          <button type="button" className="absolute top-6 right-6 text-white" aria-label="Close" style={{ fontSize: 24 }}>×</button>
        </div>
      )}
    </div>
  );
}

export default function MobileEdge({ reviews }: { reviews: Review[] }) {
  const [heroIdx, setHeroIdx] = useState(0);
  const [solid, setSolid] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [filters, setFilters] = useState<string[]>([]);
  const [sort, setSort] = useState("Most relevant");
  const [sortOpen, setSortOpen] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);
  const reviewsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    document.body.style.paddingBottom = "72px";
    return () => { document.body.style.paddingBottom = ""; };
  }, []);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* "Show all reviews" in the carousel jumps to the full list below and opens
     every stored review, not just the first four. */
  const showAllReviews = useCallback(() => {
    setShowAll(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = reviewsRef.current;
        if (!el) return;
        const top = el.getBoundingClientRect().top + window.scrollY - 64;
        window.scrollTo({ top, behavior: "smooth" });
      });
    });
  }, []);

  const goHero = (i: number) => {
    const el = heroRef.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
    setHeroIdx(i);
  };

  let list = [...reviews];
  if (filters.includes("With images")) list = list.filter((r) => r.media?.some((m) => m.type === "image"));
  if (filters.includes("4+ stars")) list = list.filter((r) => (r.rating ?? 0) >= 4);
  if (filters.includes("3 stars")) list = list.filter((r) => r.rating === 3);
  if (filters.includes("<3 stars")) list = list.filter((r) => (r.rating ?? 5) < 3);
  if (sort === "Most recent") list.sort((a, b) => a.daysAgo - b.daysAgo);
  const visibleReviews = showAll ? list : list.slice(0, 4);

  return (
    <div className="bg-white" style={{ color: "#444", fontSize: 14 }}>
      {/* HEADER */}
      <header className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 transition-colors"
        style={{ height: 56, background: solid ? "#fff" : "transparent", color: solid ? "#444" : "#fff", boxShadow: solid ? "0 1px 4px rgba(0,0,0,.08)" : "none" }}>
        <Image src="/images/logo.svg" alt="headout" width={113} height={17} priority />
        <div className="flex items-center gap-6">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
          <span style={{ fontSize: 14 }}>EN</span>
          <span style={{ fontSize: 14 }}>USD</span>
        </div>
      </header>

      {/* HERO CAROUSEL */}
      <div className="relative">
        <div ref={heroRef} className="flex overflow-x-auto snap-x snap-mandatory" style={{ scrollbarWidth: "none" }}
          onScroll={(e) => { const el = e.currentTarget; setHeroIdx(Math.round(el.scrollLeft / el.clientWidth)); }}>
          {HERO_IMAGES.map((src, i) => (
            <div key={src} className="relative shrink-0 snap-start" style={{ width: "100%", height: 244 }}>
              <Image src={src} alt={`Edge NYC gallery ${i + 1}`} fill sizes="100vw" className="object-cover" priority={i === 0} />
            </div>
          ))}
        </div>
        <div className="absolute left-4 bottom-3 z-10 flex items-center gap-1.5">
          {HERO_IMAGES.map((_, i) => (
            <button key={i} type="button" aria-label={`Image ${i + 1}`} onClick={() => goHero(i)} className="rounded-full"
              style={{ width: i === heroIdx ? 18 : 6, height: 6, background: i === heroIdx ? "#fff" : "rgba(255,255,255,.5)", transition: "width .2s" }} />
          ))}
        </div>
      </div>

      {/* CATEGORY + RATING + TITLE */}
      <div style={{ background: "#140029" }} className="px-4 pt-1 pb-6">
        <div className="flex items-center justify-between">
          <span className="uppercase" style={{ color: "#fff", fontSize: 12, fontWeight: 500, letterSpacing: ".6px" }}>Observation Decks</span>
          <span className="flex items-center gap-1" style={{ color: PINK }}>
            <span style={{ fontSize: 18, fontWeight: 300 }}>★ 4.5</span>
            <span style={{ fontSize: 14, fontWeight: 300 }}>(6,604)</span>
          </span>
        </div>
        <h1 style={{ color: "#fff", fontSize: 18, fontWeight: 500, lineHeight: "24px", marginTop: 2 }}>
          Edge NYC Observation Deck Tickets:Timed Entry, Flexible &amp; Priority Access Options
        </h1>
      </div>

      {/* FEATURES */}
      <div className="px-4 pt-6">
        {FEATURES.map((f) => (
          <div key={f.title} className="flex items-start gap-3 pb-5 mb-5 border-b border-[#F0F0F0] last:border-0 last:mb-0">
            <Image src={f.icon} alt="" width={20} height={20} className="shrink-0 mt-0.5" />
            <div>
              <div style={{ fontSize: 14, fontWeight: 500, lineHeight: "16px", color: "#444" }}>{f.title}</div>
              <div style={{ fontSize: 12, fontWeight: 300, lineHeight: "16px", color: "#666", marginTop: 2 }}>{f.desc}</div>
            </div>
          </div>
        ))}
      </div>

      {/* REVIEW CAROUSEL */}
      <section id="review-carousel" className="pt-4">
        <div className="flex items-center gap-2 px-4 mb-3" style={{ color: PINK }}>
          <span style={{ fontSize: 18, fontWeight: 600 }}>★ 4.5/5</span>
          <span style={{ fontSize: 14, fontWeight: 300 }}>(6,604)</span>
        </div>
        <div ref={carouselRef} className="flex gap-4 overflow-x-auto px-4 pt-5 pb-2" style={{ scrollbarWidth: "none" }}>
          {reviews.map((r) => <ReviewCard key={r.id ?? r.name} r={r} carousel />)}
        </div>
        <div className="px-4 pt-4">
          <button type="button" onClick={showAllReviews} className="block text-center w-full" style={{ background: "#F5F5F5", borderRadius: 8, padding: "12px 0", fontSize: 14, fontWeight: 500, color: "#222" }}>
            Show all 6.6K reviews
          </button>
        </div>
      </section>

      <div className="px-4 mt-8">
        <Accordion title="Highlights" defaultOpen>
          <ul className="space-y-3">
            {HIGHLIGHTS.map((h) => <li key={h} className="flex gap-2" style={{ fontSize: 14, fontWeight: 300, lineHeight: "20px" }}><span className="mt-1">•</span><span>{h}</span></li>)}
          </ul>
        </Accordion>

        <Accordion title="Inclusions" defaultOpen>
          <ul className="space-y-3">
            {INCLUSIONS.map((inc, i) => (
              <li key={i}>
                <div className="flex gap-2" style={{ fontSize: 14, fontWeight: inc.label === "Access to:" ? 500 : 300, lineHeight: "20px" }}>
                  <span className="shrink-0 font-bold" style={{ color: CHECK }}>✓</span><span>{inc.label}</span>
                </div>
                {inc.children && <ul className="ml-6 mt-2 space-y-2">
                  {inc.children.map((c) => <li key={c} className="flex gap-2" style={{ fontSize: 14, fontWeight: 300, lineHeight: "20px" }}><span className="shrink-0 font-bold" style={{ color: CHECK }}>✓</span><span>{c}</span></li>)}
                </ul>}
              </li>
            ))}
          </ul>
        </Accordion>

        <Accordion title="Cancellation policy" defaultOpen>
          <p style={{ fontSize: 14, fontWeight: 300, lineHeight: "20px" }}>You can cancel these tickets up to 24 hours before the experience begins and get a full refund.</p>
        </Accordion>

        {/* REVIEWS */}
        <section id="reviews" ref={reviewsRef} className="pt-8">
          <h2 style={{ fontSize: 20, fontWeight: 700, lineHeight: "28px", color: "#222" }}>Reviews</h2>
          <div className="mt-5">
            <div className="flex items-center gap-1" style={{ color: PINK, fontSize: 18, fontWeight: 500 }}><span>★</span><span>4.5</span></div>
            <div style={{ color: PINK, fontSize: 12, fontWeight: 300, marginTop: 2 }}>6,604 reviews</div>
            <div className="flex items-center gap-1" style={{ fontSize: 12, color: "#222", marginTop: 4 }}>
              How do we collect reviews? <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>
            </div>
          </div>
          <div className="mt-5 space-y-1.5">
            {[{ r: 5, c: "4.7K", w: "100%" }, { r: 4, c: "1.1K", w: "24%" }, { r: 3, c: "361", w: "8%" }, { r: 2, c: "109", w: "5%" }, { r: 1, c: "234", w: "6%" }].map((row) => (
              <div key={row.r} className="flex items-center gap-3">
                <Stars rating={row.r} size={16} />
                <div className="flex-1 h-[7px] bg-[#E2E2E2] overflow-hidden" style={{ borderRadius: 3 }}><div className="h-full" style={{ width: row.w, background: PINK }} /></div>
                <span className="w-9 text-right" style={{ fontSize: 12, color: "#666" }}>{row.c}</span>
              </div>
            ))}
          </div>

          <div className="mt-5 flex items-center gap-3 px-4 py-4" style={{ background: "linear-gradient(269.83deg, rgba(255,230,248,0.4) 14.94%, rgba(243,230,255,0.4) 92.53%)", borderRadius: 4 }}>
            <div className="flex flex-col gap-0.5 shrink-0">
              {["gb", "it", "ca", "de"].map((f) => <Image key={f} src={`/images/flag-${f}.svg`} alt={f} width={30} height={23} className="border border-white" style={{ borderRadius: 2 }} />)}
            </div>
            <span style={{ fontSize: 14, lineHeight: "20px", color: "#444" }}>Guests from <b style={{ color: "#222", fontWeight: 500 }}>United Kingdom, Italy, Canada</b> and over 55 countries have loved this experience</span>
          </div>

          <div className="flex gap-3 mt-5 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
            <div className="relative shrink-0">
              <button type="button" onClick={() => setSortOpen(!sortOpen)} aria-expanded={sortOpen}
                className="flex items-center gap-1.5 bg-white border border-[#E2E2E2]"
                style={{ fontSize: 14, fontWeight: 500, color: "#444", borderRadius: 20, padding: "6px 12px", height: 32 }}>
                {sort}
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M6 9l6 6 6-6"/></svg>
              </button>
              {sortOpen && (
                <div className="absolute left-0 top-9 z-30 bg-white border border-[#E5E7EB] shadow-lg py-1 w-[170px]" style={{ borderRadius: 8 }}>
                  {["Most relevant", "Most recent"].map((o) => (
                    <button key={o} type="button" onClick={() => { setSort(o); setSortOpen(false); }} className="w-full text-left px-3 py-2" style={{ fontSize: 14 }}>{o}</button>
                  ))}
                </div>
              )}
            </div>
            {["With images", "4+ stars", "3 stars", "<3 stars"].map((f) => (
              <button key={f} type="button" onClick={() => setFilters((p) => p.includes(f) ? p.filter((x) => x !== f) : [...p, f])} aria-pressed={filters.includes(f)}
                className="shrink-0 flex items-center gap-1.5 border"
                style={{ fontSize: 14, fontWeight: 500, borderRadius: 20, padding: "6px 12px", height: 32,
                  background: filters.includes(f) ? "#F3E8FF" : "#FFFFFF", color: filters.includes(f) ? "#6D28D9" : "#444444", borderColor: filters.includes(f) ? "#C4B5FD" : "#E2E2E2" }}>
                {f === "With images" && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>}
                {f}
              </button>
            ))}
          </div>

          <div className="mt-3">
            {visibleReviews.map((r) => <ReviewCard key={r.id ?? r.name} r={r} />)}
            {visibleReviews.length === 0 && <p className="py-4" style={{ fontSize: 14 }}>No reviews match the selected filters.</p>}
          </div>
          <button type="button" onClick={() => setShowAll(!showAll)} className="mt-6" style={{ fontSize: 14, fontWeight: 500, color: "#222" }}>
            {showAll ? "Show fewer reviews" : "Show more reviews"}
          </button>
        </section>

        <div className="mt-6">
          <Accordion title="Your experience">
            <p style={{ fontSize: 14, fontWeight: 300, lineHeight: "20px" }}>Visit Edge NYC, the highest outdoor sky deck in the Western Hemisphere, located at 30 Hudson Yards.</p>
          </Accordion>
          <Accordion title="Operating hours">
            <p style={{ fontSize: 14, fontWeight: 300, lineHeight: "20px" }}>Daily: 7:00 AM – 11:00 PM (last entry 10:00 PM). Hours may vary by season.</p>
          </Accordion>
          <Accordion title="Know before you go">
            <p style={{ fontSize: 14, fontWeight: 300, lineHeight: "20px" }}>All guests must pass through security screening. Large bags and outside food are not permitted.</p>
          </Accordion>
          <Accordion title="My tickets">
            <p style={{ fontSize: 14, fontWeight: 300, lineHeight: "20px" }}>Your e-ticket will be sent to your email. Present it on your mobile device at the entrance.</p>
          </Accordion>
        </div>
      </div>

      {/* MY TICKETS CAROUSEL */}
      <div className="px-4 mt-8">
        <div className="relative overflow-hidden" style={{ borderRadius: 12, height: 200 }}>
          <Image src="/images/hero-3.jpg" alt="Edge NYC tickets" fill sizes="100vw" className="object-cover" />
          <div className="absolute top-2 left-1/2 -translate-x-1/2 text-white" style={{ fontSize: 12 }}>1/4</div>
        </div>
      </div>

      {/* BREADCRUMB */}
      <div className="flex items-center gap-2 px-4 mt-8 overflow-x-auto whitespace-nowrap" style={{ fontSize: 12, color: "#666" }}>
        {["Home", "New York", "Places to visit in N…", "Tickets", "Obs…"].map((c) => (
          <span key={c} className="flex items-center gap-2"><a href="#">{c}</a><span className="text-[#9CA3AF]">›</span></span>
        ))}
      </div>

      {/* APP DOWNLOAD */}
      <div className="px-4 mt-8">
        <div className="relative overflow-hidden" style={{ borderRadius: 16, background: "linear-gradient(180deg,#8FC7E8 0%,#5EA8D0 100%)", padding: 16 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, lineHeight: "26px", color: "#123", maxWidth: 260 }}>Get the Headout app, save up to 80%</h2>
          <p style={{ fontSize: 12, color: "#123", marginTop: 4 }}>Enjoy exclusive deals, offline access to your tickets &amp; live booking updates.</p>
          <div className="flex gap-2 mt-3">
            <span className="inline-flex items-center gap-2" style={{ background: "#000", color: "#fff", borderRadius: 6, padding: "6px 12px" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="#fff"><path d="M17.05 12.54c-.03-2.6 2.12-3.85 2.22-3.91-1.21-1.77-3.1-2.01-3.77-2.04-1.6-.16-3.13.94-3.94.94-.81 0-2.07-.92-3.4-.9-1.75.03-3.36 1.02-4.26 2.58-1.82 3.15-.47 7.81 1.3 10.36.86 1.25 1.89 2.65 3.24 2.6 1.3-.05 1.79-.84 3.36-.84 1.57 0 2.01.84 3.38.81 1.4-.02 2.28-1.27 3.13-2.53.99-1.45 1.39-2.86 1.41-2.93-.03-.02-2.71-1.04-2.74-4.14M14.6 4.7c.71-.87 1.19-2.07 1.06-3.27-1.02.04-2.26.68-2.99 1.54-.66.76-1.23 1.97-1.02 3.14 1.14.09 2.3-.58 2.95-1.41"/></svg>
              <span style={{ fontSize: 12, fontWeight: 600 }}>App Store</span>
            </span>
            <span className="inline-flex items-center gap-2" style={{ background: "#000", color: "#fff", borderRadius: 6, padding: "6px 12px" }}>
              <svg width="16" height="16" viewBox="0 0 24 24"><path fill="#EA4335" d="M3 2.5v19l11-9.5z"/><path fill="#FBBC05" d="M14 12l4.5-4.5L21 10l-4 2z"/><path fill="#34A853" d="M14 12l4.5 4.5L21 14l-4-2z"/><path fill="#4285F4" d="M3 2.5l11 9.5 4.5-4.5L6 1z"/></svg>
              <span style={{ fontSize: 12, fontWeight: 600 }}>Google Play</span>
            </span>
          </div>
          <div className="relative mt-3 overflow-hidden" style={{ borderRadius: 12, height: 140 }}>
            <Image src="/images/app-bg.png" alt="Headout app" fill sizes="100vw" className="object-cover"
              style={{ objectPosition: "left center", transform: "scale(1.25)", transformOrigin: "left center" }} />
          </div>
        </div>
      </div>

      {/* TRUST STRIP */}
      <section className="px-4 mt-10">
        <h2 style={{ fontSize: 20, fontWeight: 700, lineHeight: "26px", color: "#222" }}>Trusted by over 57 million guests worldwide</h2>
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 mt-6">
          {[
            { icon: "/images/icon-promise-ticket.svg", title: "100% booking protection", desc: "You are fully protected end-to-end. If anything is off, we'll fix it or refund you.", link: true },
            { icon: "/images/icon-clock.svg", title: "Book with flexibility", desc: "Book stress-free with free cancellation and pay-later options on most experiences.", link: false },
            { icon: "/images/icon-promise-phone.svg", title: "24/7 trip support", desc: "We're always a tap away - before, during and after your trip, in all languages.", link: false },
            { icon: "/images/icon-trustpilot.svg", title: "", desc: "Verified reviews from real travellers. Trusted by guests worldwide.", link: false },
          ].map((t, i) => (
            <div key={i}>
              <Image src={t.icon} alt="" width={40} height={40} className="object-contain" style={{ height: 40, width: "auto" }} />
              {t.title && <p className="mt-3" style={{ fontSize: 14, fontWeight: 600, lineHeight: "18px", color: "#222" }}>{t.title}</p>}
              <p className="mt-1" style={{ fontSize: 12, fontWeight: 300, lineHeight: "16px", color: "#666" }}>{t.desc}</p>
              {t.link && <a href="#" style={{ fontSize: 12, color: PINK }}>Know more ↗</a>}
            </div>
          ))}
        </div>
      </section>

      {/* NEARBY CITIES */}
      <section className="px-4 mt-10">
        <h2 style={{ fontSize: 18, fontWeight: 600, lineHeight: "24px", color: "#222" }}>Nearby cities to explore</h2>
        <div className="flex gap-3 mt-4 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
          {["New York", "Las Vegas", "Rome", "Paris", "London"].map((c) => (
            <a key={c} href="#" className="shrink-0 border border-[#E5E7EB] text-center" style={{ borderRadius: 8, padding: "10px 16px", fontSize: 14, color: "#444" }}>{c}</a>
          ))}
        </div>
      </section>

      {/* FOOTER */}
      <footer className="mt-12 border-t border-[#E5E7EB] px-4 pt-10 pb-8">
        <Image src="/images/logo.svg" alt="headout" width={113} height={17} />
        <h3 className="uppercase mt-8" style={{ fontSize: 12, letterSpacing: ".6px", color: "#444" }}>Get Help 24/7</h3>
        <a href="#" className="block mt-2" style={{ fontSize: 14, color: "#666" }}>Help center</a>
        <div className="grid grid-cols-2 gap-x-6 mt-8">
          <div>
            <h3 className="uppercase" style={{ fontSize: 12, letterSpacing: ".6px", color: "#444" }}>Cities</h3>
            <ul className="mt-2 space-y-3">
              {["New York", "Las Vegas", "Rome", "Paris", "London", "Dubai", "Barcelona", "+241 more"].map((l) => <li key={l}><a href="#" style={{ fontSize: 14, color: "#666" }}>{l}</a></li>)}
            </ul>
          </div>
          <div>
            <h3 className="uppercase" style={{ fontSize: 12, letterSpacing: ".6px", color: "#444" }}>Headout</h3>
            <ul className="mt-2 space-y-3">
              {["Our story", "Careers", "Newsroom", "Company blog", "Travel blog", "Reviews"].map((l) => <li key={l}><a href="#" style={{ fontSize: 14, color: "#666" }}>{l}</a></li>)}
            </ul>
          </div>
        </div>
        <h3 className="uppercase mt-8" style={{ fontSize: 12, letterSpacing: ".6px", color: "#444" }}>Partners</h3>
        <ul className="mt-2 space-y-3">
          {["Experience providers", "Affiliates", "Creators & influencers"].map((l) => <li key={l}><a href="#" style={{ fontSize: 14, color: "#666" }}>{l}</a></li>)}
        </ul>
        <h3 className="uppercase mt-8" style={{ fontSize: 12, letterSpacing: ".6px", color: "#444" }}>We Accept</h3>
        <div className="grid grid-cols-7 gap-1 mt-3" style={{ maxWidth: 300 }}>
          {["visa", "mastercard", "american-express", "paypal", "maestro", "apple-pay", "google-pay", "discover", "diners-club", "fpx", "revolut", "ideal"].map((p) => (
            <div key={p} className="flex items-center justify-center" style={{ width: 36, height: 36 }}><Image src={`/images/pay-${p}.svg`} alt={p} width={28} height={28} /></div>
          ))}
        </div>
        <div className="mt-8 pt-4 border-t border-[#E5E7EB]" style={{ fontSize: 11, color: "#444", lineHeight: "16px" }}>
          © 2014-2026 Headout Inc, 82 Nassau St #60351 New York, NY 10038
          <div className="flex gap-3 mt-2"><a href="#">Terms of usage</a><span>•</span><a href="#">Privacy policy</a><span>•</span><a href="#">Legal</a></div>
          <div className="flex gap-3 mt-3">{[1, 2, 3, 4, 5].map((i) => <Image key={i} src={`/images/icon-footer-${i}.svg`} alt="" width={16} height={16} />)}</div>
        </div>
      </footer>

      {/* STICKY BOOKING BAR */}
      <div className="fixed bottom-0 left-0 right-0 z-[55] bg-white border-t border-[#E5E7EB] flex items-center gap-3 px-4"
        style={{ height: 72, boxShadow: "0 -4px 16px rgba(0,0,0,.08)" }}>
        <div className="shrink-0">
          <div style={{ fontSize: 11, color: "#666", lineHeight: "14px" }}>from</div>
          <div className="font-display" style={{ fontSize: 18, fontWeight: 500, lineHeight: "22px", color: "#444" }}>$47.91</div>
        </div>
        <button type="button" onClick={() => setBookingOpen(true)} className="flex-1 text-white"
          style={{ background: "#8000FF", border: "1px solid #7300E5", borderRadius: 12, height: 46, fontSize: 14, fontWeight: 500 }}>
          Check availability
        </button>
      </div>

      {/* BOOKING SHEET */}
      {bookingOpen && (
        <div className="fixed inset-0 z-[70] flex items-end" style={{ background: "rgba(0,0,0,.5)" }} onClick={() => setBookingOpen(false)}>
          <div className="w-full bg-white p-4" style={{ borderRadius: "16px 16px 0 0" }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 style={{ fontSize: 18, fontWeight: 600, color: "#222" }}>Select a date</h3>
              <button type="button" aria-label="Close" onClick={() => setBookingOpen(false)} style={{ fontSize: 22, color: "#666" }}>×</button>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-4">
              {Array.from({ length: 6 }).map((_, i) => {
                const d = new Date(); d.setDate(d.getDate() + i + 1);
                const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
                return (
                  <button key={label} type="button" onClick={() => setSelectedDate(label)}
                    className="border" style={{ borderRadius: 8, padding: "10px 0", fontSize: 14,
                      background: selectedDate === label ? "#8000FF" : "#fff", color: selectedDate === label ? "#fff" : "#444",
                      borderColor: selectedDate === label ? "#8000FF" : "#E2E2E2" }}>{label}</button>
                );
              })}
            </div>
            <button type="button" onClick={() => setBookingOpen(false)} className="w-full mt-4 text-white"
              style={{ background: "#8000FF", borderRadius: 12, height: 46, fontSize: 14, fontWeight: 500 }}>
              {selectedDate ? `Check availability · ${selectedDate}` : "Check availability"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
