import type { PageEntity, ScreenContext, ScreenForm } from "@/lib/api";

// What the user is looking at, for the copilot (2026-12-14). Pages describe themselves with `usePageContext`; the
// copilot reads the merged picture when the user sends a message. Several parts of one screen can each add theirs:
// the event page its event, the workdesk its tab, the request window its request. Ids and titles only.
//
// Since 2026-12-16 a part can also name the dialog that is open and the work form on screen (its field names and
// which are filled, never the values), so Sirius can offer help at the right moment.

/** `level` orders the views of nested parts (the page 0, a tab 1, a filter inside it 2). */
export type PagePart = {
  view?: string;
  level?: number;
  entities?: PageEntity[];
  /** The dialog this part has open, by its registered name. */
  dialog?: string;
  /** The work form this part shows. */
  form?: ScreenForm;
};

// Broad to specific, so the last entity is the one the user most likely means by "this".
const RANK: Record<PageEntity["kind"], number> = {
  organization: 0,
  event: 1,
  appeal: 1,
  request: 2,
  mission: 3,
};

const parts = new Map<symbol, PagePart>();
const listeners = new Set<() => void>();
let snapshot: PagePart = {};

function rebuild() {
  const entities = new Map<string, PageEntity>();
  for (const part of parts.values())
    for (const e of part.entities ?? []) entities.set(`${e.kind}:${e.id}`, e);
  // Children register before their parents, so order by level and kind, not by arrival.
  const views = [...parts.values()]
    .filter((p) => p.view)
    .sort((a, b) => (a.level ?? 0) - (b.level ?? 0))
    .map((p) => p.view);
  snapshot = {
    view: views.join(" › ") || undefined,
    entities: [...entities.values()]
      .sort((a, b) => RANK[a.kind] - RANK[b.kind])
      .slice(-10),
    // The innermost one wins: a form inside a dialog inside a page.
    dialog: byDepth().find((p) => p.dialog)?.dialog,
    form: byDepth().find((p) => p.form)?.form,
  };
  for (const listener of listeners) listener();
}

const byDepth = () =>
  [...parts.values()].sort((a, b) => (b.level ?? 0) - (a.level ?? 0));

export function setPagePart(key: symbol, part: PagePart | null) {
  if (part) parts.set(key, part);
  else parts.delete(key);
  rebuild();
}

export function subscribePageContext(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const pageSnapshot = () => snapshot;

/** The context sent with a turn: the current path (no query) and what the pages on screen said about themselves. */
export function currentPageContext(): ScreenContext | undefined {
  if (typeof window === "undefined") return undefined;
  return {
    path: window.location.pathname.slice(0, 300),
    ...(snapshot.view ? { view: snapshot.view.slice(0, 300) } : {}),
    entities: (snapshot.entities ?? []).map((e) => ({
      ...e,
      label: e.label.slice(0, 200),
    })),
    ...(snapshot.dialog ? { dialog: snapshot.dialog.slice(0, 80) } : {}),
    ...(snapshot.form
      ? {
          form: {
            name: snapshot.form.name,
            fields: snapshot.form.fields.slice(0, 40),
            filled: snapshot.form.filled.slice(0, 40),
          },
        }
      : {}),
  };
}
