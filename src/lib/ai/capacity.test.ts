import {
  ChainExhaustedError,
  freeChain,
  linkId,
  LinkFailure,
  sharedTurnMemory,
  TurnUnanswered,
  usableChain,
} from '@bitbaum/ai-kit';
import { describe, expect, it } from 'vitest';

import { MODELS, modelProfile } from '@/lib/config/models';

import { freeCapacity, freeModelsHere, linkCooldown, minutesUntilCapacity } from './capacity';

const env = { GROQ_API_KEY: 'test-key', OPENROUTER_API_KEY: 'test-key' };

describe('free AI capacity', () => {
  it('names the providers that have a key, never the key', () => {
    const capacity = freeCapacity(env);
    expect(capacity.providers).toEqual(expect.arrayContaining(['groq']));
    expect(capacity.links).toBeGreaterThan(1);
    expect(JSON.stringify(capacity)).not.toContain('test-key');
  });

  it('says when capacity comes back when every free model refused with a rate limit', () => {
    const [link] = usableChain(freeChain('BIASLENS'), env);
    linkCooldown.record(
      link!,
      new LinkFailure(link!, 'Rate limit reached: tokens per day', {
        status: 429,
        kind: 'daily',
        retryAfter: 600,
      }),
    );
    expect(freeCapacity(env).cooling.map((item) => item.link)).toHaveLength(1);
    const exhausted = new ChainExhaustedError([
      { link: link!, message: '429 daily — Rate limit reached for model on tokens per day' },
    ]);
    const minutes = minutesUntilCapacity(exhausted);
    expect(minutes).toBeGreaterThanOrEqual(9);
    expect(minutes).toBeLessThanOrEqual(10);
  });

  it('says nothing about capacity when a model failed for another reason', () => {
    const [link] = usableChain(freeChain('BIASLENS'), env);
    expect(
      minutesUntilCapacity(new ChainExhaustedError([{ link: link!, message: '500 server error' }])),
    ).toBeNull();
    expect(minutesUntilCapacity(new Error('boom'))).toBeNull();
  });
});

describe('the free models this server asks', () => {
  const slugs = (from: Record<string, string | undefined>) =>
    freeModelsHere(from).models.map((model) => model.slug);
  // The chain's links that have a profile. Read from ai-kit, never named here:
  // a test that names the chain's models breaks when ai-kit retires one.
  const profiled = usableChain(freeChain('BIASLENS'), env).filter((link) =>
    modelProfile(link.model),
  );

  it('lists the models of the chain that have a profile, each once', () => {
    const asked = slugs(env);
    expect(asked).toEqual([...new Set(profiled.map((link) => modelProfile(link.model)!.slug))]);
    expect(asked.length).toBeGreaterThanOrEqual(3);
  });

  it('does not list a model the server keeps for another product', () => {
    const first = profiled[0]!;
    const slug = modelProfile(first.model)!.slug;
    const kept = { ...env, AI_RESERVED_MODELS: `${linkId(first)}=ANOTHER_APP` };
    expect(slugs(env)).toContain(slug);
    expect(slugs(kept)).not.toContain(slug);
    expect(slugs(kept)).toHaveLength(slugs(env).length - 1);
  });

  it('lists it when it is kept for BiasLens', () => {
    const ours = { ...env, AI_RESERVED_MODELS: `${linkId(profiled[0]!)}=BIASLENS` };
    expect(slugs(ours)).toEqual(slugs(env));
  });

  it('counts a model at a rate limit as not available, and still lists it', () => {
    // The last one: an earlier test in this file cooled the chain's first link.
    const link = profiled.at(-1)!;
    const before = freeModelsHere(env);
    linkCooldown.record(
      link,
      new LinkFailure(link, 'Rate limit reached: tokens per day', {
        status: 429,
        kind: 'daily',
        retryAfter: 600,
      }),
    );
    const after = freeModelsHere(env);
    expect(after.models).toEqual(before.models);
    expect(after.available).toBe(before.available! - 1);
  });

  it('gives every profile, and no count, on a server without a free key', () => {
    const none = freeModelsHere({});
    expect(none.models).toEqual(MODELS);
    expect(none.available).toBeNull();
  });
});

// Last in this file: it cools one more link of the chain.
describe('one memory with the model calls', () => {
  it('shows a refusal a model call recorded, and says when capacity is back when none could be asked', () => {
    const link = usableChain(freeChain('BIASLENS'), env)[1]!;
    sharedTurnMemory().failed(
      link,
      new LinkFailure(link, 'Rate limit reached: tokens per minute', {
        status: 429,
        kind: 'capacity',
        retryAfter: 120,
      }),
    );
    expect(freeCapacity(env).cooling.map((item) => item.link)).toContain(linkId(link));

    // Every link already at its limit, so ai-kit asked none and says so itself.
    const minutes = minutesUntilCapacity(new TurnUnanswered('crowded', [], Date.now() + 120_000));
    expect(minutes).toBeGreaterThanOrEqual(1);
    expect(minutes).toBeLessThanOrEqual(10);
    // A job that stepped back, or a failure of another kind, is not a full allowance.
    expect(minutesUntilCapacity(new TurnUnanswered('deferred', [], null))).toBeNull();
    expect(minutesUntilCapacity(new TurnUnanswered('failed', [], null))).toBeNull();
  });
});
