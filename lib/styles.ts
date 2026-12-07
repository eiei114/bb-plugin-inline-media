// One stylesheet shared by the slot components and the content script. Plain
// CSS on bb's theme variables, so it looks the same wherever it is mounted
// (content-script roots live outside any plugin CSS scope).

const STYLE_ID = "bb-inline-media-styles";

const CSS = `
.bbim-gallery { display: flex; flex-direction: column; gap: 8px; margin: 8px 0 4px; }
.bbim-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; }
.bbim-grid.bbim-count-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.bbim-tile { position: relative; overflow: hidden; border-radius: calc(var(--radius, 8px) - 2px); border: 1px solid var(--border); background: var(--surface-recessed, var(--muted)); cursor: zoom-in; padding: 0; display: block; width: 100%; }
.bbim-grid .bbim-tile { aspect-ratio: 4 / 3; }
.bbim-grid .bbim-tile img { width: 100%; height: 100%; object-fit: cover; display: block; }
.bbim-tile:hover { border-color: var(--ring, var(--border)); }
.bbim-single { display: inline-block; width: auto; max-width: 100%; }
.bbim-single img { display: block; max-width: 100%; max-height: max(360px, 50vh); object-fit: contain; }
.bbim-video { display: block; width: auto; max-width: 100%; min-width: 240px; max-height: max(360px, 60vh); border-radius: calc(var(--radius, 8px) - 2px); border: 1px solid var(--border); background: #000; }
.bbim-audio { display: block; width: 100%; }
.bbim-caption { font-size: 12px; color: var(--muted-foreground); margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bbim-tile-name { position: absolute; left: 0; right: 0; bottom: 0; padding: 14px 6px 4px; font-size: 11px; color: #fff; background: linear-gradient(transparent, rgba(0,0,0,.6)); text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: 0; transition: opacity .15s; }
.bbim-tile:hover .bbim-tile-name, .bbim-tile:focus-visible .bbim-tile-name { opacity: 1; }
.bbim-broken { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted-foreground); border: 1px dashed var(--border); border-radius: calc(var(--radius, 8px) - 2px); padding: 6px 10px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bbim-card { border: 1px solid var(--border); border-radius: calc(var(--radius, 8px) - 2px); overflow: hidden; background: var(--card, transparent); }
.bbim-card-head { display: flex; align-items: center; gap: 8px; padding: 6px 10px; font-size: 12px; color: var(--muted-foreground); }
.bbim-card-head .bbim-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--foreground); font-family: var(--font-mono, monospace); }
.bbim-btn { font: inherit; font-size: 12px; color: var(--foreground); background: transparent; border: 1px solid var(--border); border-radius: 6px; padding: 2px 8px; cursor: pointer; text-decoration: none; }
.bbim-btn:hover { background: var(--accent, var(--muted)); }
.bbim-frame { display: block; width: 100%; border: 0; border-top: 1px solid var(--border); background: #fff; }
.bbim-lightbox { position: fixed; inset: 0; z-index: 2147483000; background: rgba(0,0,0,.88); display: flex; align-items: center; justify-content: center; }
.bbim-lightbox-media { max-width: 94vw; max-height: 86vh; object-fit: contain; box-shadow: 0 10px 40px rgba(0,0,0,.5); }
.bbim-lightbox-bar { position: absolute; top: 0; left: 0; right: 0; display: flex; align-items: center; gap: 8px; padding: 10px 14px; color: #fff; font-size: 13px; }
.bbim-lightbox-bar .bbim-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bbim-lightbox button, .bbim-lightbox a { color: #fff; background: rgba(255,255,255,.12); border: 0; border-radius: 6px; padding: 4px 10px; font: inherit; cursor: pointer; text-decoration: none; }
.bbim-lightbox button:hover, .bbim-lightbox a:hover { background: rgba(255,255,255,.24); }
.bbim-nav { position: absolute; top: 50%; transform: translateY(-50%); font-size: 22px !important; padding: 10px 14px !important; }
.bbim-nav-prev { left: 12px; } .bbim-nav-next { right: 12px; }
.bbim-auto { margin-top: 4px; }
.bbim-hidden-source { display: none !important; }
`;

export function ensureStyles(doc: Document = document): void {
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  doc.head.appendChild(style);
}

export function removeStyles(doc: Document = document): void {
  doc.getElementById(STYLE_ID)?.remove();
}
