// The gallery every surface renders: images as a grid (or one large image),
// videos and audio with native controls, HTML pages as collapsible preview
// cards. Clicking an image or video opens a full-screen lightbox with
// previous/next navigation, like T3 Code's expanded image preview.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useEnvironmentId } from "../lib/environment";
import { resolveMediaUrl, type MediaRef } from "../lib/media";
import { ensureStyles } from "../lib/styles";

export interface GalleryItem {
  ref: MediaRef;
  caption?: string | null;
}

interface ResolvedItem extends GalleryItem {
  url: string | null;
}

/** Auto-detected references hide files that do not load instead of showing an error. */
const HideMissing = createContext(false);

function Broken({ item, reason }: { item: GalleryItem; reason: string }) {
  if (useContext(HideMissing)) return null;
  return (
    <span className="bbim-broken" title={item.ref.raw}>
      ⚠ {reason}: {item.ref.name}
    </span>
  );
}

function ImageTile({ item, url, single, onOpen }: { item: GalleryItem; url: string; single: boolean; onOpen(): void }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  if (failed) return <Broken item={item} reason="読み込めません" />;
  const label = item.caption ?? item.ref.name;
  return (
    <div>
      <button
        type="button"
        className={`bbim-tile${single ? " bbim-single" : ""}`}
        title={item.ref.raw}
        aria-label={`${label} を拡大`}
        onClick={onOpen}
      >
        <img src={url} alt={label} loading="lazy" decoding="async" onError={() => setFailed(true)} />
        {single ? null : <span className="bbim-tile-name">{label}</span>}
      </button>
      {single && item.caption ? <div className="bbim-caption">{item.caption}</div> : null}
    </div>
  );
}

function VideoItem({ item, url, onExpand }: { item: GalleryItem; url: string; onExpand(): void }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Broken item={item} reason="再生できません" />;
  return (
    <div>
      <video
        className="bbim-video"
        src={url}
        controls
        preload="metadata"
        playsInline
        onError={() => setFailed(true)}
        onDoubleClick={onExpand}
      />
      <div className="bbim-caption" title={item.ref.raw}>
        {item.caption ?? item.ref.name}
      </div>
    </div>
  );
}

function AudioItem({ item, url }: { item: GalleryItem; url: string }) {
  return (
    <div>
      <audio className="bbim-audio" src={url} controls preload="metadata" />
      <div className="bbim-caption" title={item.ref.raw}>
        {item.caption ?? item.ref.name}
      </div>
    </div>
  );
}

function useExists(url: string, check: boolean): boolean | undefined {
  const [state, setState] = useState<{ url: string; ok: boolean } | null>(null);
  useEffect(() => {
    if (!check) return;
    let live = true;
    fetch(url, { method: "HEAD", credentials: "same-origin" })
      .then((response) => live && setState({ url, ok: response.ok }))
      .catch(() => live && setState({ url, ok: false }));
    return () => {
      live = false;
    };
  }, [url, check]);
  if (!check) return true;
  return state?.url === url ? state.ok : undefined;
}

function HtmlCard({ item, url, defaultOpen }: { item: GalleryItem; url: string; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const hideMissing = useContext(HideMissing);
  const exists = useExists(url, hideMissing && url.startsWith("/"));
  if (exists !== true) return null;
  return (
    <div className="bbim-card">
      <div className="bbim-card-head">
        <span aria-hidden>🌐</span>
        <span className="bbim-name" title={item.ref.raw}>
          {item.caption ?? item.ref.name}
        </span>
        <button type="button" className="bbim-btn" onClick={() => setOpen((v) => !v)}>
          {open ? "閉じる" : "プレビュー"}
        </button>
        <a className="bbim-btn" href={url} target="_blank" rel="noreferrer">
          新しいタブ
        </a>
      </div>
      {open ? (
        <iframe
          className="bbim-frame"
          src={url}
          title={item.ref.name}
          sandbox="allow-scripts allow-forms"
          style={{ height: 420 }}
          loading="lazy"
        />
      ) : null}
    </div>
  );
}

function Lightbox({
  items,
  index,
  onIndex,
  onClose,
}: {
  items: ResolvedItem[];
  index: number;
  onIndex(next: number): void;
  onClose(): void;
}) {
  const item = items[index];
  const count = items.length;
  const go = useCallback((delta: number) => onIndex((index + delta + count) % count), [index, count, onIndex]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowLeft" && count > 1) go(-1);
      else if (event.key === "ArrowRight" && count > 1) go(1);
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [go, onClose, count]);
  if (!item?.url) return null;
  return createPortal(
    <div className="bbim-lightbox" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="bbim-lightbox-bar" onClick={(event) => event.stopPropagation()}>
        <span className="bbim-name" title={item.ref.raw}>
          {item.caption ?? item.ref.name}
          {count > 1 ? `  (${index + 1}/${count})` : ""}
        </span>
        <a href={item.url} target="_blank" rel="noreferrer">
          元ファイル
        </a>
        <button type="button" onClick={onClose} aria-label="閉じる">
          ✕
        </button>
      </div>
      {item.ref.kind === "video" ? (
        <video
          key={item.url}
          className="bbim-lightbox-media"
          src={item.url}
          controls
          autoPlay
          playsInline
          onClick={(event) => event.stopPropagation()}
        />
      ) : (
        <img
          key={item.url}
          className="bbim-lightbox-media"
          src={item.url}
          alt={item.caption ?? item.ref.name}
          onClick={(event) => event.stopPropagation()}
        />
      )}
      {count > 1 ? (
        <>
          <button
            type="button"
            className="bbim-nav bbim-nav-prev"
            aria-label="前へ"
            onClick={(event) => {
              event.stopPropagation();
              go(-1);
            }}
          >
            ‹
          </button>
          <button
            type="button"
            className="bbim-nav bbim-nav-next"
            aria-label="次へ"
            onClick={(event) => {
              event.stopPropagation();
              go(1);
            }}
          >
            ›
          </button>
        </>
      ) : null}
    </div>,
    document.body,
  );
}

export interface MediaGalleryProps {
  threadId: string;
  items: readonly GalleryItem[];
  /** Lines that were not recognised as media (shown as warnings). */
  unknown?: readonly string[];
  /** Open HTML previews immediately (explicit directives/fences) instead of collapsed (auto-detected). */
  htmlOpen?: boolean;
  /** Hide references that do not load (auto-detected mentions) instead of showing an error. */
  hideMissing?: boolean;
  className?: string;
}

export function MediaGallery({
  threadId,
  items,
  unknown = [],
  htmlOpen = true,
  hideMissing = false,
  className,
}: MediaGalleryProps) {
  ensureStyles();
  const needsEnvironment = items.some((item) => item.ref.location.type === "relative");
  const environmentId = useEnvironmentId(threadId, needsEnvironment);
  const resolved: ResolvedItem[] = useMemo(
    () =>
      items.map((item) => ({
        ...item,
        url: resolveMediaUrl(item.ref, { threadId, environmentId: environmentId ?? null }),
      })),
    [items, threadId, environmentId],
  );
  const viewable = resolved.filter((item) => item.url && (item.ref.kind === "image" || item.ref.kind === "video"));
  const [lightbox, setLightbox] = useState<number | null>(null);
  const open = (item: ResolvedItem) => setLightbox(viewable.indexOf(item));

  const images = resolved.filter((item) => item.ref.kind === "image");
  const others = resolved.filter((item) => item.ref.kind !== "image");
  const waiting = environmentId === undefined;

  const unresolved = (item: ResolvedItem) =>
    waiting ? null : <Broken key={item.ref.raw} item={item} reason="ワークスペースが見つかりません" />;

  return (
    <HideMissing.Provider value={hideMissing}>
      <div className={`bbim-gallery${className ? ` ${className}` : ""}`} data-bbim-gallery="">
        {images.length > 0 ? (
          <div className={images.length === 1 ? undefined : `bbim-grid bbim-count-${Math.min(images.length, 3)}`}>
            {images.map((item) =>
              item.url ? (
                <ImageTile
                  key={item.ref.raw}
                  item={item}
                  url={item.url}
                  single={images.length === 1}
                  onOpen={() => open(item)}
                />
              ) : (
                unresolved(item)
              ),
            )}
          </div>
        ) : null}
        {others.map((item) => {
          if (!item.url) return unresolved(item);
          switch (item.ref.kind) {
            case "video":
              return <VideoItem key={item.ref.raw} item={item} url={item.url} onExpand={() => open(item)} />;
            case "audio":
              return <AudioItem key={item.ref.raw} item={item} url={item.url} />;
            case "html":
              return <HtmlCard key={item.ref.raw} item={item} url={item.url} defaultOpen={htmlOpen} />;
            default:
              return null;
          }
        })}
        {unknown.map((line) => (
          <span key={line} className="bbim-broken" title={line}>
            ⚠ メディアとして認識できません: {line}
          </span>
        ))}
        {lightbox !== null && lightbox >= 0 ? (
          <Lightbox items={viewable} index={lightbox} onIndex={setLightbox} onClose={() => setLightbox(null)} />
        ) : null}
      </div>
    </HideMissing.Provider>
  );
}
