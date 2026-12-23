/**
 * The last reading this browser opened, so a returning reader can pick it up
 * from the home page. Kept on the device only; nothing is sent to the server.
 */
export const LAST_READING_KEY = 'biaslens:last-reading';

export interface LastReading {
  id: string;
  title: string;
}

const ID = /^[A-Za-z0-9_-]{8,40}$/;

export function parseLastReading(raw: string | null): LastReading | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { id?: unknown; title?: unknown };
    if (typeof value.id !== 'string' || !ID.test(value.id)) return null;
    const title = typeof value.title === 'string' ? value.title.trim().slice(0, 180) : '';
    return { id: value.id, title };
  } catch {
    return null;
  }
}

export function rememberLastReading(id: string, title: string): void {
  if (typeof window === 'undefined' || !ID.test(id)) return;
  try {
    window.localStorage.setItem(
      LAST_READING_KEY,
      JSON.stringify({ id, title: title.trim().slice(0, 180) }),
    );
  } catch {
    // Private mode can refuse storage; the reading itself is unchanged.
  }
}

export function readLastReading(): LastReading | null {
  if (typeof window === 'undefined') return null;
  try {
    return parseLastReading(window.localStorage.getItem(LAST_READING_KEY));
  } catch {
    return null;
  }
}
