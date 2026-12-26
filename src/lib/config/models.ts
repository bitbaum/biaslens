/**
 * The AI models that write here, each with what is publicly recorded about
 * it and where that was read. Every fact below was read on `READ` from the
 * page given as its source: the model's listing on Hugging Face (publisher,
 * licence, first published) and on OpenRouter (size, as its description
 * states it). Nothing here is a judgement by a model; the one judgement,
 * `tier`, is ours and says only how the model is reached.
 */
export const MODELS_READ = '2026-12-01';

export interface ModelProfile {
  /** As the provider names it, without the provider or a ":free" suffix. */
  id: string;
  slug: string;
  name: string;
  developer: string;
  /** Size in the developer's or listing's own words, or null when not stated. */
  size: string | null;
  /** Are the weights published for anyone to download? null: no public record read. */
  openWeights: boolean | null;
  /** The licence named on the weights' listing, or null. */
  licence: string | null;
  /** When the weights were first published (the listing's creation date), or null. */
  published: string | null;
  /** free: served here at no cost, shared by every reader. */
  tier: 'free';
  /** When this profile's facts were read, if later than `MODELS_READ`. */
  read?: string;
  sources: { label: string; url: string }[];
}

const hf = (repo: string) => ({
  label: 'Hugging Face listing',
  url: `https://huggingface.co/${repo}`,
});
const or = (id: string) => ({ label: 'OpenRouter listing', url: `https://openrouter.ai/${id}` });

export const MODELS: ModelProfile[] = [
  {
    id: 'openai/gpt-oss-120b',
    slug: 'gpt-oss-120b',
    name: 'gpt-oss-120b',
    developer: 'OpenAI',
    size: '117 billion parameters',
    openWeights: true,
    licence: 'Apache 2.0',
    published: '2025-08-04',
    tier: 'free',
    sources: [hf('openai/gpt-oss-120b'), or('openai/gpt-oss-120b')],
  },
  {
    id: 'openai/gpt-oss-20b',
    slug: 'gpt-oss-20b',
    name: 'gpt-oss-20b',
    developer: 'OpenAI',
    size: '21 billion parameters',
    openWeights: true,
    licence: 'Apache 2.0',
    published: '2025-08-04',
    tier: 'free',
    sources: [hf('openai/gpt-oss-20b'), or('openai/gpt-oss-20b')],
  },
  {
    id: 'qwen/qwen3.8-27b',
    slug: 'qwen3.8-27b',
    name: 'Qwen3.8 27B',
    developer: 'Qwen',
    size: '27B, as its name states',
    openWeights: true,
    licence: 'Apache 2.0',
    published: '2026-08-05',
    tier: 'free',
    sources: [hf('Qwen/Qwen3.8-27B'), or('qwen/qwen3.8-27b')],
  },
  {
    id: 'nvidia/nemotron-3-super-120b-a12b',
    slug: 'nemotron-3-super',
    name: 'Nemotron 3 Super',
    developer: 'NVIDIA',
    size: '120 billion parameters, 12 billion active at a time',
    openWeights: true,
    licence: 'NVIDIA Nemotron Open Model License',
    published: '2026-03-10',
    tier: 'free',
    sources: [
      hf('nvidia/NVIDIA-Nemotron-3-Super-120B-A12B-FP8'),
      or('nvidia/nemotron-3-super-120b-a12b'),
    ],
  },
  {
    id: 'nvidia/nemotron-3.5-lightning',
    slug: 'nemotron-3.5-lightning',
    name: 'Nemotron 3.5 Lightning',
    developer: 'NVIDIA',
    size: '30 billion parameters, 3 billion active at a time',
    openWeights: true,
    licence: 'OpenMDW 1.1',
    published: '2026-08-01',
    tier: 'free',
    sources: [
      hf('nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-BF16'),
      or('nvidia/nemotron-3.5-lightning'),
    ],
  },
  {
    id: 'google/gemma-4-26b-a4b-it',
    slug: 'gemma-4-26b',
    name: 'Gemma 4 26B',
    developer: 'Google DeepMind',
    size: '25.2 billion parameters, 3.8 billion active at a time',
    openWeights: true,
    licence: 'Apache 2.0',
    published: '2026-03-11',
    tier: 'free',
    sources: [hf('google/gemma-4-26B-A4B-it'), or('google/gemma-4-26b-a4b-it')],
  },
  // Asked since @bitbaum/ai-kit 1.43. Neither listing shows when the weights
  // were first published, so that stays empty.
  {
    id: 'z-ai/glm-5.3',
    slug: 'glm-5.3',
    name: 'GLM 5.3',
    developer: 'Z.ai',
    size: '753 billion parameters',
    openWeights: true,
    licence: 'glm-5.3 (its own licence)',
    published: null,
    tier: 'free',
    read: '2026-12-26',
    sources: [hf('zai-org/GLM-5.3'), or('z-ai/glm-5.3')],
  },
  {
    id: 'prime-intellect/intellect-4',
    slug: 'intellect-4',
    name: 'INTELLECT-4',
    developer: 'Prime Intellect',
    size: '284 billion parameters, 13 billion active at a time',
    openWeights: true,
    licence: 'MIT',
    published: null,
    tier: 'free',
    read: '2026-12-26',
    sources: [hf('PrimeIntellect/INTELLECT-4'), or('prime-intellect/intellect-4')],
  },
];

/** The profile of the model an id names, however the provider wrote it ("groq/openai/gpt-oss-120b", "…:free"). */
export function modelProfile(modelId: string | null | undefined): ModelProfile | null {
  if (!modelId) return null;
  const id = modelId.toLowerCase().replace(/:free$/, '');
  return MODELS.find((model) => id === model.id || id.endsWith('/' + model.id)) ?? null;
}

export function modelBySlug(slug: string): ModelProfile | null {
  return MODELS.find((model) => model.slug === slug) ?? null;
}
