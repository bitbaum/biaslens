import Link from 'next/link';

import { modelProfile } from '@/lib/config/models';

/**
 * Displays the AI model that produced a piece of output, linked to its public
 * specification page when catalogued in `models.ts`.
 */
export function ModelCredit({ modelId }: { modelId: string | null | undefined }) {
  if (!modelId) return null;
  const model = modelProfile(modelId);
  if (model) return <Link href={`/models/${model.slug}`}>{model.name}</Link>;
  return <span>{modelId}</span>;
}

/**
 * Deduplicated model identifiers across a reading's passes, keeping order.
 */
export function distinctModelIds(passes: ReadonlyArray<{ modelId: string | null }>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const pass of passes) {
    if (!pass.modelId) continue;
    const key = modelProfile(pass.modelId)?.slug ?? pass.modelId;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(pass.modelId);
  }
  return out;
}
