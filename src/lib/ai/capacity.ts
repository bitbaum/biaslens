/**
 * The free models' capacity, as this process has seen it. One cooldown for
 * every model call: a link that refused with a rate limit (Groq's daily token
 * pool included) is skipped until the time it named, so the next free
 * provider answers at once instead of after a round of refusals, and the
 * health check and /numbers can say what is cooling and until when.
 *
 * Process-local, as ai-kit's cooldown is: a restart forgets it, at the cost
 * of one refused request per link.
 */
import {
  ChainExhaustedError,
  createLinkCooldown,
  freeChain,
  usableChain,
  type Link,
  type LinkCooldown,
} from '@bitbaum/ai-kit';

const state = globalThis as unknown as { biaslensCooldown?: LinkCooldown };
export const linkCooldown: LinkCooldown = (state.biaslensCooldown ??= createLinkCooldown());

/** Pass into `complete({...})`: the chain without cooling links, and the refusals recorded. */
export function cooled(chain: Link[]): { chain: Link[]; onLinkFailure: LinkCooldown['record'] } {
  return { chain: linkCooldown.filter(chain), onLinkFailure: linkCooldown.record };
}

export interface FreeCapacity {
  /** Free providers with a key on this server, by name (never the key). */
  providers: string[];
  links: number;
  /** Links at a rate limit now, and when each comes back (ISO time). */
  cooling: { link: string; until: string }[];
}

export function freeCapacity(env: Record<string, string | undefined> = process.env): FreeCapacity {
  const chain = usableChain(freeChain('BIASLENS'), env);
  const now = Date.now();
  return {
    providers: [...new Set(chain.map((link) => link.provider.id))],
    links: chain.length,
    cooling: linkCooldown
      .cooling()
      .filter((item) => item.until > now)
      .map((item) => ({ link: item.link, until: new Date(item.until).toISOString() })),
  };
}

/**
 * When every free model refused with a rate limit, how long until the first
 * comes back, in minutes; null when the failure was something else. Says the
 * truth to the reader instead of "try again later".
 */
export function minutesUntilCapacity(error: unknown): number | null {
  if (!(error instanceof ChainExhaustedError) || !error.failures.length) return null;
  const limited = error.failures.every((failure) =>
    /\b429\b|rate limit|capacity|daily/i.test(failure.message),
  );
  if (!limited) return null;
  const soonest = linkCooldown
    .cooling()
    .map((item) => item.until)
    .filter((until) => until > Date.now())
    .sort((a, b) => a - b)[0];
  return soonest ? Math.max(1, Math.ceil((soonest - Date.now()) / 60_000)) : 60;
}
