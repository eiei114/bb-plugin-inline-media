import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cleanReference,
  encodeHostPath,
  mediaKindOf,
  parseMediaList,
  parseMediaRef,
  resolveMediaUrl,
} from "./media.ts";

const ctx = { threadId: "thr_abc", environmentId: "env_123" };

test("media kinds by extension", () => {
  assert.equal(mediaKindOf("a/b/shot.PNG"), "image");
  assert.equal(mediaKindOf("https://x.dev/clip.mp4?t=3#x"), "video");
  assert.equal(mediaKindOf("song.mp3"), "audio");
  assert.equal(mediaKindOf("report.html"), "html");
  assert.equal(mediaKindOf("app.tsx"), null);
  assert.equal(mediaKindOf(".png"), null);
  assert.equal(mediaKindOf("data:image/png;base64,AAAA"), "image");
});

test("cleanReference strips wrappers, punctuation and line suffixes", () => {
  assert.equal(cleanReference("`C:/a/b.png`"), "C:/a/b.png");
  assert.equal(cleanReference("<https://x.dev/a.png>"), "https://x.dev/a.png");
  assert.equal(cleanReference("assets/a.png."), "assets/a.png");
  assert.equal(cleanReference("assets/a.png)"), "assets/a.png");
  assert.equal(cleanReference("assets/a (1).png"), "assets/a (1).png");
  assert.equal(cleanReference("src/a.png:12"), "src/a.png");
  assert.equal(cleanReference("src/a.png:12:3"), "src/a.png");
  assert.equal(cleanReference("src/a.png#L4-L9"), "src/a.png");
  assert.equal(cleanReference("assets/a.png。"), "assets/a.png");
});

test("absolute Windows paths load through host-files", () => {
  const ref = parseMediaRef("C:\\Users\\Keisu\\My Pics\\shot.png");
  assert.ok(ref);
  assert.equal(ref.location.type, "absolute");
  assert.equal(ref.name, "shot.png");
  assert.equal(resolveMediaUrl(ref, ctx), "/api/v1/threads/thr_abc/host-files/C%3A/Users/Keisu/My%20Pics/shot.png");
});

test("POSIX absolute and file:// URLs", () => {
  const posix = parseMediaRef("/Users/k/clip.mov");
  assert.ok(posix);
  assert.equal(resolveMediaUrl(posix, ctx), "/api/v1/threads/thr_abc/host-files/Users/k/clip.mov");
  const fileUrl = parseMediaRef("file:///C:/Users/k/a%20b.gif");
  assert.ok(fileUrl);
  assert.equal(fileUrl.location.type, "absolute");
  assert.equal(encodeHostPath("C:/Users/k/a b.gif"), "C%3A/Users/k/a%20b.gif");
});

test("relative paths need an environment", () => {
  const ref = parseMediaRef("./assets/日本語.webp");
  assert.ok(ref);
  assert.equal(
    resolveMediaUrl(ref, ctx),
    `/api/v1/environments/env_123/files/assets/${encodeURIComponent("日本語")}.webp`,
  );
  assert.equal(resolveMediaUrl(ref, { threadId: "thr_abc", environmentId: null }), null);
});

test("non-media and unsupported references are rejected", () => {
  assert.equal(parseMediaRef("src/app.tsx"), null);
  assert.equal(parseMediaRef("~/pics/a.png"), null);
  assert.equal(parseMediaRef("../outside.png"), null);
  assert.equal(parseMediaRef("mailto:a@b.png"), null);
  assert.equal(parseMediaRef("\\\\server\\share\\a.png"), null);
});

test("URLs pass through", () => {
  const ref = parseMediaRef("https://example.com/demo.webm");
  assert.ok(ref);
  assert.equal(resolveMediaUrl(ref, ctx), "https://example.com/demo.webm");
});

test("media fence parsing", () => {
  const parsed = parseMediaList(`
# comment
C:/a/one.png | First shot
- assets/two.mp4
not-media.txt
`);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0]?.caption, "First shot");
  assert.equal(parsed[0]?.ref?.kind, "image");
  assert.equal(parsed[1]?.ref?.kind, "video");
  assert.equal(parsed[2]?.ref, null);
});
