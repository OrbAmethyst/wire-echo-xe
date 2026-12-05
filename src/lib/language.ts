/* Whisper reports language names ("Hindi", "Urdu", "English"), while older
   records and typed reviews use ISO codes ("en"). Treat both spellings. */
export function isEnglishLanguage(language?: string | null): boolean {
  if (!language) return true; // unknown — never offer a translation
  const l = language.trim().toLowerCase();
  return l === "en" || l === "eng" || l === "english";
}
