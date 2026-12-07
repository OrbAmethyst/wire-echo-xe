/* Route-level loading shell for /experience.
   The page is rendered on demand (the review feed is live), so a click from
   the WhatsApp flow used to sit on the old screen until the server finished
   the Turso read. This skeleton commits the navigation immediately and keeps
   the layout close to the real Headout page so the swap is quiet. */

const pulse = "animate-pulse motion-reduce:animate-none";

export default function ExperienceLoading() {
  return (
    <div className="bg-white min-h-screen" role="status" aria-live="polite" aria-label="Loading experience">
      <span className="sr-only">Loading experience…</span>

      {/* Header */}
      <div className="h-[75px] border-b border-[#F1F1F2]">
        <div className="container-echo h-full flex items-center justify-between gap-6">
          <div className={`h-5 w-[138px] rounded bg-[#F1F1F2] ${pulse}`} />
          <div className={`hidden md:block h-[41px] w-[365px] max-w-[34vw] rounded-lg bg-[#F7F7F8] ${pulse}`} />
          <div className="flex items-center gap-3">
            <div className={`hidden md:block h-3 w-12 rounded bg-[#F1F1F2] ${pulse}`} />
            <div className={`hidden md:block h-3 w-8 rounded bg-[#F1F1F2] ${pulse}`} />
            <div className={`hidden md:block h-3 w-9 rounded bg-[#F1F1F2] ${pulse}`} />
            <div className={`w-9 h-9 rounded-full bg-[#F1F1F2] ${pulse}`} />
          </div>
        </div>
      </div>

      <main className="container-echo pt-5 pb-16">
        {/* Breadcrumb */}
        <div className={`h-3 w-[310px] max-w-full rounded bg-[#F1F1F2] ${pulse}`} />

        {/* Rating line + title */}
        <div className={`mt-5 h-3 w-28 rounded bg-[#F1F1F2] ${pulse}`} />
        <div className="mt-4 space-y-3">
          <div className={`h-[27px] w-[88%] rounded bg-[#ECECEE] ${pulse}`} />
          <div className={`h-[27px] w-[61%] rounded bg-[#ECECEE] ${pulse}`} />
        </div>

        {/* Hero gallery */}
        <div className="flex flex-col md:flex-row gap-2 mt-6">
          <div className={`w-full md:w-[540px] h-[220px] md:h-[338px] shrink-0 rounded-[14px] md:rounded-r-none bg-[#F3F3F4] ${pulse}`} />
          <div className="hidden md:grid grid-cols-2 grid-rows-2 gap-2 flex-1">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className={`bg-[#F3F3F4] ${pulse} ${i === 1 ? "rounded-tr-[14px]" : ""} ${i === 3 ? "rounded-br-[14px]" : ""}`}
              />
            ))}
          </div>
        </div>

        {/* Two-column body */}
        <div className="flex flex-col md:flex-row gap-6 mt-8">
          <div className="flex-1 min-w-0">
            {/* Feature grid */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-start gap-2">
                  <div className={`w-[18px] h-[18px] rounded bg-[#F1F1F2] shrink-0 ${pulse}`} />
                  <div className="flex-1 space-y-2">
                    <div className={`h-3 w-[64%] rounded bg-[#F1F1F2] ${pulse}`} />
                    <div className={`h-2.5 w-[92%] rounded bg-[#F6F6F7] ${pulse}`} />
                  </div>
                </div>
              ))}
            </div>

            {/* Copy block */}
            <div className="mt-9 space-y-3">
              <div className={`h-4 w-32 rounded bg-[#ECECEE] ${pulse}`} />
              {[92, 100, 97, 72].map((w, i) => (
                <div key={i} className={`h-3 rounded bg-[#F3F3F4] ${pulse}`} style={{ width: `${w}%` }} />
              ))}
            </div>

            {/* Review cards */}
            <div className="mt-9 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[0, 1].map((i) => (
                <div key={i} className="rounded-2xl border border-[#F1F1F2] p-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-full bg-[#F1F1F2] ${pulse}`} />
                    <div className="flex-1 space-y-2">
                      <div className={`h-3 w-[48%] rounded bg-[#F1F1F2] ${pulse}`} />
                      <div className={`h-2.5 w-[30%] rounded bg-[#F6F6F7] ${pulse}`} />
                    </div>
                  </div>
                  <div className="mt-4 space-y-2.5">
                    <div className={`h-2.5 w-full rounded bg-[#F3F3F4] ${pulse}`} />
                    <div className={`h-2.5 w-[84%] rounded bg-[#F3F3F4] ${pulse}`} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Booking rail */}
          <aside className="w-full md:w-[360px] shrink-0">
            <div className={`h-[332px] rounded-2xl border border-[#F1F1F2] bg-[#FAFAFB] ${pulse}`} />
            <div className={`mt-4 h-[148px] rounded-2xl bg-[#FFF6E6] ${pulse}`} />
          </aside>
        </div>
      </main>
    </div>
  );
}
