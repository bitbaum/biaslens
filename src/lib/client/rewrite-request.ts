/**
 * Ask for a rewrite or simulation and wait for it. The server answers at once
 * with a job (or, for a reader's own key, with the text); this follows the job
 * until it is done and returns the same payload a waiting request would have,
 * so every caller reads one shape. `onWait` hears where the job stands.
 */
export type RewritePayload = {
  ok?: boolean;
  rewrite?: { id: string; profileQid?: string | null } & Record<string, unknown>;
  prompt?: string;
  error?: { message?: string; reason?: string } & Record<string, unknown>;
};

export type WaitState = { state: 'queued'; ahead: number } | { state: 'running' };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function requestRewrite(
  body: unknown,
  options: { signal?: AbortSignal; onWait?: (state: WaitState) => void } = {},
): Promise<{ status: number; payload: RewritePayload }> {
  const response = await fetch('/api/rewrite', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: options.signal,
  });
  const first = (await response.json()) as RewritePayload & { job?: { id: string } };
  if (response.status !== 202 || !first.job) return { status: response.status, payload: first };
  // Follow the job: quickly at first, then every few seconds, for up to four minutes.
  const started = Date.now();
  for (let attempt = 0; Date.now() - started < 4 * 60_000; attempt++) {
    await sleep(attempt < 5 ? 1_500 : 3_000);
    options.signal?.throwIfAborted();
    const poll = await fetch('/api/jobs/' + first.job.id, {
      signal: options.signal,
      cache: 'no-store',
    });
    const state = (await poll.json()) as RewritePayload & {
      state?: 'queued' | 'running' | 'done' | 'failed';
      ahead?: number;
      status?: number;
    };
    if (state.state === 'done')
      return { status: 200, payload: { ok: true, rewrite: state.rewrite } };
    if (state.state === 'failed' || !poll.ok)
      return { status: state.status ?? poll.status, payload: { ok: false, error: state.error } };
    options.onWait?.(
      state.state === 'queued'
        ? { state: 'queued', ahead: state.ahead ?? 0 }
        : { state: 'running' },
    );
  }
  return {
    status: 504,
    payload: {
      ok: false,
      error: {
        message:
          'This is taking longer than it should. It may still appear on the profile; try again in a minute.',
      },
    },
  };
}
