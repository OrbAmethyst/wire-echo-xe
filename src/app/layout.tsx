import type { Metadata } from "next";
import localFont from "next/font/local";
import React from "react";
import "./globals.css";

const halyardDisplay = localFont({
  src: [
    { path: "../fonts/Halyard-Display-Regular.ttf", weight: "400", style: "normal" },
    { path: "../fonts/Halyard-Display-Medium.ttf", weight: "500", style: "normal" },
    { path: "../fonts/Halyard-Display-SemiBold.ttf", weight: "600", style: "normal" },
    { path: "../fonts/Halyard-Display-Bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-halyard-display",
  display: "swap",
});

const halyardText = localFont({
  src: [
    { path: "../fonts/Halyard-Text-Book.ttf", weight: "300", style: "normal" },
    { path: "../fonts/Halyard-Text-Regular.ttf", weight: "400", style: "normal" },
    { path: "../fonts/Halyard-Text-Medium.ttf", weight: "500", style: "normal" },
    { path: "../fonts/Halyard-Text-SemiBold.ttf", weight: "600", style: "normal" },
    { path: "../fonts/Halyard-Text-Bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-halyard-text",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Echo — Review collection via WhatsApp",
  description:
    "A working demo of post-purchase review collection inside WhatsApp: rate the experience, leave a typed or voice review, add photos, and publish it live.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${halyardDisplay.variable} ${halyardText.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
