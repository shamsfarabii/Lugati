/**
 * Reduces Arabic text to the letters that decide its place in the alphabet.
 *
 * NFD splits hamza and maddah from their carrier (أ إ آ → ا, ؤ → و, ئ → ي), so they
 * are dropped together with harakah, shadda and any punctuation. The remaining
 * letters are already in alphabetical order by code point, except the ones replaced here.
 */
function toArabicSortKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\u0640|[^\p{L}\p{N}\s]/gu, '') // tatweel, marks and punctuation
    .replace(/\u0671/g, '\u0627') // alef wasla → alef
    .replace(/\u0629/g, '\u062A') // teh marbuta → teh
    .replace(/\u0649/g, '\u064A') // alef maksura → yeh
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function compareText(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}

/** Returns a copy sorted from alef to yeh. Words with the same letters fall back to their marks. */
export function sortByArabic<T>(items: T[], getText: (item: T) => string): T[] {
  return items
    .map((item) => ({ item, text: getText(item), key: toArabicSortKey(getText(item)) }))
    .sort((a, b) => compareText(a.key, b.key) || compareText(a.text, b.text))
    .map(({ item }) => item);
}
