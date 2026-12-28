/**
 * Which model writes a simulated voice. A voice lives or dies by the model:
 * the free chain's small models answer the charges but do not sound like
 * anyone. So a simulation takes the best model it is allowed, in this order:
 *
 *  1. `own`: the reader's own key and model (ai-kit `byok`). Their account,
 *     their cost; the key travels with the request and is never stored or
 *     logged here.
 *  2. `strong`: a paid model the server names in `BIASLENS_VOICE_MODEL`
 *     (`vendor:model`). Used only for a signed-in paying reader, and only
 *     when ai-kit's spend rules allow it (kill switch off, BiasLens opted in)
 *     and while the day's caps have room; ai-kit then steps down to the free
 *     chain by itself. Anonymous and non-paying readers stay on the free
 *     chain whatever the env flags say.
 *  3. `free`: the fleet's free chain, as before.
 *
 * Env flags alone never spend: a paid link is offered only when the caller
 * says this reader is a paying subscriber (`paidReader`).
 */
import {
  freeChain,
  paidAllowed,
  usableChain,
  type Env,
  type Link,
  type Provider,
} from '@bitbaum/ai-kit';
import { byokChain, byokVendor, isByokConfig, type ByokConfig } from '@bitbaum/ai-kit/byok';
import { BRAND } from '@/lib/config/brand';

import { APP } from './app';

export { APP };

/**
 * The free models in the order they are asked to write a voice. Not measured
 * yet by the voice eval (the free budget ran out on 30 Nov); taken from live
 * texts compared on 1 Dec 2026: the same Karp case was recognisably Karp from
 * qwen3.8-27b and flat press prose from gpt-oss-20b, which also wrote a
 * Blocher who spoke for a company he has nothing to do with. So the small
 * model is asked last. Models not listed keep their place between the two
 * groups. Readings keep ai-kit's own order.
 */
export const VOICE_ORDER = [
  'qwen/qwen3.8-27b',
  'nvidia/nemotron-3-super-120b-a12b',
  'openai/gpt-oss-120b',
  'google/gemma-4-26b-a4b-it',
] as const;
export const VOICE_LAST = [
  'nvidia/nemotron-3.5-lightning',
  'openrouter/free',
  'openai/gpt-oss-20b',
] as const;

function voiceRank(link: Link): number {
  const model = link.model.toLowerCase().replace(/:free$/, '');
  const first = (VOICE_ORDER as readonly string[]).indexOf(model);
  if (first >= 0) return first;
  const last = (VOICE_LAST as readonly string[]).indexOf(model);
  return last >= 0 ? 100 + last : 50;
}

/**
 * Links that cannot write a full-length text: Groq allows qwen3.8-27b 1,000
 * output tokens a minute, below the 2,400 a full text asks for, and refuses
 * such a request as too large.
 */
export const SHORT_TEXTS_ONLY = ['groq:qwen/qwen3.8-27b'] as const;

/**
 * Is a link among these strong enough to write a person's voice at this
 * length? False when only the models asked last are left (or none).
 */
export function strongVoiceAvailable(links: Link[], length: 'short' | 'full'): boolean {
  return links.some((link) => {
    const model = link.model.toLowerCase().replace(/:free$/, '');
    if ((VOICE_LAST as readonly string[]).includes(model)) return false;
    if (
      length === 'full' &&
      (SHORT_TEXTS_ONLY as readonly string[]).includes(`${link.provider.id}:${model}`)
    )
      return false;
    return true;
  });
}

/** The free chain, its strongest voices first. Stable: equal ranks keep ai-kit's order. */
export function voiceOrder(chain: Link[]): Link[] {
  return chain
    .map((link, index) => ({ link, index, rank: voiceRank(link) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.link);
}

export type VoiceTier = 'own' | 'strong' | 'free';

export interface VoiceChain {
  tier: VoiceTier;
  chain: Link[];
  env: Env;
  extraHeaders?: Record<string, string>;
}

/** The env var each vendor's key conventionally lives in on the box. */
const KEY_ENV: Record<string, string> = {
  anthropic: 'ANTHROPIC_API_KEY',
  openai: 'OPENAI_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
  google: 'GEMINI_API_KEY',
  groq: 'GROQ_API_KEY',
  mistral: 'MISTRAL_API_KEY',
  deepseek: 'DEEPSEEK_API_KEY',
  xai: 'XAI_API_KEY',
  together: 'TOGETHER_API_KEY',
  cerebras: 'CEREBRAS_API_KEY',
};

/** `BIASLENS_VOICE_MODEL=vendor:model` as a paid provider row, or null when unset or malformed. */
export function strongProvider(env: Env): Provider | null {
  const spec = env.BIASLENS_VOICE_MODEL?.trim();
  if (!spec) return null;
  const at = spec.indexOf(':');
  if (at < 1) return null;
  const vendor = byokVendor(spec.slice(0, at));
  const model = spec.slice(at + 1).trim();
  const keyEnv = vendor && KEY_ENV[vendor.id];
  if (!vendor || !keyEnv || !/^[\w./:@-]{2,120}$/.test(model)) return null;
  return {
    id: vendor.id,
    baseUrl: vendor.baseUrl,
    keyEnv,
    models: [model],
    dailyTokens: 0,
    // Named for a simulation on purpose, so it is paid whatever the id looks like.
    paid: true,
    routed: vendor.routed,
    envPrefix: APP,
  };
}

export function parseOwnModel(input: unknown): ByokConfig | null {
  return isByokConfig(input) ? input : null;
}

export function voiceChain(
  env: Env,
  options: {
    own?: ByokConfig | null;
    simulated: boolean;
    siteUrl?: string | null;
    /** Signed-in paying reader. Unset or false: free chain, even if paid env is on. */
    paidReader?: boolean;
  },
): VoiceChain {
  if (options.own) {
    const own = byokChain(
      options.own,
      options.siteUrl ? { url: options.siteUrl, title: BRAND.name } : undefined,
    );
    return { tier: 'own', chain: own.chain, env: own.env, extraHeaders: own.extraHeaders };
  }
  const free = freeChain(APP);
  const strong =
    options.simulated && options.paidReader === true && paidAllowed(APP, env)
      ? strongProvider(env)
      : null;
  if (strong) {
    const chain = usableChain([strong, ...free], env);
    if (chain[0]?.provider === strong)
      return { tier: 'strong', chain: [chain[0], ...voiceOrder(chain.slice(1))], env };
  }
  const chain = usableChain(free, env);
  return { tier: 'free', chain: options.simulated ? voiceOrder(chain) : chain, env };
}
