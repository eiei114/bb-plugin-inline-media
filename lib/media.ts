// Pure helpers: decide whether a reference (a path or URL an agent wrote) is
// media, and turn it into a URL the bb app can load.
//
// - http(s) and data: URLs load directly.
// - Absolute host paths (C:\..., C:/..., /Users/...) load through bb's
//   `/api/v1/threads/<id>/host-files/<path>` route, which serves files on the
//   thread's host with the right content type and Range support (video).
// - Workspace-relative paths load through
//   `/api/v1/environments/<id>/files/<path>`.
//
// Both routes are same-origin, so they work in the desktop app, the browser,
// and remotely through bb connect.

export type MediaKind = "image" | "video" | "audio" | "html";

const EXTENSIONS: Record<MediaKind, readonly string[]> = {
  image: ["png", "jpg", "jpeg", "gif", "webp", "avif", "svg", "bmp", "ico", "apng"],
  video: ["mp4", "webm", "mov", "m4v", "ogv"],
  audio: ["mp3", "wav", "ogg", "oga", "m4a", "flac", "aac", "opus"],
  html: ["html", "htm"],
};

const KIND_BY_EXTENSION = new Map<string, MediaKind>(
  (Object.entries(EXTENSIONS) as [MediaKind, readonly string[]][]).flatMap(([kind, exts]) =>
    exts.map((ext) => [ext, kind] as const),
  ),
);

export type MediaLocation =
  { type: "url"; url: string } | { type: "absolute"; path: string } | { type: "relative"; path: string };

export interface MediaRef {
  /** The reference as written, trimmed. Used as the identity for de-duplication. */
  raw: string;
  kind: MediaKind;
  location: MediaLocation;
  /** File name shown in captions. */
  name: string;
}

export interface ResolveContext {
  threadId: string;
  /** Needed for workspace-relative paths only. */
  environmentId: string | null;
}

const WINDOWS_ABSOLUTE = /^[a-zA-Z]:[\\/]/u;
const URL_SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/u;

/** Strip wrapping quotes/brackets, a trailing `:line[:col]` or `#L12`, and stray punctuation. */
export function cleanReference(input: string): string {
  let s = input.trim();
  for (;;) {
    const before = s;
    if (s.length >= 2 && /^["'`<]/u.test(s) && /["'`>]$/u.test(s)) s = s.slice(1, -1).trim();
    s = s.replace(/[.,;:!?。、]+$/u, "");
    if (/[)）]$/u.test(s) && !/[(（]/u.test(s)) s = s.slice(0, -1);
    if (s === before) break;
  }
  if (!/^https?:/iu.test(s)) {
    s = s.replace(/#L\d+(?:-L?\d+)?$/u, "").replace(/(?<=\.[a-zA-Z0-9]{1,5}):\d+(?::\d+)?$/u, "");
  }
  return s;
}

function stripQueryAndHash(s: string): string {
  return s.replace(/[?#].*$/su, "");
}

export function extensionOf(pathOrUrl: string): string {
  const path = stripQueryAndHash(pathOrUrl);
  const base = path.split(/[\\/]/u).pop() ?? "";
  const dot = base.lastIndexOf(".");
  return dot <= 0 ? "" : base.slice(dot + 1).toLowerCase();
}

export function mediaKindOf(pathOrUrl: string): MediaKind | null {
  if (/^data:image\//iu.test(pathOrUrl)) return "image";
  if (/^data:video\//iu.test(pathOrUrl)) return "video";
  return KIND_BY_EXTENSION.get(extensionOf(pathOrUrl)) ?? null;
}

function decodeFileUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    let path = decodeURIComponent(parsed.pathname);
    // file:///C:/x -> /C:/x -> C:/x
    if (/^\/[a-zA-Z]:\//u.test(path)) path = path.slice(1);
    return path;
  } catch {
    return null;
  }
}

export function locate(raw: string): MediaLocation | null {
  const s = raw;
  if (s.length === 0 || s.length > 2048 || /[\n\r]/u.test(s)) return null;
  if (/^https?:\/\//iu.test(s) || /^data:(image|video)\//iu.test(s)) return { type: "url", url: s };
  if (/^\/api\/v1\//u.test(s)) return { type: "url", url: s };
  if (/^file:\/\//iu.test(s)) {
    const path = decodeFileUrl(s);
    return path ? { type: "absolute", path } : null;
  }
  if (WINDOWS_ABSOLUTE.test(s)) return { type: "absolute", path: s };
  if (s.startsWith("\\\\")) return null; // UNC shares: not served by bb.
  if (s.startsWith("/")) return { type: "absolute", path: s };
  if (s.startsWith("~")) return null;
  if (URL_SCHEME.test(s)) return null; // mailto:, bb:, etc.
  // Workspace-relative. Reject things that read like prose rather than a path.
  if (/\s{2,}|^\.\.(?:[\\/]|$)/u.test(s)) return null;
  return { type: "relative", path: s.replace(/^\.[\\/]/u, "") };
}

export function fileNameOf(pathOrUrl: string): string {
  if (/^data:/iu.test(pathOrUrl)) return "image";
  const base = stripQueryAndHash(pathOrUrl).split(/[\\/]/u).pop() ?? pathOrUrl;
  try {
    return decodeURIComponent(base) || pathOrUrl;
  } catch {
    return base || pathOrUrl;
  }
}

/** Parse one reference. Returns null when it is not a media file. */
export function parseMediaRef(input: string, options: { kinds?: readonly MediaKind[] } = {}): MediaRef | null {
  const raw = cleanReference(input);
  const kind = mediaKindOf(raw);
  if (kind === null) return null;
  if (options.kinds && !options.kinds.includes(kind)) return null;
  const location = locate(raw);
  if (location === null) return null;
  return { raw, kind, location, name: fileNameOf(raw) };
}

function encodeSegments(path: string): string {
  return path
    .split("/")
    .filter((segment, index) => segment.length > 0 || index === 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** bb's own encoding for host-files paths: forward slashes, no leading slash. */
export function encodeHostPath(path: string): string {
  return encodeSegments(path.replace(/\\/gu, "/").replace(/^\/+/u, ""));
}

export function encodeRelativePath(path: string): string {
  return encodeSegments(path.replace(/\\/gu, "/").replace(/^\/+/u, ""));
}

/** The URL the app loads. Null when a relative path has no environment to resolve against. */
export function resolveMediaUrl(ref: Pick<MediaRef, "location">, ctx: ResolveContext): string | null {
  const { location } = ref;
  switch (location.type) {
    case "url":
      return location.url;
    case "absolute":
      return `/api/v1/threads/${encodeURIComponent(ctx.threadId)}/host-files/${encodeHostPath(location.path)}`;
    case "relative":
      return ctx.environmentId === null
        ? null
        : `/api/v1/environments/${encodeURIComponent(ctx.environmentId)}/files/${encodeRelativePath(location.path)}`;
  }
}

/** Parse a ```media fence body: one reference per line, optional `| caption`. Blank and `#` lines are skipped. */
export function parseMediaList(body: string): { ref: MediaRef | null; line: string; caption: string | null }[] {
  return body
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"))
    .map((line) => {
      const bar = line.indexOf(" | ");
      const target = (bar >= 0 ? line.slice(0, bar) : line).replace(/^[-*]\s+/u, "");
      const caption = bar >= 0 ? line.slice(bar + 3).trim() || null : null;
      return { ref: parseMediaRef(target), line, caption };
    });
}

/** De-duplicate by resolved identity, keeping the first occurrence. */
export function uniqueRefs(refs: readonly MediaRef[]): MediaRef[] {
  const seen = new Set<string>();
  const out: MediaRef[] = [];
  for (const ref of refs) {
    const key = ref.location.type === "url" ? ref.location.url : ref.location.path.replace(/\\/gu, "/").toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(ref);
  }
  return out;
}
