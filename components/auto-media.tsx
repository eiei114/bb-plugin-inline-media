// Content script: watch the thread timeline and decorate assistant messages.
//
// 1. Media a reply mentions (inline code, links, bare absolute paths / URLs)
//    gets a gallery under the reply.
// 2. A Markdown image whose source is a video or audio file (`![](demo.mp4)`)
//    becomes a player; bb's own renderer only knows images.
//
// bb owns the message DOM, so this only appends one sibling container per
// message and hides (never removes) the elements it upgrades.
import { createRoot, type Root } from "react-dom/client";
import { mediaKindOf } from "../lib/media";
import { mediaRefsIn, playableMarkdownImages } from "../lib/auto-detect";
import { ensureStyles, removeStyles } from "../lib/styles";
import { MediaGallery } from "./media-gallery";

const ROW_SELECTOR = "[data-timeline-row-id]";
const MARKDOWN_SELECTOR = "[data-markdown-preview]";
// A reply that lists dozens of files should not turn into a wall of thumbnails.
const MAX_AUTO_ITEMS = 12;

interface Mounted {
  container: HTMLElement;
  root: Root;
  key: string;
}

function threadIdOfRow(rowId: string): string | null {
  const threadId = rowId.split(":", 1)[0];
  return threadId && threadId.startsWith("thr_") ? threadId : null;
}

function isAssistantRow(rowId: string): boolean {
  return /:assistant/u.test(rowId);
}

export function startAutoMedia(signal: AbortSignal): () => void {
  ensureStyles();
  const galleries = new Map<Element, Mounted>();
  const players = new Map<HTMLImageElement, HTMLMediaElement>();

  const upgradePlayers = (markdown: Element) => {
    for (const img of playableMarkdownImages(markdown)) {
      if (players.has(img)) continue;
      const src = img.getAttribute("src") ?? "";
      const kind = mediaKindOf(src);
      const player = document.createElement(kind === "audio" ? "audio" : "video");
      player.src = src;
      player.controls = true;
      player.preload = "metadata";
      player.className = kind === "audio" ? "bbim-audio" : "bbim-video";
      player.setAttribute("data-bbim-player", "");
      if (player instanceof HTMLVideoElement) player.playsInline = true;
      img.classList.add("bbim-hidden-source");
      img.insertAdjacentElement("afterend", player);
      players.set(img, player);
    }
  };

  const scan = () => {
    if (signal.aborted) return;
    const seen = new Set<Element>();
    document.querySelectorAll(ROW_SELECTOR).forEach((row) => {
      const rowId = row.getAttribute("data-timeline-row-id") ?? "";
      if (!isAssistantRow(rowId)) return;
      const threadId = threadIdOfRow(rowId);
      if (!threadId) return;
      row.querySelectorAll(MARKDOWN_SELECTOR).forEach((markdown) => {
        if (markdown.closest("[data-bbim-auto], [data-bb-plugin]")) return;
        seen.add(markdown);
        upgradePlayers(markdown);
        const refs = mediaRefsIn(markdown, threadId).slice(0, MAX_AUTO_ITEMS);
        const key = `${threadId}\n${refs.map((ref) => ref.raw).join("\n")}`;
        const mounted = galleries.get(markdown);
        if (refs.length === 0) {
          if (mounted) {
            mounted.root.unmount();
            mounted.container.remove();
            galleries.delete(markdown);
          }
          return;
        }
        if (mounted && mounted.key === key && mounted.container.isConnected) return;
        let entry = mounted;
        if (!entry || !entry.container.isConnected) {
          entry?.root.unmount();
          const container = document.createElement("div");
          container.setAttribute("data-bbim-auto", "");
          container.className = "bbim-auto";
          markdown.insertAdjacentElement("afterend", container);
          entry = { container, root: createRoot(container), key: "" };
          galleries.set(markdown, entry);
        }
        entry.key = key;
        entry.root.render(
          <MediaGallery threadId={threadId} items={refs.map((ref) => ({ ref }))} htmlOpen={false} hideMissing />,
        );
      });
    });
    for (const [markdown, mounted] of galleries) {
      if (seen.has(markdown) && markdown.isConnected) continue;
      mounted.root.unmount();
      mounted.container.remove();
      galleries.delete(markdown);
    }
    for (const [img, player] of players) {
      if (img.isConnected) continue;
      player.remove();
      players.delete(img);
    }
  };

  let timer: ReturnType<typeof setTimeout> | null = null;
  const schedule = () => {
    if (timer !== null) return;
    timer = setTimeout(() => {
      timer = null;
      scan();
    }, 200);
  };
  const observer = new MutationObserver((records) => {
    // Ignore mutations inside our own galleries.
    for (const record of records) {
      const target = record.target instanceof Element ? record.target : record.target.parentElement;
      if (target?.closest("[data-bbim-auto]")) continue;
      schedule();
      return;
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  scan();

  return () => {
    observer.disconnect();
    if (timer !== null) clearTimeout(timer);
    for (const mounted of galleries.values()) {
      mounted.root.unmount();
      mounted.container.remove();
    }
    galleries.clear();
    for (const [img, player] of players) {
      player.remove();
      img.classList.remove("bbim-hidden-source");
    }
    players.clear();
    removeStyles();
  };
}
