/**
 * The product's public identity, in one place.
 *
 * Renaming the product is an edit to `DEFAULTS` below, or setting the
 * `NEXT_PUBLIC_PRODUCT_*` variables on the box: every page, title, social
 * image, the install manifest, the AI prompts and the identity BiasLens gives
 * when it fetches a page read from here. `brand.test.ts` fails if the name is
 * written out anywhere else in `src`.
 *
 * Repository paths, hostnames in infrastructure, database names, cookie and
 * package names are technical identifiers, NOT public product identity, and
 * stay as they are. The canonical venture profile/roadmap remains in Loki/Fleet.
 */
export interface ProductBrand {
  name: string;
  mark: string;
  /** Optional root-relative logo; omission renders a typographic fallback. */
  logoPath: string | null;
  /** Optional canonical hosting origin; do not invent a production URL. */
  siteOrigin: string | null;
  /** The public address in text: an example link, the identity sent with a fetch. */
  domain: string;
  /** One line: what the product does for a reader. */
  tagline: string;
  /** A longer sentence for search results and link previews. */
  description: string;
  /** Where a person writes to. */
  contact: string;
}

/** The only place the product's name and public details are written out. */
export const DEFAULTS = {
  name: 'BiasLens',
  mark: 'B/L',
  domain: 'biaslens.orangecat.ch',
  tagline: 'See who speaks and which passages carry the argument in any article.',
  description:
    'Explore the world through questions, source evidence, competing explanations and an open, challengeable method.',
  contact: 'cato@orangecat.ch',
} as const;

type PublicEnv = Record<string, string | undefined>;

function validOrigin(raw?: string): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost')) ||
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash
    ) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

function validLogoPath(path?: string): string | null {
  if (!path) return null;
  // Only first-party static assets; reject protocol-relative URLs, dot segments
  // and query strings so this cannot unexpectedly leak visits to another host.
  if (!/^\/(?!\/)[a-zA-Z0-9/_-]+\.(?:svg|png|webp)$/.test(path)) return null;
  if (path.split('/').includes('..')) return null;
  return path;
}

export function buildBrand(env: PublicEnv): ProductBrand {
  const siteOrigin = validOrigin(env.NEXT_PUBLIC_SITE_URL);
  const host = siteOrigin ? new URL(siteOrigin).host : null;
  return {
    name: env.NEXT_PUBLIC_PRODUCT_NAME?.trim().slice(0, 60) || DEFAULTS.name,
    mark: env.NEXT_PUBLIC_PRODUCT_MARK?.trim().slice(0, 9) || DEFAULTS.mark,
    logoPath: validLogoPath(env.NEXT_PUBLIC_PRODUCT_LOGO),
    siteOrigin,
    domain: host && !host.startsWith('localhost') ? host : DEFAULTS.domain,
    tagline: DEFAULTS.tagline,
    description: DEFAULTS.description,
    contact: DEFAULTS.contact,
  };
}

/**
 * Each variable is named on its own line on purpose. Next.js writes a
 * `NEXT_PUBLIC_*` value into the browser's code only where it is spelt out
 * like this; passing `process.env` whole gave client components an empty
 * object, so a renamed product still said "BiasLens" in the header.
 */
export const BRAND: Readonly<ProductBrand> = Object.freeze(
  buildBrand({
    NEXT_PUBLIC_PRODUCT_NAME: process.env.NEXT_PUBLIC_PRODUCT_NAME,
    NEXT_PUBLIC_PRODUCT_MARK: process.env.NEXT_PUBLIC_PRODUCT_MARK,
    NEXT_PUBLIC_PRODUCT_LOGO: process.env.NEXT_PUBLIC_PRODUCT_LOGO,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  }),
);

/** How BiasLens names itself to a site it fetches from: `Name/1.0 (+https://domain; why)`. */
export function userAgent(purpose?: string, brand: ProductBrand = BRAND): string {
  return `${brand.name}/1.0 (+https://${brand.domain}${purpose ? `; ${purpose}` : ''})`;
}
