import { walkChain } from '@bitbaum/ai-kit';
import { describe, expect, it } from 'vitest';

import {
  APP,
  parseOwnModel,
  strongProvider,
  strongVoiceAvailable,
  voiceChain,
} from './voice-chain';

const keys = { GROQ_API_KEY: 'g', ANTHROPIC_API_KEY: 'a' };
const on = { ...keys, AI_PAID_DISABLED: '0', BIASLENS_AI_PAID_OK: '1' };
const named = { BIASLENS_VOICE_MODEL: 'anthropic:claude-strong' };
const serve = (voice: ReturnType<typeof voiceChain>) =>
  walkChain(
    { chain: voice.chain, env: voice.env, app: APP, estimateInputTokens: 5_000 },
    async (link) => link.provider.id + '/' + link.model,
  );

describe('voiceChain', () => {
  it('stays on the free chain unless paid AI is on, a model is named, and the reader is paying', () => {
    expect(voiceChain(keys, { simulated: true }).tier).toBe('free');
    expect(voiceChain({ ...keys, ...named }, { simulated: true }).tier).toBe('free');
    expect(voiceChain(on, { simulated: true }).tier).toBe('free');
    // Env flags alone never spend: a non-paying reader stays on the free chain.
    expect(voiceChain({ ...on, ...named }, { simulated: true }).tier).toBe('free');
    expect(voiceChain({ ...on, ...named }, { simulated: true, paidReader: false }).tier).toBe(
      'free',
    );
    expect(voiceChain({ ...on, ...named }, { simulated: true, paidReader: true }).tier).toBe(
      'strong',
    );
    // Only simulated voices: BiasLens's own neutral rewrite never spends.
    expect(voiceChain({ ...on, ...named }, { simulated: false, paidReader: true }).tier).toBe(
      'free',
    );
    // A named model without its vendor's key on the box cannot be reached.
    expect(
      voiceChain(
        { ...on, ANTHROPIC_API_KEY: undefined, ...named },
        {
          simulated: true,
          paidReader: true,
        },
      ).tier,
    ).toBe('free');
  });

  it('spends within the day’s caps, then steps down to the free chain by itself', async () => {
    const env = {
      ...on,
      ...named,
      BIASLENS_DAILY_PAID_CALLS: '2',
      BIASLENS_DAILY_PAID_INPUT_TOKENS: '40000',
      BIASLENS_DAILY_PAID_OUTPUT_TOKENS: '8000',
    };
    const voice = voiceChain(env, { simulated: true, paidReader: true });
    const served = [await serve(voice), await serve(voice), await serve(voice)];
    expect(served.slice(0, 2)).toEqual(['anthropic/claude-strong', 'anthropic/claude-strong']);
    expect(served[2]).toMatch(/^groq\//);
  });

  it('keeps anonymous and signed-in free readers on the free chain when the raised cap is set', async () => {
    const env = {
      ...on,
      ...named,
      BIASLENS_DAILY_PAID_CALLS: '12',
      BIASLENS_DAILY_PAID_INPUT_TOKENS: '75000',
      BIASLENS_DAILY_PAID_OUTPUT_TOKENS: '12000',
    };
    const anonymous = voiceChain(env, { simulated: true });
    const signedInFree = voiceChain(env, { simulated: true, paidReader: false });
    expect(anonymous.tier).toBe('free');
    expect(signedInFree.tier).toBe('free');
    expect(await serve(anonymous)).toMatch(/^groq\//);
    expect(await serve(signedInFree)).toMatch(/^groq\//);
    expect(anonymous.chain.some((link) => link.provider.paid)).toBe(false);
    expect(signedInFree.chain.some((link) => link.provider.paid)).toBe(false);
  });

  it('lets a paying reader use the paid model within the day’s caps', async () => {
    const env = {
      ...on,
      ...named,
      BIASLENS_DAILY_PAID_CALLS: '12',
      BIASLENS_DAILY_PAID_INPUT_TOKENS: '75000',
      BIASLENS_DAILY_PAID_OUTPUT_TOKENS: '12000',
    };
    const paying = voiceChain(env, { simulated: true, paidReader: true });
    expect(paying.tier).toBe('strong');
    expect(await serve(paying)).toBe('anthropic/claude-strong');
  });

  it('uses a reader’s own key alone, in an env of its own', () => {
    const own = parseOwnModel({ vendor: 'anthropic', apiKey: 'sk-reader-key-1234', model: 'm' });
    expect(own).not.toBeNull();
    const voice = voiceChain(keys, { own, simulated: true });
    expect(voice.tier).toBe('own');
    expect(voice.chain).toHaveLength(1);
    expect(JSON.stringify(voice.env)).not.toContain('"g"');
    expect(parseOwnModel({ vendor: 'http://evil.example', apiKey: 'k', model: 'm' })).toBeNull();
    expect(parseOwnModel(null)).toBeNull();
    // Own key wins even when paid env is on and the reader is not a subscriber.
    const withPaidEnv = voiceChain(
      { ...on, ...named },
      { own, simulated: true, paidReader: false },
    );
    expect(withPaidEnv.tier).toBe('own');
  });

  it('asks the strongest free voices first and the small model last, for voices only', () => {
    const env = { GROQ_API_KEY: 'g', OPENROUTER_API_KEY: 'o' };
    const models = (voice: ReturnType<typeof voiceChain>) => voice.chain.map((link) => link.model);
    const voices = models(voiceChain(env, { simulated: true }));
    expect(voices[0]).toBe('qwen/qwen3.8-27b');
    expect(voices.at(-1)).toBe('openai/gpt-oss-20b');
    expect(voices.indexOf('openai/gpt-oss-120b')).toBeLessThan(
      voices.indexOf('nvidia/nemotron-3.5-lightning:free'),
    );
    // The same models, none lost.
    const plain = models(voiceChain(env, { simulated: false }));
    expect([...voices].sort()).toEqual([...plain].sort());
    // A neutral rewrite keeps ai-kit's own order.
    expect(plain[0]).toBe('openai/gpt-oss-120b');
  });

  it('knows when only the weakest free models are left for a person’s voice', () => {
    const chain = voiceChain(
      { GROQ_API_KEY: 'g', OPENROUTER_API_KEY: 'o' },
      { simulated: true },
    ).chain;
    const only = (...models: string[]) => chain.filter((link) => models.includes(link.model));
    expect(strongVoiceAvailable(chain, 'full')).toBe(true);
    expect(strongVoiceAvailable(only('openai/gpt-oss-20b'), 'full')).toBe(false);
    // qwen on Groq writes short texts, not full ones.
    expect(strongVoiceAvailable(only('qwen/qwen3.8-27b', 'openai/gpt-oss-20b'), 'short')).toBe(
      true,
    );
    expect(strongVoiceAvailable(only('qwen/qwen3.8-27b', 'openai/gpt-oss-20b'), 'full')).toBe(
      false,
    );
    expect(strongVoiceAvailable(only('openai/gpt-oss-120b'), 'full')).toBe(true);
    expect(strongVoiceAvailable([], 'full')).toBe(false);
  });

  it('reads vendor:model and refuses anything else', () => {
    expect(
      strongProvider({ BIASLENS_VOICE_MODEL: 'openrouter:anthropic/claude-x:beta' }),
    ).toMatchObject({ id: 'openrouter', models: ['anthropic/claude-x:beta'], paid: true });
    expect(strongProvider({ BIASLENS_VOICE_MODEL: 'claude-x' })).toBeNull();
    expect(strongProvider({ BIASLENS_VOICE_MODEL: 'nobody:claude-x' })).toBeNull();
    expect(strongProvider({})).toBeNull();
  });
});
