"use client";

/* eslint-disable @next/next/no-img-element */

/* Splash — final resized Figma frames (desktop 2254:468, mobile 2250:426).
   Same card art and copy as the prototype; larger type, pink title. */

export default function Splash({
  onEnter,
  leaving = false,
}: {
  onEnter: () => void;
  leaving?: boolean;
}) {
  return (
    <div
      className={`wa-splash ${leaving ? "is-leaving" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="WhatsApp Integrated Review Engine"
    >
      <div className="wa-glow wa-glow-a" aria-hidden />
      <div className="wa-glow wa-glow-b" aria-hidden />

      <div className="wa-splash-stage">
        <div className="wa-splash-fit">
          <div className="wa-splash-card">
            <picture>
              <source media="(max-width: 767px)" srcSet="/images/splash/card-mobile.png" />
              <img className="wa-splash-img wa-splash-img-fill" src="/images/splash/card-desktop.png" alt="" aria-hidden />
            </picture>
            <picture>
              <source media="(max-width: 767px)" srcSet="/images/splash/card-mobile-line.png" />
              <img className="wa-splash-img wa-splash-img-line" src="/images/splash/card-desktop-line.png" alt="" aria-hidden />
            </picture>

            <div className="wa-splash-inner">
              <div className="wa-splash-top">
                <img className="wa-splash-logo" src="/images/splash/headout-white.svg" alt="headout" />
                <span className="wa-splash-event">hackin ‘25</span>
              </div>

              <h1 className="wa-splash-title">WhatsApp Integrated Review Engine</h1>

              <div className="wa-splash-copy">
                <p>Guests dropped out of the review submission due to friction in the flow. WIRE aimed to simplify the process in one chat window, boosting ratings and reviews.</p>
                <p>This prototype only mimics the original engine due to proprietary issues &amp; demonstration purposes.</p>
              </div>

              <div className="wa-splash-foot">
                <div className="wa-splash-rating">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <img key={n} src={`/images/splash/star-${n}.svg`} alt="" width={13.7} height={13.7} aria-hidden />
                  ))}
                  <span>4.5 · 6.6K</span>
                </div>
                <button type="button" className="wa-splash-cta" onClick={onEnter}>
                  <span>Start flow</span>
                  <img src="/images/splash/arrow.svg" alt="" width={10.8} height={10.8} aria-hidden />
                  <span className="wa-splash-sheen" aria-hidden />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
