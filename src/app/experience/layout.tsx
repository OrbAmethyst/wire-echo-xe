import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "NYC: Edge Immersive Observation Deck | Headout",
  description:
    "Experience Edge NYC, an immersive journey with indoor installations and the highest outdoor sky deck in NYC, offering breathtaking 360° skyline views.",
};

export default function ExperienceLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
