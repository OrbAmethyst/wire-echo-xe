/* Deterministic, zero-input reviewer alias for the WhatsApp demo.
   Same seed always produces the same alias, so re-submitting a review from
   the same booking never renames the author. Travel / explorer vocabulary. */

const ADJECTIVES = [
  "Swift", "Bold", "Brave", "Curious", "Daring", "Roaming", "Wandering",
  "Fearless", "Golden", "Hidden", "Coastal", "Alpine", "Nomadic", "Sunlit",
  "Restless", "Wild", "Free", "Soaring", "Global", "Tropical", "Polar",
  "Ancient", "Silent", "Lucky", "Merry", "Cosmic", "Urban", "Distant",
] as const;

const NOUNS = [
  "Explorer", "Wanderer", "Voyager", "Traveler", "Nomad", "Pathfinder",
  "Navigator", "Adventurer", "Globetrotter", "Trailblazer", "Drifter",
  "Rover", "Seeker", "Pioneer", "Wayfarer", "Rambler", "Mariner",
  "Mountaineer", "Skywalker", "Backpacker",
] as const;

/* FNV-1a — fast, synchronous, and stable across reloads. */
function hash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeAlias(seed: string): string {
  const h = hash(seed || "demo");
  const adjective = ADJECTIVES[h % ADJECTIVES.length];
  const noun = NOUNS[Math.floor(h / ADJECTIVES.length) % NOUNS.length];
  const suffix = (h >>> 11).toString(16).toUpperCase().padStart(3, "0").slice(-3);
  return `${adjective} ${noun} ${suffix}`;
}
