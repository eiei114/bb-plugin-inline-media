See the images, videos, and pages an agent talks about, right in the thread,
like T3 Code.

## What you get

- **Automatic previews.** When a reply mentions an image, video, or audio
  file (a path in inline code, a link, or a bare absolute path or URL), a
  preview strip appears under the reply. HTML files get a card with a
  Preview button. Missing files are skipped.
- **Videos in Markdown.** `![demo](clip.mp4)` plays as a video instead of a
  broken image.
- **Galleries.** A ` ```media ` fence (one path per line, optional
  ` | caption`) shows a captioned grid; `::media{src="…"}` shows one item.
- **Full-screen viewer.** Click an image or video to open it full screen;
  arrow keys step through the rest, Esc closes.

Local files load through bb's own file routes, so previews also work when you
open bb remotely.

## How it works

The plugin decorates assistant messages in the timeline and registers a
`media` code fence and a `media` directive. Agents learn the syntax from its
`inline-media` skill. Nothing leaves your bb.
