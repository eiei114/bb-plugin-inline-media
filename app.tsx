// bb-plugin-inline-media — show images, videos, audio, and HTML pages inline
// in threads, like T3 Code.
//
// Three ways in:
// - Automatic: media an assistant reply mentions (a path in inline code, a
//   link, or a bare absolute path / URL) appears as a gallery under the reply,
//   and `![](clip.mp4)` plays as a video (content script).
// - ```media fence: one path or URL per line (optional ` | caption`).
// - ::media{src="..."} directive for a single item.
import { useMemo } from "react";
import {
  definePluginApp,
  type ExperimentalCodeFenceRendererProps,
  type PluginMessageDirectiveProps,
} from "@get-bb/plugin-sdk/app";
import { startAutoMedia } from "./components/auto-media";
import { MediaGallery, type GalleryItem } from "./components/media-gallery";
import { parseMediaList, parseMediaRef } from "./lib/media";
import { ensureStyles } from "./lib/styles";

function MediaFence({ code, status, message, Original }: ExperimentalCodeFenceRendererProps) {
  const parsed = useMemo(() => parseMediaList(code), [code]);
  if (status === "streaming") return <Original />;
  const items: GalleryItem[] = parsed.flatMap((entry) =>
    entry.ref ? [{ ref: entry.ref, caption: entry.caption }] : [],
  );
  const unknown = parsed.filter((entry) => !entry.ref).map((entry) => entry.line);
  if (items.length === 0) return <Original />;
  return <MediaGallery threadId={message.threadId} items={items} unknown={unknown} />;
}

function MediaDirective({ attributes, source, message }: PluginMessageDirectiveProps) {
  const items = useMemo(() => {
    const raw = [attributes.src, ...(attributes.srcs ?? "").split(",")].filter(
      (value): value is string => typeof value === "string" && value.trim().length > 0,
    );
    return raw.map((value) => ({ value, ref: parseMediaRef(value) }));
  }, [attributes.src, attributes.srcs]);
  ensureStyles();
  const valid: GalleryItem[] = items.flatMap((item) =>
    item.ref ? [{ ref: item.ref, caption: items.length === 1 ? (attributes.caption ?? null) : null }] : [],
  );
  if (valid.length === 0) {
    return (
      <span className="bbim-broken" title={source}>
        ⚠ media: src にメディアのパスか URL を指定してください
      </span>
    );
  }
  return (
    <MediaGallery
      threadId={message.threadId}
      items={valid}
      unknown={items.filter((item) => !item.ref).map((item) => item.value)}
    />
  );
}

export default definePluginApp((app) => {
  app.slots.experimental_codeFenceRenderer({
    id: "media",
    languages: ["media", "gallery"],
    component: MediaFence,
  });
  app.slots.messageDirective({ id: "media", component: MediaDirective });
  app.contentScripts.register({
    id: "auto-media",
    mount(context) {
      return startAutoMedia(context.signal);
    },
  });
});
