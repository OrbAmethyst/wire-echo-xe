import ExperienceClient from "./ExperienceClient";
import { readReviews } from "@/lib/store";
import seedReviews from "@/data/reviews.json";
import type { ReviewRecord } from "@/app/api/reviews/route";

/* The feed is rendered on the server so a review posted in the WhatsApp flow
   is already present in the first HTML response — no client fetch gap and no
   visible seed → database swap when arriving via the CTA. */
export const dynamic = "force-dynamic";
/* libSQL talks to Turso over fetch. Server Components cache fetch by default
   in Next 14, which froze the feed at the first render — opt out here. */
export const fetchCache = "force-no-store";
/* The Turso primary lives in ap-south-1 (Mumbai). Running this render in the
   same city removes the US↔India round trip from every review-page load. */
export const preferredRegion = "bom1";

export default async function ExperiencePage() {
  let reviews: ReviewRecord[];
  try {
    reviews = await readReviews();
  } catch {
    reviews = seedReviews as unknown as ReviewRecord[];
  }
  return <ExperienceClient initialReviews={reviews} />;
}
