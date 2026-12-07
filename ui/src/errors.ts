import i18n from "./i18n";

export interface UiError {
  code: string;
  message: string;
  field: string | null;
}

/** Normalizes whatever a rejected command returned (CoreError object, string, Error). */
export function toUiError(e: unknown): UiError {
  if (e && typeof e === "object" && "code" in e) {
    const o = e as { code: unknown; message?: unknown; field?: unknown };
    return {
      code: String(o.code),
      message: o.message ? String(o.message) : String(o.code),
      field: o.field ? String(o.field) : null,
    };
  }
  if (e instanceof Error) return { code: "unknown", message: e.message, field: null };
  return { code: "unknown", message: String(e), field: null };
}

/** Translated message for an error code, falling back to the backend message. */
export function errorText(e: unknown, vars: Record<string, unknown> = {}): string {
  const err = toUiError(e);
  const key = `errors.${err.code}`;
  return i18n.exists(key) ? i18n.t(key, { ...vars, field: err.field ?? "" }) : err.message;
}
