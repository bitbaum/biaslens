/**
 * The free models' capacity, as this process has seen it. There is one memory
 * for every model call and it is ai-kit's: `ask()` leaves out a link that
 * refused with a rate limit (Groq's daily token pool included) until the time
 * it named, and for a while one that answered empty or too late, so the next
 * free provider answers at once instead of after a round of refusals. It is
 * read here, so the health check, /numbers and /models can say what is
 * cooling and until when.
 *
 * Process-local, as ai-kit's memory is: a restart forgets it, at the cost of
 * one refused request per link.
 */
import {
  ChainExhaustedError,
  TurnUnanswered,
  freeChain,
  linkId,
  sharedTurnMemory,
  usableChain,
  type LinkCooldown,
} from '@bitbaum/ai-kit';

import { MODELS, modelProfile, type ModelProfile } from '@/lib/config/models';

/**
 * The rate limits this process knows of: the cooldown inside the memory every
 * `ask()` reads and writes. Looked up on each use and never kept, so what the
 * pages show is what the calls act on.
 */
export const linkCooldown: LinkCooldown = {
  record: (link, error) => sharedTurnMemory().cooldown.record(link, error),
  filter: (chain) => sharedTurnMemory().cooldown.filter(chain),
  cooling: () => sharedTurnMemory().cooldown.cooling(),
};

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

export interface FreeModelsHere {
  /** The free models this server asks, in the order it asks them. */
  models: ModelProfile[];
  /** How many of them are not at a rate limit now; null on a server without a free key. */
  available: number | null;
}

/**
 * The free models a text can come from on this server, for the pages that
 * name them. It is ai-kit's chain after the server's own rules, not the list
 * of profiles: a provider without a key is not asked, and neither is a model
 * the server keeps for another product (`AI_RESERVED_MODELS`). `/models`
 * listed every profile, so it went on naming a model no reader's text could
 * come from here.
 *
 * A link without a profile (the free router) has no row; the page says in a
 * sentence what it does. On a server without any free key there is nothing to
 * read the answer from: every profile is given and `available` is null, so a
 * preview shows the table instead of an empty one.
 */
export function freeModelsHere(
  env: Record<string, string | undefined> = process.env,
): FreeModelsHere {
  const chain = usableChain(freeChain('BIASLENS'), env);
  if (chain.length === 0) return { models: [...MODELS], available: null };
  const now = Date.now();
  const cooling = new Set(
    linkCooldown
      .cooling()
      .filter((item) => item.until > now)
      .map((item) => item.link),
  );
  // One model may be served by two providers: it is available while any of them is.
  const free = new Map<ModelProfile, boolean>();
  for (const link of chain) {
    const profile = modelProfile(link.model);
    if (!profile) continue;
    free.set(profile, (free.get(profile) ?? false) || !cooling.has(linkId(link)));
  }
  return {
    models: [...free.keys()],
    available: [...free.values()].filter(Boolean).length,
  };
}

/**
 * When every free model refused with a rate limit, how long until the first
 * comes back, in minutes; null when the failure was something else. Says the
 * truth to the reader instead of "try again later".
 */
export function minutesUntilCapacity(error: unknown): number | null {
  if (!(error instanceof ChainExhaustedError)) return null;
  // Every link was already at its limit, so none was asked: ai-kit says so itself.
  const noneAsked =
    error instanceof TurnUnanswered && error.reason === 'crowded' && !error.failures.length;
  if (!noneAsked) {
    if (!error.failures.length) return null;
    const limited = error.failures.every((failure) =>
      /\b429\b|rate limit|capacity|daily/i.test(failure.message),
    );
    if (!limited) return null;
  }
  const soonest = linkCooldown
    .cooling()
    .map((item) => item.until)
    .filter((until) => until > Date.now())
    .sort((a, b) => a - b)[0];
  return soonest ? Math.max(1, Math.ceil((soonest - Date.now()) / 60_000)) : 60;
}
