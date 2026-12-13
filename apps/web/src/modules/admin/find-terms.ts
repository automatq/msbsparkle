/** At most this many words of what was typed are searched for. */
const MAX_TERMS = 4;

/**
 * The words to look for in what was typed into Find: "jane doe" finds Jane Doe whichever name
 * each word is in. Words of one letter say too little to search on, unless that is all there is.
 */
export function findTerms(q: string): string[] {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const long = words.filter((w) => w.length > 1);
  return [...new Set(long.length > 0 ? long : words)].slice(0, MAX_TERMS);
}
