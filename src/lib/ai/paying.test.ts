import { describe, expect, it } from 'vitest';

import { isPayingSubscriber } from './paying';
import { voiceChain } from './voice-chain';

const paidOn = {
  GROQ_API_KEY: 'g',
  ANTHROPIC_API_KEY: 'a',
  AI_PAID_DISABLED: '0',
  BIASLENS_AI_PAID_OK: '1',
  BIASLENS_VOICE_MODEL: 'anthropic:claude-strong',
  BIASLENS_DAILY_PAID_CALLS: '12',
};

describe('isPayingSubscriber', () => {
  it('treats anonymous and every signed-in account as non-paying until a pass is sold', async () => {
    expect(await isPayingSubscriber(null)).toBe(false);
    expect(await isPayingSubscriber(undefined)).toBe(false);
    expect(await isPayingSubscriber('account-free')).toBe(false);
  });

  it('keeps a simulated voice on the free chain for anonymous and signed-in free readers', async () => {
    const anonymous = voiceChain(paidOn, {
      simulated: true,
      paidReader: await isPayingSubscriber(null),
    });
    const signedInFree = voiceChain(paidOn, {
      simulated: true,
      paidReader: await isPayingSubscriber('account-free'),
    });
    expect(anonymous.tier).toBe('free');
    expect(signedInFree.tier).toBe('free');
  });
});
