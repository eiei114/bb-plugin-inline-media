---
name: inline-media
description: "Show images, screenshots, videos, audio, or HTML pages inline in a BB thread reply: mention the file path or URL, use Markdown image syntax, a ```media gallery fence, or the ::media directive."
---

# Inline media

Use this when the user should **see** an image, screenshot, video, audio
clip, or HTML page in the thread instead of only reading its path. bb shows
the media in your reply; the reader can click an image or video to open it
full screen and step through the others.

Paths can be absolute host paths (`C:\Users\me\shot.png`, `/Users/me/clip.mp4`),
workspace-relative paths (`assets/logo.png`), or `https://` URLs.

Supported: images (png, jpg, gif, webp, avif, svg, bmp), video (mp4, webm,
mov, m4v), audio (mp3, wav, ogg, m4a, flac), and HTML (html, htm).

## Pick a form

| You want                                         | Write                                                 |
| ------------------------------------------------ | ----------------------------------------------------- |
| One image or video at a specific spot            | `![alt](path/or/url.png)` (video works too: `.mp4`)   |
| Several files as a gallery, optionally captioned | a ` ```media ` fence, one path per line               |
| One item with a caption, as its own block        | `::media{src="path" caption="text"}`                  |
| Just mention files in passing                    | write the path in inline code; previews appear below |

### Gallery fence

````text
```media
C:/work/out/before.png | Before
C:/work/out/after.png | After
assets/demo.mp4
```
````

- One path or URL per line. Add ` | caption` after it if useful.
- Lines starting with `#` are ignored. Lines that are not media show a warning.
- The gallery appears once the closing fence arrives, so close it.

### Directive

```text
::media{src="reports/chart.png" caption="Weekly totals"}
::media{srcs="a.png,b.png,c.mp4"}
```

Put the directive on its own line, outside any code fence.

### Automatic previews

Any image, video, or audio path or URL you mention in an assistant reply
(inline code, a link, or a bare absolute path / URL) gets a preview strip
under the reply. HTML files show a collapsed card with a Preview button.
Files that do not exist are skipped silently. You do not need to do anything
special; just give the real path.

## Rules

- Make sure the file exists before you reference it. Write screenshots and
  generated media into the workspace or `$BB_THREAD_STORAGE` and use that
  path.
- Prefer absolute paths for files outside the workspace.
- The reader already sees the media, so do not describe where it is shown.
  Say only what the media does not.
- For a small HTML page written directly in the reply, use the `inline-vis`
  skill (` ```inline-vis ` fence) instead; this plugin shows HTML **files**.
