// Overlapping pairs let a query match inside an unspaced sentence. Index single
// characters as well so one-character searches can find the end of a sentence.
export function tokenizeChinese(raw: string, _language?: string, property?: string): string[] {
  const tokens = new Set<string>();
  const words =
    raw
      .normalize("NFKC")
      .toLowerCase()
      .match(/\p{Script=Han}+|[a-z0-9]+/gu) ?? [];
  for (const word of words) {
    if (!/\p{Script=Han}/u.test(word)) {
      tokens.add(word);
      continue;
    }
    const chars = Array.from(word);
    for (let index = 0; index < chars.length; index++) {
      if (property || chars.length === 1) tokens.add(chars[index]);
      if (index + 1 < chars.length) tokens.add(chars[index] + chars[index + 1]);
    }
  }
  return Array.from(tokens);
}

export const chineseSearch = {
  tokenizer: {
    language: "zh-CN",
    normalizationCache: new Map<string, string>(),
    tokenize: tokenizeChinese,
  },
  // Require every pair. A single common character must not match a whole phrase.
  search: { threshold: 0 },
};

// Fumadocs groups each page with its matching headings and snippets. Move the
// complete group so an exact page title never lands below a match in the body.
export function prioritizeTitle<T extends { type: string; content: string }>(results: T[], query: string): T[] {
  const target = query.normalize("NFKC").toLowerCase();
  const start = results.findIndex(
    (item) => item.type === "page" && item.content.normalize("NFKC").toLowerCase() === target,
  );
  if (start <= 0) return results;
  const next = results.findIndex((item, i) => i > start && item.type === "page");
  const end = next < 0 ? results.length : next;
  return [...results.slice(start, end), ...results.slice(0, start), ...results.slice(end)];
}
