import ExperienceClient from "./ExperienceClient";
import { readReviews } from "@/lib/store";
import seedReviews from "@/data/reviews.json";
import type { ReviewRecord } from "@/app/api/reviews/route";

/* The feed is rendered on the server so a review posted in the WhatsApp flow
   is already present in the first HTML response — no client fetch gap and no
   visible seed → database swap when arriving via the CTA. */
export const dynamic = "force-dynamic";

export default async function ExperiencePage() {
  let reviews: ReviewRecord[];
  try {
    reviews = await readReviews();
  } catch {
    reviews = seedReviews as unknown as ReviewRecord[];
  }
  return <ExperienceClient initialReviews={reviews} />;
}
