// Workspace-relative paths need the thread's environment id. Fetch it once per
// thread from bb's REST API (same-origin) and share the answer.
import { useEffect, useState } from "react";

const cache = new Map<string, Promise<string | null>>();

export function environmentIdFor(threadId: string): Promise<string | null> {
  let pending = cache.get(threadId);
  if (!pending) {
    pending = fetch(`/api/v1/threads/${encodeURIComponent(threadId)}`, { credentials: "same-origin" })
      .then((response) => (response.ok ? response.json() : null))
      .then((thread: { environmentId?: unknown } | null) =>
        typeof thread?.environmentId === "string" ? thread.environmentId : null,
      )
      .catch(() => null);
    cache.set(threadId, pending);
    // A failure is retried next time instead of being cached forever.
    void pending.then((id) => {
      if (id === null) cache.delete(threadId);
    });
  }
  return pending;
}

/** `undefined` while loading, then the id or null. */
export function useEnvironmentId(threadId: string, needed: boolean): string | null | undefined {
  const [state, setState] = useState<{ threadId: string; id: string | null } | null>(null);
  useEffect(() => {
    if (!needed) return;
    let live = true;
    void environmentIdFor(threadId).then((id) => {
      if (live) setState({ threadId, id });
    });
    return () => {
      live = false;
    };
  }, [threadId, needed]);
  if (!needed) return null;
  return state?.threadId === threadId ? state.id : undefined;
}
