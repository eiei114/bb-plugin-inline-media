# bb-plugin-inline-media

Show images, videos, audio, and HTML pages inline in bb threads, like T3 Code.

| Surface | How | Code |
| --- | --- | --- |
| Automatic previews | Content script scans assistant messages for media paths/URLs (inline code, links, bare absolute paths, URLs) and appends a gallery under the message. Missing files are hidden. | `components/auto-media.tsx`, `lib/auto-detect.ts` |
| Video in Markdown | `![](clip.mp4)` → `<video controls>` (bb's renderer only knows images). | `components/auto-media.tsx` |
| ` ```media ` fence | One path/URL per line, optional ` \| caption`. | `app.tsx` (`experimental_codeFenceRenderer`) |
| `::media{src=… caption=…}` / `srcs="a,b"` | Single item or small set. | `app.tsx` (`messageDirective`) |
| Lightbox | Click image/video → full screen, ←/→, Esc. | `components/media-gallery.tsx` |

## How files load

- `https://…`, `data:image/…` — directly.
- Absolute host paths (`C:\…`, `C:/…`, `/Users/…`, `file:///…`) —
  `/api/v1/threads/<thread>/host-files/<path>` (bb's route; Range support for video).
- Workspace-relative paths — `/api/v1/environments/<env>/files/<path>`; the
  environment id comes from `GET /api/v1/threads/<thread>`.

All same-origin, so it works in the desktop app, a browser, and remotely via bb connect.

HTML pages written inline in a reply are bb's builtin `inline-vis` plugin's job;
this plugin previews HTML **files** that a reply references.

## Develop

```sh
npm install
npm test            # node --test lib/*.test.ts
npm run typecheck
bb plugin build && bb plugin reload inline-media
bb plugin install . # first time
```

`bb plugin dev` watches and reloads on change.
