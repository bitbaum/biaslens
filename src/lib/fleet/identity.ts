/**
 * Problem, solution, mission and vision live in the Loki project profile and
 * are published on the fleet map. This site renders them; it does not keep a
 * second copy. Roadmap and changelog stay on bip-kit's DevelopmentPage.
 */

export const FLEET_MAP_URL = 'https://loki.orangecat.ch/api/fleet/map';
export const FLEET_SLUG = 'biaslens';

export interface FleetIdentity {
  problem: string | null;
  solution: string | null;
  mission: string | null;
  vision: string | null;
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** Read BiasLens identity from a fleet-map payload. Null when the map has none. */
export function identityFromMap(value: unknown, slug = FLEET_SLUG): FleetIdentity | null {
  if (!value || typeof value !== 'object' || !('projects' in value)) return null;
  const projects = (value as { projects: unknown }).projects;
  if (!Array.isArray(projects)) return null;
  const project = projects.find(
    (entry) => entry && typeof entry === 'object' && (entry as { slug?: unknown }).slug === slug,
  ) as { identity?: unknown } | undefined;
  if (!project || !project.identity || typeof project.identity !== 'object') return null;
  const identity = project.identity as Record<string, unknown>;
  const parsed: FleetIdentity = {
    problem: text(identity.problem),
    solution: text(identity.solution),
    mission: text(identity.mission),
    vision: text(identity.vision),
  };
  if (!parsed.problem && !parsed.solution && !parsed.mission && !parsed.vision) return null;
  return parsed;
}

export async function loadFleetIdentity(
  mapUrl = FLEET_MAP_URL,
  slug = FLEET_SLUG,
  fetcher: typeof fetch = fetch,
): Promise<FleetIdentity | null> {
  try {
    const response = await fetcher(mapUrl, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    return response.ok ? identityFromMap(await response.json(), slug) : null;
  } catch {
    return null;
  }
}
