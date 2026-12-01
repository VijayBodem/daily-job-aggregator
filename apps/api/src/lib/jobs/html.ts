const NAMED_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&ndash;": "-",
  "&mdash;": "-",
  "&bull;": "•",
  "&rsquo;": "'",
  "&lsquo;": "'",
  "&rdquo;": '"',
  "&ldquo;": '"',
};

function decodeHtmlEntities(input: string): string {
  return input
    .replace(
      /&(?:amp|lt|gt|quot|apos|nbsp|ndash|mdash|bull|rsquo|lsquo|rdquo|ldquo|#39);/gi,
      (entity) => NAMED_ENTITIES[entity.toLowerCase()] ?? entity
    )
    .replace(/&#(\d+);/g, (_match, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

/**
 * Converts HTML (including HTML-encoded markup returned by Greenhouse)
 * into clean, readable plain text.
 */
export function stripHtml(html: string): string {
  if (!html) return "";

  // Decode twice in case a source (like Greenhouse) double-encodes entities
  let text = decodeHtmlEntities(decodeHtmlEntities(html));

  // Remove script/style blocks entirely
  text = text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");

  // Preserve structural breaks before stripping tags
  text = text
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*li\b[^>]*>/gi, "\n- ")
    .replace(/<\/\s*(?:p|div|section|article|h[1-6]|ul|ol|li|tr)\s*>/gi, "\n");

  // Strip inline formatting tags without inserting spaces (avoids "React , TypeScript")
  text = text.replace(
    /<\/?\s*(?:b|strong|i|em|u|s|span|a|code|small|sub|sup|mark|abbr|font)\b[^>]*>/gi,
    ""
  );

  // Strip remaining HTML tags
  text = text.replace(/<[^>]+>/g, " ");

  // Decode any leftover entities revealed after tag stripping
  text = decodeHtmlEntities(text);

  // Normalize spaces and collapse excessive blank lines
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{2,}(?=- )/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
