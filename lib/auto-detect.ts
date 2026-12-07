// Find media references in a rendered assistant message: inline code, links,
// and bare absolute paths / URLs in text. Mirrors T3 Code, which previews
// media a reply mentions without special syntax.
import { mediaKindOf, parseMediaRef, resolveMediaUrl, uniqueRefs, type MediaRef } from "./media";

const MEDIA_EXT = "png|jpe?g|gif|webp|avif|svg|bmp|apng|mp4|webm|mov|m4v|ogv|mp3|wav|ogg|m4a|flac|aac|opus|html?";
// Absolute Windows/POSIX paths and http(s) URLs that end in a media extension.
// (Built from plain strings: a backtick escaped inside String.raw is an invalid escape under the `u` flag.)
const STOP = "\\s<>\"'`";
const BARE_REFERENCE = new RegExp(
  "(?:https?://[^" +
    STOP +
    "]+?" +
    "|[A-Za-z]:[\\\\/][^" +
    STOP +
    "|*?]+?" +
    "|(?<![\\w.])/(?:[^" +
    STOP +
    "/]+/)+[^" +
    STOP +
    "/]+?)" +
    "\\.(?:" +
    MEDIA_EXT +
    ")" +
    "(?:\\?[^" +
    STOP +
    "]*)?" +
    "(?=$|[" +
    STOP +
    "),.;:!?。、）])",
  "giu",
);

/** Elements we never read references from. */
function isExcluded(element: Element): boolean {
  return element.closest("pre, [data-bbim-gallery], [data-bbim-auto], [data-bb-plugin]") !== null;
}

export function collectReferences(markdownRoot: Element): string[] {
  const found: string[] = [];
  const walker = markdownRoot.ownerDocument.createTreeWalker(
    markdownRoot,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
  );
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as Element;
      if (isExcluded(element)) continue;
      const tag = element.tagName;
      if (tag === "CODE") {
        found.push(element.textContent ?? "");
      } else if (tag === "A") {
        const href = element.getAttribute("href");
        const text = element.textContent ?? "";
        // Prefer the visible text when it is itself a path (bb rewrites local hrefs).
        if (parseMediaRef(text)) found.push(text);
        else if (href) found.push(href);
      }
      continue;
    }
    const parent = node.parentElement;
    if (!parent || isExcluded(parent) || parent.closest("code, a")) continue;
    const text = node.nodeValue ?? "";
    if (text.length < 5) continue;
    for (const match of text.matchAll(BARE_REFERENCE)) found.push(match[0]);
  }
  return found;
}

/**
 * Media references of a message, minus ones the message already shows as a
 * Markdown image. `threadId` is used to compare host paths with image URLs.
 */
export function mediaRefsIn(markdownRoot: Element, threadId: string): MediaRef[] {
  const shown = new Set<string>();
  markdownRoot.querySelectorAll("img").forEach((img) => {
    const src = img.getAttribute("src");
    if (src) shown.add(src.replace(/[?&]v=[^&]*$/u, ""));
  });
  const refs = uniqueRefs(
    collectReferences(markdownRoot)
      .map((text) => parseMediaRef(text))
      .filter((ref): ref is MediaRef => ref !== null),
  );
  return refs.filter((ref) => {
    if (ref.location.type === "relative") return true;
    const url = resolveMediaUrl(ref, { threadId, environmentId: null });
    return url === null || !shown.has(url);
  });
}

/** Markdown images whose source is really a video or audio file. */
export function playableMarkdownImages(markdownRoot: Element): HTMLImageElement[] {
  return Array.from(markdownRoot.querySelectorAll<HTMLImageElement>("img")).filter((img) => {
    if (isExcluded(img)) return false;
    const src = img.getAttribute("src") ?? "";
    const kind = mediaKindOf(src);
    return kind === "video" || kind === "audio";
  });
}
