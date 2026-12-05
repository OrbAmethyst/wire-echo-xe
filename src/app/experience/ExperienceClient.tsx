"use client";

import Image from "next/image";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import BorderedThumb, { THUMB_SIZE } from "@/components/BorderedThumb";
import MobileEdge from "@/components/MobileEdge";
import { useReviewTranslation } from "@/components/useReviewTranslation";
import type { ReviewRecord } from "@/app/api/reviews/route";

type Review = ReviewRecord;

const SECTIONS = [
  "Highlights", "Inclusions", "Cancellation policy", "Reviews",
  "Your experience", "Operating hours", "Know before you go", "My tickets",
];
const slug = (s: string) => s.replace(/\s+/g, "-").toLowerCase();
/* Card width (341) + gap-7 (28) — one horizontal step in the review carousel. */
const CAROUSEL_CARD_WIDTH = 341;
const CAROUSEL_GAP = 28;
const CAROUSEL_STEP = CAROUSEL_CARD_WIDTH + CAROUSEL_GAP;

/* The page renders a desktop and a mobile tree, so ids are duplicated. Return
   the copy the visitor can actually see instead of the first (hidden) match. */
function visibleById(id: string): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>(`#${id}`));
  return all.find((el) => el.offsetWidth > 0 || el.offsetHeight > 0) ?? all[0] ?? null;
}

function scrollToElement(el: HTMLElement | null, offset = 90) {
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top, behavior: "smooth" });
}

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

const CHECK = "#22913A";
const PINK = "#E5006E";

const T = {
  h1:    { fontSize: "27px", fontWeight: 500, lineHeight: "34.2px", letterSpacing: "0.4px", color: "#222222" },
  h2:    { fontSize: "18.9px", fontWeight: 600, lineHeight: "25.2px", color: "#444444" },
  nav:   { fontSize: "12.6px", fontWeight: 500, lineHeight: "18px", color: "#666666" },
  crumb: { fontSize: "12.6px", fontWeight: 300, lineHeight: "14.4px", color: "#666666" },
  body:  { fontSize: "15.3px", fontWeight: 300, lineHeight: "25.2px", color: "#444444" },
  featT: { fontSize: "13.5px", fontWeight: 500, lineHeight: "18px", color: "#444444" },
  featD: { fontSize: "10.8px", fontWeight: 300, lineHeight: "14.4px", color: "#666666" },
  revN:  { fontSize: "13.5px", fontWeight: 600, lineHeight: "18px", color: "#444444" },
  revM:  { fontSize: "10.8px", fontWeight: 300, lineHeight: "18px", color: "#666666" },
  revD:  { fontSize: "12.6px", fontWeight: 500, lineHeight: "14.4px", color: "#444444" },
};

function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex items-center" style={{ fontSize: size, lineHeight: 1 }}>
      {[1, 2, 3, 4, 5].map((i) => <span key={i} style={{ color: i <= rating ? PINK : "#C7C7C7" }}>★</span>)}
    </span>
  );
}

function fmtAudio(sec: number) {
  if (!isFinite(sec)) return "0:00";
  return `${Math.floor(sec / 60)}:${Math.floor(sec % 60).toString().padStart(2, "0")}`;
}

/* Review text: clamped only when it actually overflows. "View all reviews"
   and other links are deliberately left untouched. */
function ReviewText({ text, link, lines, lineHeight, pClassName, pStyle, variant }: {
  text: string | null; link: string | null; lines: number; lineHeight: number;
  pClassName: string; pStyle: React.CSSProperties; variant: "carousel" | "list";
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setOverflow(el.scrollHeight > lines * lineHeight + 2);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, [text, lines, lineHeight]);

  const clamped = link === "Read more" && !expanded;
  return (
    <>
      <p ref={ref} className={pClassName} style={{
        ...pStyle,
        ...(clamped ? { maxHeight: lines * lineHeight, overflow: "hidden" as const } : {}),
      }}>{text}</p>
      {link === "Read more" && overflow && (
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}
          className={variant === "carousel" ? "px-3 flex items-center gap-1" : "mt-2 inline-flex items-center gap-1"}
          style={variant === "carousel"
            ? { fontSize: "14.4px", fontWeight: 400, lineHeight: "13.5px", color: "#222222", margin: "2px 0px 0px" }
            : { fontSize: "12.6px", fontWeight: 500, lineHeight: "14.4px", color: "#222222" }}>
          {expanded ? "Read less" : "Read more"}
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
            style={{ transform: expanded ? "rotate(180deg)" : "none", transition: "transform .2s" }}><path d="M6 9l6 6 6-6" /></svg>
        </button>
      )}
      {link && link !== "Read more" && (
        <a href="#" className="inline-block" style={{ fontSize: "13.5px", fontWeight: 300, color: "#0F43BD", lineHeight: "18px" }}>{link}</a>
      )}
    </>
  );
}

/* Minimal audio player — play / seek / total time. */
function AudioPlayer({ src, variant }: { src: string; variant: "carousel" | "list" }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (a.paused) { void a.play(); setPlaying(true); }
    else { a.pause(); setPlaying(false); }
  };
  const progress = duration > 0 ? (time / duration) * 100 : 0;
  return (
    <>
      <div className={`flex items-center gap-2.5 ${variant === "carousel" ? "px-3" : ""}`} style={{ marginTop: variant === "carousel" ? 10 : 8 }}>
        <button type="button" onClick={toggle} aria-label={playing ? "Pause review audio" : "Play review audio"}
          className="shrink-0 flex items-center justify-center rounded-full transition-transform active:scale-95"
          style={{ width: 26, height: 26, background: PINK }}>
          {playing
            ? <svg width="10" height="10" viewBox="0 0 12 12" fill="#fff"><rect x="2" y="1.5" width="3" height="9" rx="1" /><rect x="7" y="1.5" width="3" height="9" rx="1" /></svg>
            : <svg width="10" height="10" viewBox="0 0 12 12" fill="#fff"><path d="M3 1.8v8.4L10.5 6z" /></svg>}
        </button>
        <input type="range" min={0} max={duration || 1} step={0.05} value={time}
          onChange={(e) => { const a = ref.current; const v = Number(e.target.value); if (a) a.currentTime = v; setTime(v); }}
          aria-label="Seek review audio" className="wa-seek flex-1 min-w-0"
          style={{ appearance: "none", height: 3, borderRadius: 3, outline: "none", cursor: "pointer",
            background: `linear-gradient(to right, ${PINK} ${progress}%, #E5E7EB ${progress}%)` }} />
        <span style={{ fontSize: "10.8px", color: "#666666", fontVariantNumeric: "tabular-nums" }} className="shrink-0">{fmtAudio(time)} / {fmtAudio(duration)}</span>
      </div>
      <audio ref={ref} src={src} preload="metadata" className="hidden"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
    </>
  );
}

/* The header-right 60px bordered thumbnail (Figma node 2205:91) plus
   everything that belongs inside a review card. */
function ReviewContent({ r, variant }: { r: Review; variant: "carousel" | "list" }) {
  const photo = r.media?.find((m) => m.type === "image")?.url ?? null;
  const audio = r.media?.find((m) => m.type === "audio")?.url ?? null;
  const [lightbox, setLightbox] = useState<string | null>(null);
  const padRight = photo ? THUMB_SIZE + 18 : undefined;
  const avatarSize = variant === "carousel" ? 36 : 38;
  const avatar = r.avatar ? (
    <div className="shrink-0 rounded-full overflow-hidden" style={{ width: avatarSize, height: avatarSize }}>
      <Image src={r.avatar} alt={r.name} width={avatarSize} height={avatarSize} className="w-full h-full object-cover" />
    </div>
  ) : (
    <div className="shrink-0 rounded-full flex items-center justify-center text-white font-display" style={{ width: avatarSize, height: avatarSize, background: "#8B5CF6", fontSize: "16px", fontWeight: 500 }}>{r.initial}</div>
  );
  const { text, showEnglish, canTranslate, loading, failed, sourceLang, toggle } = useReviewTranslation(r);
  const reviewText = (
    <ReviewText text={text} link={r.link}
      lines={variant === "carousel" ? 4 : 3} lineHeight={variant === "carousel" ? 20 : 25.2}
      pClassName={variant === "carousel" ? "px-3 mt-2" : "mt-2"}
      pStyle={variant === "carousel" ? { fontSize: "12.6px", fontWeight: 300, lineHeight: "20px", color: "#444444" } : T.body}
      variant={variant} />
  );
  const translateControl = canTranslate && (
    <div className={variant === "carousel" ? "px-3 mt-1" : "mt-1.5"}
      style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <button type="button" onClick={() => void toggle()}
        style={{ fontSize: variant === "carousel" ? "11.7px" : "12.6px", fontWeight: 500, color: "#0F43BD", textDecoration: "underline", textUnderlineOffset: 2 }}>
        {loading ? "Translating…" : showEnglish ? "Show original" : "Translate to English"}
      </button>
      {showEnglish && <span style={{ fontSize: "10.8px", color: "#666666" }}>Translated from {sourceLang}</span>}
      {failed && !showEnglish && <span style={{ fontSize: "10.8px", color: "#B42318" }}>Translation unavailable</span>}
    </div>
  );

  return (
    <>
      {photo && (
        <BorderedThumb src={photo} alt={`${r.name}'s review`}
          style={{ right: variant === "carousel" ? 10 : 0, top: variant === "carousel" ? 8 : 0 }}
          onOpen={() => setLightbox(photo)} />
      )}
      {variant === "carousel" ? (
        <>
          <div className="flex gap-2.5 px-3" style={padRight ? { paddingRight: padRight } : undefined}>
            {avatar}
            <div className="min-w-0">
              <div style={{ fontSize: "13.5px", fontWeight: 600, lineHeight: "18px", color: "#444444" }}>{r.name}</div>
              <div style={{ fontSize: "10.8px", fontWeight: 300, lineHeight: "18px", color: "#666666" }}>{r.date}</div>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 mt-1.5">
            <Stars rating={r.rating ?? 0} size={12} />
            <span style={{ color: PINK, fontSize: "12.6px", fontWeight: 500 }}>{r.rating ?? 0}/5</span>
          </div>
          {reviewText}
        </>
      ) : (
        <>
          <div className="flex gap-3" style={padRight ? { paddingRight: padRight } : undefined}>
            {avatar}
            <div className="min-w-0 flex-1">
              <div style={T.revN}>{r.name}</div>
              <div style={T.revM}>{r.date}</div>
              <div className="flex items-center gap-2 mt-1">
                <Stars rating={r.rating ?? 0} size={13} />
                <span style={{ color: PINK, fontSize: "13.5px", fontWeight: 500, lineHeight: "18px" }}>{r.rating ?? 0}/5</span>
              </div>
            </div>
          </div>
          {reviewText}
        </>
      )}
      {translateControl}
      {audio && <AudioPlayer src={audio} variant={variant} />}
      {lightbox && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-8" style={{ background: "rgba(0,0,0,.85)" }} onClick={() => setLightbox(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt="Review photo" className="max-w-full max-h-full rounded-lg" />
          <button type="button" className="absolute top-6 right-6 text-white" aria-label="Close" style={{ fontSize: 24 }}>×</button>
        </div>
      )}
    </>
  );
}

export default function ExperienceClient({ initialReviews }: { initialReviews: Review[] }) {
  const [showNav, setShowNav] = useState(false);
  const [headerSolid, setHeaderSolid] = useState(false);
  const [active, setActive] = useState("Reviews");
  const [sort, setSort] = useState("Most relevant");
  const [sortOpen, setSortOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [filters, setFilters] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string[]>(["Highlights", "Inclusions", "Cancellation policy", "Reviews"]);
  const [showAll, setShowAll] = useState(false);
  const [reviews, setReviews] = useState<Review[]>(initialReviews);

  /* The carousel is a real scroll container, so the browser owns the physics:
     two-finger trackpad swipe, horizontal wheel and touch scrolling all get
     native momentum and rubber-banding, then CSS scroll-snap settles on a
     card. JavaScript only adds click-and-drag (which native scrolling doesn't
     cover on desktop) and the arrow buttons. */
  const carouselRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; startScroll: number; pointerId: number } | null>(null);
  const swallowClickRef = useRef(false);
  const [dragging, setDragging] = useState(false);

  const scrollCarousel = useCallback((dir: -1 | 1) => {
    carouselRef.current?.scrollBy({ left: dir * CAROUSEL_STEP, behavior: "smooth" });
  }, []);

  const onCarouselPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return; // touch scrolls natively
    if ((e.target as Element).closest("button, input, a, audio")) return;
    const el = carouselRef.current;
    if (!el) return;
    dragRef.current = { startX: e.clientX, startScroll: el.scrollLeft, pointerId: e.pointerId };
    swallowClickRef.current = false;
    setDragging(true);
    el.style.scrollSnapType = "none"; // don't let snapping fight the drag
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onCarouselPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const el = carouselRef.current;
    if (!d || !el || d.pointerId !== e.pointerId) return;
    el.scrollLeft = d.startScroll - (e.clientX - d.startX);
  };
  const onCarouselPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const el = carouselRef.current;
    if (!d || !el || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    dragRef.current = null;
    setDragging(false);
    el.style.scrollSnapType = "";
    // A deliberate drag steps one card; a tiny one falls back to where it was.
    const startIdx = Math.round(d.startScroll / CAROUSEL_STEP);
    const idx = Math.abs(dx) >= 50 ? startIdx + (dx < 0 ? 1 : -1) : startIdx;
    if (Math.abs(dx) >= 50) {
      swallowClickRef.current = true;
      window.setTimeout(() => { swallowClickRef.current = false; }, 0);
    }
    el.scrollTo({ left: idx * CAROUSEL_STEP, behavior: "smooth" });
  };
  const onCarouselPointerCancel = () => {
    const el = carouselRef.current;
    dragRef.current = null;
    setDragging(false);
    if (el) el.style.scrollSnapType = "";
  };

  /* After any scroll gesture (trackpad momentum, touch, drag) ease the rail
     onto the nearest card. CSS scroll-snap does this natively too; this keeps
     the resting position consistent for wheel gestures that don't finalise
     the native snap. */
  useEffect(() => {
    const el = carouselRef.current;
    if (!el) return;
    let timer: number | undefined;
    const settle = () => {
      if (el.style.scrollSnapType === "none") return; // mid drag
      const target = Math.round(el.scrollLeft / CAROUSEL_STEP) * CAROUSEL_STEP;
      if (Math.abs(target - el.scrollLeft) > 1) el.scrollTo({ left: target, behavior: "smooth" });
    };
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, 140);
    };
    el.addEventListener("scroll", schedule, { passive: true });
    el.addEventListener("scrollend", schedule);
    return () => {
      el.removeEventListener("scroll", schedule);
      el.removeEventListener("scrollend", schedule);
      window.clearTimeout(timer);
    };
  }, []);

  const [highlightNew, setHighlightNew] = useState(false);

  /* The WhatsApp flow hands the published record to this page directly. Its
     server read can briefly trail the primary in another region, so this
     avoids waiting for replication before the new review is visible. */
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("echo-last-review");
      if (raw) {
        const last = JSON.parse(raw) as Review;
        if (last?.id && !initialReviews.some((r) => r.id === last.id)) {
          setReviews([last, ...initialReviews]);
        }
        sessionStorage.removeItem("echo-last-review");
      }
    } catch { /* private mode or malformed payload */ }
  }, [initialReviews]);

  /* Reviews are server-rendered into the initial HTML. Arriving from the
     WhatsApp flow only needs to scroll to the card and pulse it briefly.
     The mobile and desktop layouts both render ids like "review-carousel";
     pick the copy that is actually visible. */
  useEffect(() => {
    const isNew = new URLSearchParams(window.location.search).get("newReview") === "1";
    if (!isNew) return;
    const t = setTimeout(() => {
      const el = visibleById("review-carousel");
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY - 90;
        window.scrollTo({ top, behavior: "smooth" });
      }
      setHighlightNew(true);
      setTimeout(() => setHighlightNew(false), 4000);
    }, 150);
    return () => clearTimeout(t);
  }, []);

  /* Section nav appears only after scrolling past the hero, tracks active section */
  useEffect(() => {
    const onScroll = () => {
      const tickets = document.getElementById(slug("My tickets"));
      const ticketsBottom = tickets ? tickets.getBoundingClientRect().bottom + window.scrollY : Infinity;
      setShowNav(window.scrollY > 160 && window.scrollY < ticketsBottom - 80);
      setHeaderSolid(window.scrollY > 40);
      const probe = window.scrollY + 140;
      let current = SECTIONS[0];
      SECTIONS.forEach((s) => {
        const el = document.getElementById(slug(s));
        if (el && el.offsetTop <= probe) current = s;
      });
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const toggleFilter = (f: string) => setFilters((p) => p.includes(f) ? p.filter((x) => x !== f) : [...p, f]);
  const toggleSection = (s: string) => setExpanded((p) => p.includes(s) ? p.filter((x) => x !== s) : [...p, s]);

  /* The list is the complete feed, including the review currently featured in
     the carousel — otherwise "Show all reviews" would silently drop one. */
  const visibleReviews = useMemo(() => {
    let list = [...reviews];
    if (filters.includes("With images")) list = list.filter((r) => r.media?.some((m) => m.type === "image"));
    if (filters.includes("4+ stars")) list = list.filter((r) => (r.rating ?? 0) >= 4);
    if (filters.includes("3 stars")) list = list.filter((r) => r.rating === 3);
    if (filters.includes("<3 stars")) list = list.filter((r) => (r.rating ?? 5) < 3);
    if (sort === "Most recent") list.sort((a, b) => a.daysAgo - b.daysAgo);
    return showAll ? list : list.slice(0, 3);
  }, [filters, sort, showAll, reviews]);

  const scrollTo = useCallback((id: string) => {
    scrollToElement(visibleById(slug(id)), 124);
  }, []);

  /* Carousel CTA: open the reviews section, expand the list to every stored
     review, then bring that section into view. */
  const showAllReviews = useCallback(() => {
    setExpanded((prev) => (prev.includes("Reviews") ? prev : [...prev, "Reviews"]));
    setShowAll(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => scrollToElement(visibleById("reviews"), 90));
    });
  }, []);

  /* Simple functional calendar for the current month */
  const [calMonth, setCalMonth] = useState(new Date(2026, 11, 1));
  const daysInMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 0).getDate();
  const firstDay = new Date(calMonth.getFullYear(), calMonth.getMonth(), 1).getDay();

  return (
    <div className="bg-white antialiased" style={{ color: "#444444" }}>
      {/* Desktop layout: display:contents above 768px, hidden on mobile. */}
      <div className="hidden md:contents">
      {/* ============ HEADER ============ */}
      <header data-solid={headerSolid} className="sticky top-0 z-50 bg-white" style={{ height: 75 }}>
        <div className="container-echo h-full flex items-center justify-between">
          <div className="shrink-0 cursor-pointer">
            <Image src="/images/logo.svg" alt="headout" width={138} height={20} priority />
          </div>
          <div className="hidden md:block flex-1 max-w-[365px] mx-10">
            <div className="relative">
              <input placeholder="Search for experiences and cities" aria-label="Search all experiences and destinations"
                className="w-full bg-[#F8F8F8] border-0 focus:outline-none"
                style={{ height: 41, borderRadius: 8, fontSize: "13.5px", fontWeight: 300, color: "#444444", padding: "0px 61.2px 0px 16px" }} />
              <svg className="absolute right-[15px] top-1/2 -translate-y-1/2 text-[#444444]" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>
              </svg>
            </div>
          </div>
          <div className="flex items-center gap-3" style={{ fontSize: "12.6px", color: "#444444" }}>
            <span className="hidden md:flex items-center gap-1 cursor-pointer"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>English</span>
            <span className="hidden md:block w-px h-3 bg-[#E5E7EB] mx-1" />
            <span className="hidden md:block cursor-pointer">USD</span>
            <span className="hidden md:block w-px h-3 bg-[#E5E7EB] mx-1" />
            <a href="#" className="hidden md:flex items-center gap-1 cursor-pointer"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 015 0c0 2-2.5 2-2.5 4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>Help</a>
            <span className="hidden md:block w-px h-3 bg-[#E5E7EB] mx-1" />
            <a href="#" className="hidden md:block border border-[#E5E7EB] bg-white px-3 py-1.5 cursor-pointer hover:bg-gray-50" style={{ borderRadius: 4 }}>Sell on Headout</a>
            <Image src="/images/avatar-1.jpg" alt="sahil.kumar" width={36} height={36} className="rounded-full object-cover cursor-pointer" />
            <div data-mobile-header className="md:hidden ml-auto flex items-center gap-4 text-white">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
              <span style={{ fontSize: 14 }}>EN</span>
              <span style={{ fontSize: 14 }}>USD</span>
            </div>
          </div>
        </div>
      </header>

      {/* ============ SECTION NAV — appears only when scrolled, anchored + active tracking ============ */}
      <nav aria-label="Page sections"
        className={`fixed left-0 right-0 z-40 bg-white border-b border-[#E2E2E2] transition-all duration-300 ${showNav ? "opacity-100 translate-y-0 pointer-events-auto" : "opacity-0 -translate-y-full pointer-events-none"}`}
        style={{ top: 75 }}>
        <div className="container-echo flex items-center gap-6 h-9 overflow-x-auto whitespace-nowrap">
          {SECTIONS.map((s) => (
            <button key={s} type="button" onClick={() => scrollTo(s)}
              className="h-full flex items-center shrink-0 border-b-2"
              style={{ ...T.nav, borderColor: active === s ? "#222222" : "transparent", color: active === s ? "#444444" : "#666666" }}>
              {s}
            </button>
          ))}
        </div>
      </nav>

      <main className="container-echo pb-16" style={{ paddingTop: showNav ? 36 : 0 }}>
        {/* BREADCRUMB */}
        <div data-breadcrumb className="pt-4 pb-3 flex items-center gap-2 flex-wrap" style={T.crumb}>
          {["Home", "New York", "Places to visit in New York", "…", "Edge NYC"].map((c, i) => (
            <span key={i} className="flex items-center gap-2">
              <a href="#" className="underline underline-offset-2">{c}</a><span className="text-[#9CA3AF]">›</span>
            </span>
          ))}
          <span className="truncate">Edge NYC Observation Deck Tick…</span>
        </div>

        {/* RATING + TITLE */}
        <div data-rating-line className="flex items-center gap-2 mb-3" style={{ fontSize: "13.5px" }}>
          <span style={{ color: PINK, fontWeight: 500 }}>★ 4.5</span>
          <span style={{ color: PINK, fontSize: "12.6px", fontWeight: 300 }}>(6,604)</span>
          <span className="text-[#9CA3AF]">•</span>
          <a href="#" style={{ color: "#444444", fontSize: "13.5px", fontWeight: 300, lineHeight: "18px" }}>Observation Decks</a>
        </div>
        <h1 style={{ ...T.h1, marginTop: 12, marginBottom: 0, maxWidth: 893 }}>
          Edge NYC Observation Deck Tickets:Timed Entry, Flexible &amp; Priority Access Options
        </h1>

        {/* HERO GALLERY */}
        <div data-hero-gallery className="flex flex-col md:flex-row gap-2 mt-6">
          <div data-hero-main className="relative w-full md:w-[540px] h-[220px] md:h-[338px] shrink-0 overflow-hidden" style={{ borderRadius: "14.4px 0px 0px 14.4px" }}>
            <Image src="/images/hero-main.jpg" alt="Edge Observation Deck" fill sizes="(max-width:768px) 100vw, 540px" className="object-cover" priority style={{ borderRadius: "14.4px 0px 0px 14.4px" }} />
            <div data-hero-dots className="md:hidden absolute bottom-3 left-4 z-10 flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((d) => (
                <button key={d} type="button" aria-label={`Show image ${d}`} data-hero-dot={d}
                  className="rounded-full"
                  style={{ width: d === 1 ? 18 : 6, height: 6, background: d === 1 ? "#fff" : "rgba(255,255,255,.5)" }} />
              ))}
            </div>
          </div>
          <div data-hero-grid className="grid grid-cols-2 grid-rows-2 gap-2 flex-1 h-[220px] md:h-auto">
            {[1, 2, 3, 4].map((n) => {
              const corner = n === 2 ? "0px 14.4px 0px 0px" : n === 4 ? "0px 0px 14.4px 0px" : "0px";
              return (
              <div key={n} data-hero-cell={n} className="relative w-full h-full overflow-hidden" style={{ borderRadius: corner }}>
                <Image src={`/images/hero-${n}.jpg`} alt={`Gallery ${n}`} fill sizes="262px" className="object-cover" style={{ borderRadius: corner }} />
                {n === 2 && (
                  <button className="absolute top-2 right-2 bg-white/95 border border-[#E5E7EB] shadow px-2.5 py-1.5 flex items-center gap-1.5" style={{ borderRadius: 4, fontSize: "12.6px", fontWeight: 500, color: "#444444" }}>
                    <svg width="12" height="12" viewBox="0 0 16 16" fill="none"><path stroke="#444" strokeLinecap="round" strokeLinejoin="round" d="M12.667 2H3.333C2.597 2 2 2.597 2 3.333v9.334C2 13.403 2.597 14 3.333 14h9.334c.736 0 1.333-.597 1.333-1.333V3.333C14 2.597 13.403 2 12.667 2z"/></svg>
                    View all images
                  </button>
                )}
              </div>
              );
            })}
          </div>
        </div>

        {/* TWO COLUMN */}
        <div className="flex flex-col md:flex-row gap-6 mt-6">
          <div className="flex-1 min-w-0">
            <div data-feature-grid className="grid grid-cols-2 gap-x-6 gap-y-5 py-5">
              {FEATURES.map((f) => (
                <div key={f.title} className="flex items-start gap-2">
                  <Image src={f.icon} alt="" width={18} height={18} className="shrink-0 mt-0.5" />
                  <div><div style={T.featT}>{f.title}</div><div style={T.featD}>{f.desc}</div></div>
                </div>
              ))}
            </div>

            {/* Review carousel */}
            <section id="review-carousel" className="pb-2 pt-4">
              <div data-carousel-head className="flex items-center justify-between" style={{ lineHeight: "18px", marginBottom: 24, padding: "0 4px" }}>
                <div className="flex items-center gap-2.5" style={{ color: PINK, fontSize: "13.5px", fontWeight: 500 }}>
                  <span>★</span><span>4.5/5</span>
                  <span className="text-[#666666]" style={{ fontWeight: 300 }}>(6,604)</span>
                </div>
                <div className="flex items-center gap-3">
                  <button type="button" onClick={showAllReviews} className="underline underline-offset-2" style={{ fontSize: "12.6px", fontWeight: 300, lineHeight: "14.4px", color: "#444444", marginRight: 4 }}>Show all 6.5K reviews</button>
                  <button aria-label="Previous slide" onClick={() => scrollCarousel(-1)}
                    className="w-7 h-7 rounded-full border border-[#E2E2E2] bg-white flex items-center justify-center hover:bg-gray-50">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#444444" strokeWidth="1.5"><path d="M15 18l-6-6 6-6"/></svg>
                  </button>
                  <button aria-label="Next slide" onClick={() => scrollCarousel(1)}
                    className="w-7 h-7 rounded-full border border-[#E2E2E2] bg-white flex items-center justify-center hover:bg-gray-50">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#444444" strokeWidth="1.5"><path d="M9 18l6-6-6-6"/></svg>
                  </button>
                </div>
              </div>
              <div data-carousel-window ref={carouselRef} className="no-scrollbar overflow-x-auto px-2 -mx-2"
                style={{ paddingTop: 6, paddingBottom: 10, scrollSnapType: "x mandatory",
                  scrollPaddingLeft: 8, overscrollBehaviorX: "contain",
                  cursor: dragging ? "grabbing" : "grab", userSelect: dragging ? "none" : undefined }}
                onPointerDown={onCarouselPointerDown} onPointerMove={onCarouselPointerMove}
                onPointerUp={onCarouselPointerEnd} onPointerCancel={onCarouselPointerCancel}
                onClickCapture={(e) => {
                  if (swallowClickRef.current) { e.preventDefault(); e.stopPropagation(); swallowClickRef.current = false; }
                }}
                onDragStart={(e) => e.preventDefault()}>
                <div data-carousel-track className="flex gap-7">
                  {reviews.map((r, i) => (
                    <div key={r.id ?? r.name} data-carousel-card className="bg-white" style={{
                      width: 341, minWidth: 341, borderRadius: 12, padding: "12px 0px 12px", position: "relative",
                      scrollSnapAlign: "start",
                      boxShadow: "rgba(227,227,227,0.5) 0px -4px 0px 0px inset, rgb(226,226,226) 0px 2px 6px -2px, rgb(226,226,226) 0px 0px 0px 1px",
                      ...(highlightNew && i === 0 && r.channel !== "seed" ? { outline: "2px solid #128C7E", animation: "waPulseGlow 1.2s ease-in-out infinite" } : {}),
                    }}>
                      <ReviewContent r={r} variant="carousel" />
                    </div>
                  ))}
                  {/* Trailing spacer: scroll containers ignore end padding, so
                      this keeps the last card's right border/shadow unclipped.
                      The negative margin cancels the flex gap before it. */}
                  <div aria-hidden style={{ flex: "0 0 8px", marginLeft: -CAROUSEL_GAP, pointerEvents: "none" }} />
                </div>
              </div>
            </section>

            {/* Highlights */}
            <section id="highlights" className="py-6 border-t border-[#E5E7EB]">
              <button onClick={() => toggleSection("Highlights")} className="w-full flex items-center justify-between mb-3">
                <h2 style={T.h2}>Highlights</h2>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.5"
                  style={{ transform: expanded.includes("Highlights") ? "rotate(180deg)" : "none", transition: "transform .2s" }}><path d="M18 15l-6-6-6 6"/></svg>
              </button>
              {expanded.includes("Highlights") && (
                <ul className="space-y-2.5">
                  {HIGHLIGHTS.map((h) => <li key={h} className="flex gap-2" style={T.body}><span className="mt-[3px]">•</span><span>{h}</span></li>)}
                </ul>
              )}
            </section>

            {/* Inclusions */}
            <section id="inclusions" className="py-6 border-t border-[#E5E7EB]">
              <button onClick={() => toggleSection("Inclusions")} className="w-full flex items-center justify-between mb-3">
                <h2 style={T.h2}>Inclusions</h2>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.5"
                  style={{ transform: expanded.includes("Inclusions") ? "rotate(180deg)" : "none", transition: "transform .2s" }}><path d="M18 15l-6-6-6 6"/></svg>
              </button>
              {expanded.includes("Inclusions") && (
                <ul className="space-y-2">
                  {INCLUSIONS.map((inc, i) => (
                    <li key={i}>
                      <div className="flex gap-2" style={{ ...T.body, fontWeight: inc.label === "Access to:" ? 400 : 300, margin: inc.label === "Access to:" ? "7.2px 0px 9px" : "0px" }}>
                        <span className="shrink-0 font-bold" style={{ color: CHECK }}>✓</span><span>{inc.label}</span>
                      </div>
                      {inc.children && <ul className="ml-6 mt-1 space-y-1.5">
                        {inc.children.map((c) => <li key={c} className="flex gap-2" style={T.body}><span className="shrink-0 font-bold" style={{ color: CHECK }}>✓</span><span>{c}</span></li>)}
                      </ul>}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Cancellation */}
            <section id="cancellation-policy" className="py-6 border-t border-[#E5E7EB]">
              <button onClick={() => toggleSection("Cancellation policy")} className="w-full flex items-center justify-between mb-3">
                <h2 style={T.h2}>Cancellation policy</h2>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.5"
                  style={{ transform: expanded.includes("Cancellation policy") ? "rotate(180deg)" : "none", transition: "transform .2s" }}><path d="M18 15l-6-6-6 6"/></svg>
              </button>
              {expanded.includes("Cancellation policy") && <p style={T.body}>You can cancel these tickets up to 24 hours before the experience begins and get a full refund.</p>}
            </section>

            {/* ============ REVIEWS ============ */}
            <section id="reviews" className="py-6 border-t border-[#E5E7EB]">
              <button onClick={() => toggleSection("Reviews")} className="w-full flex items-center justify-between mb-4">
                <h2 style={T.h2}>Reviews</h2>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.5"
                  style={{ transform: expanded.includes("Reviews") ? "rotate(180deg)" : "none", transition: "transform .2s" }}><path d="M18 15l-6-6-6 6"/></svg>
              </button>
              {expanded.includes("Reviews") && (
                <>
                  <div className="flex gap-8">
                    <div className="shrink-0">
                      <div className="flex items-center gap-1" style={{ color: PINK, fontSize: "13.5px", fontWeight: 500, lineHeight: "18px" }}><span>★</span><span>4.5</span></div>
                      <div style={{ color: PINK, fontSize: "12.6px", fontWeight: 300, lineHeight: "14.4px", marginBottom: 4 }}>6,604 reviews</div>
                      <div className="flex items-center gap-1" style={{ color: "#222222", fontSize: "10.8px", fontWeight: 300, lineHeight: "14.4px" }}>
                        How do we collect reviews? <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>
                      </div>
                    </div>
                    <div className="flex-1 space-y-[3px] max-w-[320px]">
                      {[{ r: 5, c: "4.7K", w: "100%" }, { r: 4, c: "1.1K", w: "24%" }, { r: 3, c: "361", w: "8%" }, { r: 2, c: "109", w: "5%" }, { r: 1, c: "234", w: "6%" }].map((row) => (
                        <div key={row.r} className="flex items-center gap-2">
                          <Stars rating={row.r} size={12} />
                          <div className="flex-1 h-[7px] bg-[#E2E2E2] overflow-hidden" style={{ borderRadius: 3 }}><div className="h-full" style={{ width: row.w, background: PINK }} /></div>
                          <span className="w-9 text-right" style={{ fontSize: "10.8px", color: "#666666", lineHeight: "14.4px" }}>{row.c}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div data-review-flags className="mt-5 flex items-center gap-3 px-4" style={{ background: "linear-gradient(269.83deg, rgba(255,230,248,0.4) 14.94%, rgba(243,230,255,0.4) 92.53%)", height: 58, borderRadius: 4 }}>
                    <div data-flag-strip className="flex -space-x-1 shrink-0">
                      {["gb", "it", "ca", "de", "fr", "il", "mx", "es", "pr", "ar"].map((f) => <Image key={f} src={`/images/flag-${f}.svg`} alt={f} width={30} height={23} className="border border-white" style={{ borderRadius: 2 }} />)}
                    </div>
                    <span data-flag-copy className="flex-1" style={{ fontSize: "12.6px", color: "#444444", lineHeight: "18px" }}>Guests from <b style={{ color: "#222222", fontWeight: 500 }}>United Kingdom, Italy, Canada</b> and over 55 countries have loved this experience</span>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill={PINK} opacity="0.25"><path d="M12 21s-7-4.5-9.5-9C.5 8 3 4.5 6.5 4.5 9 4.5 11 6 12 7.5c1-1.5 3-3 5.5-3C21 4.5 23.5 8 21.5 12 19 16.5 12 21 12 21z"/></svg>
                  </div>

                  {/* Filter pills + functional sort dropdown */}
                  <div data-filter-row className="flex flex-wrap items-center gap-2 mt-5">
                    <div className="relative">
                      <button onClick={() => setSortOpen(!sortOpen)} aria-expanded={sortOpen}
                        className="flex items-center gap-1.5 bg-white border border-[#E2E2E2]"
                        style={{ fontSize: "12.6px", fontWeight: 500, lineHeight: "14.4px", color: "#444444", borderRadius: 20, padding: "6px 12px", height: 32 }}>
                        {sort}
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ transform: sortOpen ? "rotate(180deg)" : "none" }}><path d="M6 9l6 6 6-6"/></svg>
                      </button>
                      {sortOpen && (
                        <div className="absolute left-0 top-9 z-30 bg-white border border-[#E5E7EB] shadow-lg py-1 w-[170px]" style={{ borderRadius: 8 }}>
                          {["Most relevant", "Most recent"].map((o) => (
                            <button key={o} onClick={() => { setSort(o); setSortOpen(false); }} className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-gray-50" style={{ fontSize: "12.6px", color: "#444444" }}>
                              {o}
                              <span className="w-4 h-4 rounded-full border flex items-center justify-center" style={{ borderColor: sort === o ? "#8000FF" : "#C7C7C7" }}>
                                {sort === o && <span className="w-2 h-2 rounded-full" style={{ background: "#8000FF" }} />}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    {["With images", "4+ stars", "3 stars", "<3 stars"].map((f) => (
                      <button key={f} onClick={() => toggleFilter(f)} aria-pressed={filters.includes(f)}
                        className="flex items-center gap-1.5 border"
                        style={{ fontSize: "12.6px", fontWeight: 500, lineHeight: "14.4px", borderRadius: 20, padding: "6px 12px", height: 32,
                          background: filters.includes(f) ? "#F3E8FF" : "#FFFFFF", color: filters.includes(f) ? "#6D28D9" : "#444444", borderColor: filters.includes(f) ? "#C4B5FD" : "#E2E2E2" }}>
                        {f === "With images" && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>}
                        {f}
                      </button>
                    ))}
                  </div>

                  {/* Review cards — 20px above/below each gives a 40px gap
                      (was 24px) with a thin separator centred between cards. */}
                  <div className="mt-5">
                    {visibleReviews.map((r) => (
                      <div key={r.name} className="relative py-5 border-b border-[#E2E2E2] first:pt-0">
                        <ReviewContent r={r} variant="list" />
                      </div>
                    ))}
                    {visibleReviews.length === 0 && <p className="py-4" style={T.body}>No reviews match the selected filters.</p>}
                  </div>

                  <div className="flex justify-start mt-6">
                    <button onClick={() => setShowAll(!showAll)} style={{ fontSize: "14.4px", fontWeight: 500, lineHeight: "18px", color: "#444444", marginBottom: 2 }}>
                      {showAll ? "Show fewer reviews" : "Show more reviews"}
                    </button>
                  </div>
                </>
              )}
            </section>

            {/* Accordion sections */}
            {["Your experience", "Operating hours", "Know before you go", "My tickets"].map((s) => (
              <section key={s} id={slug(s)} className="py-6 border-t border-[#E5E7EB]">
                <button onClick={() => toggleSection(s)} className="w-full flex items-center justify-between">
                  <h2 style={T.h2}>{s}</h2>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.5"
                    style={{ transform: expanded.includes(s) ? "rotate(180deg)" : "none", transition: "transform .2s" }}><path d="M18 15l-6-6-6 6"/></svg>
                </button>
                {expanded.includes(s) && <p className="mt-3" style={T.body}>{
                  s === "Your experience" ? "Visit Edge NYC, the highest outdoor sky deck in the Western Hemisphere, located at 30 Hudson Yards." :
                  s === "Operating hours" ? "Daily: 7:00 AM – 11:00 PM (last entry 10:00 PM). Hours may vary by season." :
                  s === "Know before you go" ? "All guests must pass through security screening. Large bags and outside food are not permitted." :
                  "Your e-ticket will be sent to your email. Present it on your mobile device at the entrance."
                }</p>}
              </section>
            ))}
          </div>

          {/* RIGHT COLUMN */}
          <aside className="w-full md:w-[346px] shrink-0">
            <div className="md:sticky md:top-[124px] space-y-3">
              <div data-booking-card className="border border-[#E5E7EB] bg-white" style={{ borderRadius: 16, padding: "16.2px 20px" }}>
                <div style={{ fontSize: "13.5px", fontWeight: 300, lineHeight: "18px", color: "#666666", marginBottom: 2 }}>from</div>
                <div className="font-display" style={{ fontSize: "21.6px", fontWeight: 500, lineHeight: "23.76px", color: "#444444", marginBottom: 16 }}>$47.91</div>

                {/* Functional date picker dropdown */}
                <div className="relative">
                  <button onClick={() => setDateOpen(!dateOpen)} aria-expanded={dateOpen}
                    className="w-full flex items-center justify-between border border-[#E2E2E2] bg-white px-3 text-left"
                    style={{ borderRadius: 12, height: 43, fontSize: "12.96px", fontWeight: 300, color: "#222222" }}>
                    {selectedDate || "Select a date"}
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="1.5"><path d="M6 9l6 6 6-6"/></svg>
                  </button>
                  {dateOpen && (
                    <div className="absolute left-0 right-0 top-11 z-30 bg-white border border-[#E5E7EB] shadow-lg p-3" style={{ borderRadius: 12 }}>
                      <div className="flex items-center justify-between mb-2">
                        <button onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))} className="px-2 py-1 hover:bg-gray-100" style={{ borderRadius: 4 }}>‹</button>
                        <span className="font-medium" style={{ fontSize: "12.6px" }}>{calMonth.toLocaleString("en-US", { month: "long", year: "numeric" })}</span>
                        <button onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))} className="px-2 py-1 hover:bg-gray-100" style={{ borderRadius: 4 }}>›</button>
                      </div>
                      <div className="grid grid-cols-7 text-center" style={{ fontSize: "11px", color: "#666666" }}>
                        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i} className="py-1">{d}</span>)}
                      </div>
                      <div className="grid grid-cols-7 text-center gap-y-1" style={{ fontSize: "12px" }}>
                        {Array.from({ length: firstDay }).map((_, i) => <span key={`b${i}`} />)}
                        {Array.from({ length: daysInMonth }).map((_, i) => {
                          const day = i + 1;
                          const label = `${calMonth.toLocaleString("en-US", { month: "short" })} ${day}, ${calMonth.getFullYear()}`;
                          return <button key={day} onClick={() => { setSelectedDate(label); setDateOpen(false); }}
                            className="h-7 hover:bg-[#F3E8FF]" style={{ borderRadius: 6, color: selectedDate === label ? "#FFFFFF" : "#444444", background: selectedDate === label ? "#8000FF" : "transparent" }}>{day}</button>;
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <button className="w-full mt-3 flex items-center justify-center"
                  style={{ background: "#8000FF", border: "1px solid #7300E5", borderRadius: 12, padding: "12px 16px", height: 46, fontSize: "14.4px", fontWeight: 500, lineHeight: "18px", color: "#FFFFFF" }}>
                  Check availability
                </button>
              </div>

              {/* headout promise */}
              <div className="border border-transparent" style={{ borderRadius: 12, padding: 20, background: "linear-gradient(145deg, rgb(254,245,224) 0%, rgb(255,255,255) 40%), linear-gradient(140deg, rgb(255,238,200) 0%, rgb(255,238,200) 35%, rgb(240,240,240) 100%)" }}>
                <div className="flex items-start justify-between">
                  <div className="font-display italic" style={{ color: "#B8860B", fontWeight: 700, fontSize: "20px", lineHeight: "18px" }}>headout<br/><span style={{ fontSize: "24px" }}>promise</span></div>
                  <a href="#" className="flex items-center gap-1" style={{ fontSize: "12.6px", fontWeight: 300, color: "#444444" }}>Know more <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"/></svg></a>
                </div>
                <div className="mt-4 space-y-4">
                  {[
                    { icon: "/images/icon-promise-ticket.svg", t: "100% ticket guarantee", d: "Receive tickets on time, for the experience you've booked." },
                    { icon: "/images/icon-promise-thumb.svg", t: "100% experience guarantee", d: "Get a refund if your experience doesn't happen as promised." },
                    { icon: "/images/icon-promise-phone.svg", t: "100% assistance guarantee", d: "Available before, during, and after your trip." },
                  ].map((g) => (
                    <div key={g.t} className="flex gap-2.5">
                      <Image src={g.icon} alt="" width={16} height={16} className="shrink-0 mt-[3px]" style={{ color: "#444444" }} />
                      <div>
                        <div style={{ fontSize: "13.5px", fontWeight: 500, lineHeight: "18px", color: "#444444" }}>{g.t}</div>
                        <div style={{ fontSize: "10.8px", fontWeight: 300, lineHeight: "14.4px", color: "#666666" }}>{g.d}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* APP DOWNLOAD */}
      <section data-app-banner className="relative my-10">
        <div className="relative h-[200px] md:h-[283px] w-full overflow-hidden">
          <Image src="/images/app-bg.png" alt="" fill sizes="100vw" className="object-cover" />
          <div className="absolute inset-0 flex items-center justify-between px-6 md:px-16 gap-4">
            <div data-app-copy>
              <h2 style={T.h1}>Get the Headout app, save up to 80%</h2>
              <p className="mt-1 hidden sm:block" style={{ fontSize: "13.5px", color: "#444444" }}>Exclusive app-only offers, offline tickets, and instant booking. Download now.</p>
            </div>
            <Image src="/images/app-qr.svg" alt="QR code to download the Headout app" width={64} height={64} className="md:w-[84px] md:h-[84px]" />
          </div>
        </div>
      </section>

      {/* TRUST STRIP */}
      <section className="mt-[50px] mb-[50px]">
        <div className="container-echo py-6">
          <h2 style={{ fontSize: "21.6px", fontWeight: 600, lineHeight: "25.2px", color: "#222222", marginBottom: 32 }}>
            Trusted by over 57 million guests worldwide
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { icon: "/images/icon-promise-ticket.svg", title: "100% booking protection", desc: "You are fully protected end-to-end. If anything is off, we'll fix it or refund you.", link: "Know more" },
              { icon: "/images/icon-clock.svg", title: "Book with flexibility", desc: "Book stress-free with free cancellation and pay-later options on most experiences.", link: null },
              { icon: "/images/icon-promise-phone.svg", title: "24/7 trip support", desc: "We're always a tap away - before, during and after your trip, in all languages.", link: null },
              { icon: "/images/icon-trustpilot.svg", title: "", desc: "Verified reviews from real travellers. Trusted by guests worldwide.", link: null },
            ].map((t) => (
              <div key={t.title || "reviews"}>
                <div style={{ height: 58, marginBottom: 14, display: "flex", alignItems: "flex-start" }}>
                  <Image src={t.icon} alt="" width={119} height={42} className="object-contain" style={{ maxHeight: 42, width: "auto" }} />
                </div>
                {t.title && <p style={{ fontSize: "14.4px", fontWeight: 500, lineHeight: "18px", color: "#222222", margin: "0 0 0 0" }}>{t.title}</p>}
                <p style={{ fontSize: "12.6px", fontWeight: 300, lineHeight: "18px", color: "#666666", margin: t.title ? "0 0 4px" : 0 }}>{t.desc}</p>
                {t.link && <a href="#" className="flex items-center gap-1" style={{ fontSize: "12.6px", fontWeight: 300, lineHeight: "18px", color: PINK }}>
                  {t.link}<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9 18l6-6-6-6"/></svg>
                </a>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-[#E5E7EB]">
        <div className="container-echo" style={{ paddingTop: 66, paddingBottom: 20 }}>
          <Image src="/images/icon-footer-0.svg" alt="headout" width={152} height={22} />
          <div className="grid grid-cols-2 gap-x-10 gap-y-8 md:grid-cols-[240px_190px_190px_245px] md:gap-x-[70px]"
            style={{ marginTop: 41, alignItems: "start" }}>
            {/* Get help */}
            <div>
              <h3 style={{ fontSize: "10.8px", fontWeight: 400, lineHeight: "14.4px", letterSpacing: "0.6px", color: "#444444", textTransform: "uppercase", paddingBottom: 2, marginBottom: 10 }}>Get Help 24/7</h3>
              <ul className="space-y-3">
                <li><a href="#" style={{ fontSize: "13.5px", fontWeight: 300, lineHeight: "18px", color: "#666666" }}>Help center</a></li>
              </ul>
              <div data-footer-qr className="flex items-center border border-[#E5E7EB] bg-[#F8F8F8]" style={{ width: 240, height: 102, borderRadius: 12, padding: "8px 16px 8px 8px", gap: 16, marginTop: 16 }}>
                <Image src="/images/app-qr.svg" alt="QR code to download the Headout app" width={84} height={84} />
                <span style={{ fontSize: "13.5px", fontWeight: 500, lineHeight: "18px", color: "#222222" }}>Download the Headout app</span>
              </div>
            </div>

            {/* Cities */}
            <div>
              <h3 style={{ fontSize: "10.8px", fontWeight: 400, lineHeight: "14.4px", letterSpacing: "0.6px", color: "#444444", textTransform: "uppercase", paddingBottom: 2, marginBottom: 10 }}>Cities</h3>
              <ul className="space-y-3">
                {["New York", "Las Vegas", "Rome", "Paris", "London", "Dubai", "Barcelona", "+241 more"].map((l) => (
                  <li key={l}><a href="#" style={{ fontSize: "13.5px", fontWeight: 300, lineHeight: "18px", color: "#666666" }}>{l}</a></li>
                ))}
              </ul>
            </div>

            {/* Headout */}
            <div>
              <h3 style={{ fontSize: "10.8px", fontWeight: 400, lineHeight: "14.4px", letterSpacing: "0.6px", color: "#444444", textTransform: "uppercase", paddingBottom: 2, marginBottom: 10 }}>Headout</h3>
              <ul className="space-y-3">
                {["Our story", "Careers", "Newsroom", "Company blog", "Travel blog", "Reviews"].map((l) => (
                  <li key={l}><a href="#" style={{ fontSize: "13.5px", fontWeight: 300, lineHeight: "18px", color: "#666666" }}>{l}</a></li>
                ))}
              </ul>
            </div>

            {/* Partners + We Accept */}
            <div>
              <h3 style={{ fontSize: "10.8px", fontWeight: 400, lineHeight: "14.4px", letterSpacing: "0.6px", color: "#444444", textTransform: "uppercase", paddingBottom: 2, marginBottom: 10 }}>Partners</h3>
              <ul className="space-y-3">
                {["Experience providers", "Affiliates", "Creators & influencers"].map((l) => (
                  <li key={l}><a href="#" style={{ fontSize: "13.5px", fontWeight: 300, lineHeight: "18px", color: "#666666" }}>{l}</a></li>
                ))}
              </ul>
              <h3 style={{ fontSize: "10.8px", fontWeight: 400, lineHeight: "14.4px", letterSpacing: "0.6px", color: "#444444", textTransform: "uppercase", paddingBottom: 2, marginTop: 40, marginBottom: 10 }}>We Accept</h3>
              <div className="grid grid-cols-7 gap-0" style={{ maxWidth: 245 }}>
                {["visa", "mastercard", "american-express", "paypal", "maestro", "apple-pay", "google-pay", "discover", "diners-club", "fpx", "revolut", "ideal"].map((p) => (
                  <div key={p} className="flex items-center justify-center" style={{ width: 35, height: 35 }}>
                    <Image src={`/images/pay-${p}.svg`} alt={p} width={28} height={28} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="border-t border-[#E5E7EB]">
          <div className="container-echo py-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center" style={{ fontSize: "10.8px", fontWeight: 300, lineHeight: "14.4px", color: "#444444", columnGap: 14 }}>
              <span>© 2014-2026 Headout Inc, 82 Nassau St #60351 New York, NY 10038</span>
              <a href="#">Terms of usage</a><span>•</span><a href="#">Privacy policy</a><span>•</span><a href="#">Legal</a>
            </div>
            <div className="flex" style={{ columnGap: 14, color: "#666666" }}>
              {[1,2,3,4,5].map((i) => <Image key={i} src={`/images/icon-footer-${i}.svg`} alt="" width={16} height={16} />)}
            </div>
          </div>
        </div>
      </footer>
      </div>

      {/* Mobile mirror of the live Headout mobile page. */}
      <div className="md:hidden">
        <MobileEdge reviews={reviews} />
      </div>
    </div>
  );
}
