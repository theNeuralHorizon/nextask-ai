export const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const SESSION_KEY = "nextask-session-id";
let sessionId: string | null = null;

/**
 * Random id that tells the backend which visitor's data to use. Anyone who has it can
 * read that data, so it never goes in a URL or a log.
 */
export function getSessionId(): string {
  if (sessionId) return sessionId;
  try {
    sessionId = localStorage.getItem(SESSION_KEY);
  } catch {
    // Storage is blocked: the session lasts until the page is reloaded.
  }
  if (!sessionId) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    sessionId = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    try {
      localStorage.setItem(SESSION_KEY, sessionId);
    } catch {
      // As above.
    }
  }
  return sessionId;
}

/** fetch() for the NexTask API, sent as the current visitor. */
export function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("X-Session-Id", getSessionId());
  // Minutes ahead of UTC, so that the backend plans on the visitor's clock.
  headers.set("X-Utc-Offset", String(-new Date().getTimezoneOffset()));
  return fetch(`${API_BASE}${path}`, { ...init, headers });
}
