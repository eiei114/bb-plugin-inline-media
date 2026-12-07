// bb-plugin-inline-media — backend entry.
//
// Everything happens in the app bundle (app.tsx). Files load through bb's own
// same-origin file routes, so the backend only logs that the plugin loaded.
import type { BbPluginApi } from "@get-bb/plugin-sdk";

export default async function plugin(bb: BbPluginApi) {
  bb.log.info("loaded");
}
