/**
 * Follow a queued job until it is done or failed: quickly at first, then
 * every few seconds, for up to `maxMs`. `onUpdate` hears where it stands
 * (queued with how many ahead, or running with its stage).
 */
export type JobUpdate =
  | { state: 'queued'; ahead: number; stage: string | null }
  | { state: 'running'; stage: string | null };

export type JobOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; status: number; error: { message?: string } & Record<string, unknown> };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function followJob<T>(
  id: string,
  options: { signal?: AbortSignal; onUpdate?: (update: JobUpdate) => void; maxMs?: number } = {},
): Promise<JobOutcome<T>> {
  const started = Date.now();
  for (let attempt = 0; Date.now() - started < (options.maxMs ?? 4 * 60_000); attempt++) {
    await sleep(attempt < 5 ? 1_500 : 3_000);
    options.signal?.throwIfAborted();
    const poll = await fetch('/api/jobs/' + id, { signal: options.signal, cache: 'no-store' });
    const state = (await poll.json()) as {
      state?: 'queued' | 'running' | 'done' | 'failed';
      ahead?: number;
      stage?: string | null;
      status?: number;
      error?: { message?: string } & Record<string, unknown>;
    } & Record<string, unknown>;
    if (state.state === 'done') return { ok: true, value: state as T };
    if (state.state === 'failed' || !poll.ok)
      return { ok: false, status: state.status ?? poll.status, error: state.error ?? {} };
    options.onUpdate?.(
      state.state === 'queued'
        ? { state: 'queued', ahead: state.ahead ?? 0, stage: state.stage ?? null }
        : { state: 'running', stage: state.stage ?? null },
    );
  }
  return {
    ok: false,
    status: 504,
    error: {
      code: 'TIMEOUT',
      message: 'This is taking longer than it should. It may still finish; try again in a minute.',
    },
  };
}
