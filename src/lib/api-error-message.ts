/**
 * Extracts a human-readable error message from Yuva Bharath API responses.
 * Handles both `{ message: "..." }` and `{ error: { code, message } }` shapes
 * so UI components never render "[object Object]".
 */
export function extractApiErrorMessage(payload: unknown, fallback: string): string {
  if (!payload) return fallback;
  if (typeof payload === "string") return payload.trim() || fallback;
  if (typeof payload === "object") {
    const obj = payload as { message?: unknown; error?: unknown };
    if (typeof obj.message === "string" && obj.message.trim()) {
      return obj.message.trim();
    }
    if (typeof obj.error === "string" && obj.error.trim()) {
      return obj.error.trim();
    }
    if (obj.error && typeof obj.error === "object") {
      const nested = obj.error as { message?: unknown };
      if (typeof nested.message === "string" && nested.message.trim()) {
        return nested.message.trim();
      }
    }
  }
  return fallback;
}
