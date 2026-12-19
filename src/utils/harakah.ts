/**
 * The short vowel marks hidden when harakah is off: fatha, damma and kasra.
 * Everything else (shadda, sukun, tanween, maddah, dagger alef, hamza) always stays visible.
 */
const HARAKAH_PATTERN = /[\u064E\u064F\u0650]/g;

export function stripHarakah(text: string): string {
  const stripped = text.replace(HARAKAH_PATTERN, '');

  // An entry made only of marks would otherwise disappear.
  return stripped.trim() ? stripped : text;
}

export function hasHarakah(text: string): boolean {
  return stripHarakah(text) !== text;
}

export function formatArabic(text: string, showHarakah: boolean): string {
  return showHarakah ? text : stripHarakah(text);
}
