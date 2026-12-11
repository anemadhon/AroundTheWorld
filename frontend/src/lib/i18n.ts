import type { AudioMode, BilingualText } from "@/types/api";

/**
 * Formats UI text according to the active language mode:
 * - "id": Indonesian only
 * - "en": English only
 * - "bilingual": both joined with separator (default " • ")
 */
export function bi(
  mode: AudioMode,
  idText: string,
  enText: string,
  sep = " • "
): string {
  if (mode === "id") return idText;
  if (mode === "en") return enText;
  if (idText.trim().toLowerCase() === enText.trim().toLowerCase()) return idText;
  return `${idText}${sep}${enText}`;
}

export function biObj(mode: AudioMode, text: BilingualText, sep = " • "): string {
  return bi(mode, text.id, text.en, sep);
}

/**
 * Primary text for single-language slots (e.g., main heading when subtitle is separate).
 */
export function primaryLang(mode: AudioMode, idText: string, enText: string): string {
  return mode === "en" ? enText : idText;
}

/**
 * Secondary text shown ONLY when mode === "bilingual" (and when ID != EN).
 */
export function secondaryLang(
  mode: AudioMode,
  idText: string,
  enText: string
): string | null {
  if (mode !== "bilingual") return null;
  if (idText.trim().toLowerCase() === enText.trim().toLowerCase()) return null;
  return enText;
}
