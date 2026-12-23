import { authStatus } from '@/lib/auth';
import { freeCapacity } from '@/lib/ai/capacity';
import { features, FEATURE_FLAGS, type Feature } from '@/lib/config/features';

import { assessBetaReadiness } from './readiness';

type RuntimeEnv = Record<string, string | undefined>;

/** The same facts `/api/health` publishes, plus which flags this process has on. */
export function liveHealth(env: RuntimeEnv = process.env) {
  return {
    ...assessBetaReadiness(env),
    // Next inlines process.env.BUILD_COMMIT from next.config; a passed env bag
    // is for tests. Dynamic env.BUILD_COMMIT alone is empty after `next start`.
    commit: env.BUILD_COMMIT || process.env.BUILD_COMMIT || null,
    accounts: authStatus(),
    freeAi: freeCapacity(env),
    flags: features(env),
  };
}

/** Flags that are built and currently off, in the order they were added. */
export function flagsOff(env: RuntimeEnv = process.env): { feature: Feature; name: string }[] {
  const on = features(env);
  return (Object.keys(FEATURE_FLAGS) as Feature[])
    .filter((feature) => !on[feature])
    .map((feature) => ({ feature, name: FEATURE_FLAGS[feature] }));
}
