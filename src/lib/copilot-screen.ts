// What Sirius can do on the screen itself (2026-12-16): fill a work form, open a dialog. Forms and dialogs register
// here while they are mounted; the copilot looks them up by name when the user accepts a nudge. Nothing here talks to
// the server, and only work forms register: never profile, contact, login or payment forms.

export type FormHandle = {
  /** The form's current values, read only when the user accepts a fill. */
  values: () => Record<string, unknown>;
  /** Puts suggested values into the form. The user still reviews and submits it. */
  apply: (values: Record<string, unknown>) => void;
};
export type DialogOpener = (params: Record<string, unknown>) => void;

const forms = new Map<string, FormHandle>();
const dialogs = new Map<string, DialogOpener>();

export function registerForm(name: string, handle: FormHandle) {
  forms.set(name, handle);
  return () => {
    if (forms.get(name) === handle) forms.delete(name);
  };
}

export function registerDialog(name: string, open: DialogOpener) {
  dialogs.set(name, open);
  return () => {
    if (dialogs.get(name) === open) dialogs.delete(name);
  };
}

export const formHandle = (name: string) => forms.get(name);
export const dialogOpener = (name: string) => dialogs.get(name);

/**
 * Whether a press or a focus move went into Sirius (its cat, bubble or chat). A popover uses this to stay open while
 * the user answers Sirius about it, instead of treating that as a click outside.
 */
export function insideSirius(event: Event | undefined): boolean {
  const inside = (node: EventTarget | null | undefined) =>
    node instanceof Element && !!node.closest("[data-sirius]");
  return (
    !!event &&
    (inside(event.target) || inside((event as FocusEvent).relatedTarget))
  );
}
