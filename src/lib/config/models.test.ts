import { freeChain, usableChain } from '@bitbaum/ai-kit';
import { describe, expect, it } from 'vitest';

import { MODELS, modelBySlug, modelProfile } from './models';

/** Chain models with no public listing to profile from. */
const UNPROFILED = new Set(['openrouter/free', 'cohere/north-mini-code:free']);

describe('model profiles', () => {
  it('finds a model however the provider wrote its id', () => {
    expect(modelProfile('groq/qwen/qwen3.8-27b')?.name).toBe('Qwen3.8 27B');
    expect(modelProfile('openrouter/google/gemma-4-26b-a4b-it:free')?.developer).toBe(
      'Google DeepMind',
    );
    expect(modelProfile('openai/gpt-oss-120b')?.slug).toBe('gpt-oss-120b');
    expect(modelProfile('some/unknown-model')).toBeNull();
    expect(modelProfile(null)).toBeNull();
  });
  it('gives every profile a source for what it says, and a slug of its own', () => {
    for (const model of MODELS) {
      expect(model.sources.length).toBeGreaterThan(0);
      expect(modelBySlug(model.slug)).toBe(model);
    }
    expect(new Set(MODELS.map((model) => model.slug)).size).toBe(MODELS.length);
  });
  it('has a profile for the free models BiasLens asks first', () => {
    const chain = usableChain(freeChain('BIASLENS'), {
      GROQ_API_KEY: 'test',
      OPENROUTER_API_KEY: 'test',
    });
    // The free router and one model without a public listing have no profile;
    // every other model the chain asks has one. Named rather than counted: a
    // count broke when ai-kit 1.37.1 dropped a retired model from the chain.
    const unprofiled = chain.filter((link) => !modelProfile(link.model)).map((link) => link.model);
    expect(unprofiled.every((id) => UNPROFILED.has(id))).toBe(true);
    expect(chain.length - unprofiled.length).toBeGreaterThanOrEqual(3);
  });
});
