/**
 * Ask for a rewrite or simulation and wait for it. The server answers at once
 * with a job (or, for a reader's own key, with the text); this follows the job
 * until it is done and returns the same payload a waiting request would have,
 * so every caller reads one shape. `onWait` hears where the job stands.
 */
import { followJob } from './jobs';

export type RewritePayload = {
  ok?: boolean;
  rewrite?: { id: string; profileQid?: string | null } & Record<string, unknown>;
  prompt?: string;
  error?: { message?: string; reason?: string } & Record<string, unknown>;
};

export type WaitState = { state: 'queued'; ahead: number } | { state: 'running' };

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
  const outcome = await followJob<{ rewrite?: RewritePayload['rewrite'] }>(first.job.id, {
    signal: options.signal,
    onUpdate: (update) =>
      options.onWait?.(
        update.state === 'queued' ? { state: 'queued', ahead: update.ahead } : { state: 'running' },
      ),
  });
  return outcome.ok
    ? { status: 200, payload: { ok: true, rewrite: outcome.value.rewrite } }
    : { status: outcome.status, payload: { ok: false, error: outcome.error } };
}
