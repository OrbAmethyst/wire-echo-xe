"use client";

import { useCallback, useState } from "react";
import type { ReviewRecord } from "@/app/api/reviews/route";
import { isEnglishLanguage } from "@/lib/language";

/* Clone-card translation state.
   New reviews already carry `textEnglish`, so the first click is instant.
   Older rows that predate the stored translation fall back to /api/translate
   once, then keep the result in local state. */
export function useReviewTranslation(r: ReviewRecord) {
  const stored = r.textEnglish?.trim() || "";
  const [english, setEnglish] = useState(stored);
  const [showEnglish, setShowEnglish] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const canTranslate = !!r.text?.trim() && !isEnglishLanguage(r.language);

  const toggle = useCallback(async () => {
    if (!canTranslate) return;
    if (showEnglish) { setShowEnglish(false); return; }
    if (english) { setShowEnglish(true); return; }
    if (loading) return;
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: r.text }),
      });
      if (res.ok) {
        const d = await res.json();
        if (typeof d?.text === "string" && d.text.trim()) {
          setEnglish(d.text.trim());
          setShowEnglish(true);
        } else {
          setFailed(true);
        }
      } else {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    }
    setLoading(false);
  }, [canTranslate, showEnglish, english, loading, r.text]);

  return {
    text: showEnglish && english ? english : r.text,
    showEnglish,
    canTranslate,
    loading,
    failed,
    sourceLang: r.language,
    toggle,
  };
}
