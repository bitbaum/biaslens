import { NextResponse, type NextRequest } from 'next/server';

/**
 * Put the site's address in front of any article link:
 *   biaslens.orangecat.ch/https://www.example.ch/article
 * opens /analyze with that link. Reads the raw request URL because a path that
 * contains "https://" has its double slash collapsed by the time it reaches a
 * page's params.
 */
export function proxy(request: NextRequest) {
  const raw = request.nextUrl.href.slice(request.nextUrl.origin.length);
  // /de, /fr, /en (and /de/about …): the same page in that language. The site
  // keeps the language in a cookie, not the path, so the prefix goes through
  // the switch's route, which remembers it and sends the reader to the page.
  const prefixed = raw.match(/^\/(en|de|fr|ru)(\/[^?#]*)?(?:[?#]|$)/i);
  if (prefixed) {
    const next = prefixed[2] && prefixed[2] !== '/' ? prefixed[2] : '/';
    const params = new URLSearchParams({ to: prefixed[1]!.toLowerCase(), next });
    // An absolute address: the proxy refuses a relative Location.
    return NextResponse.redirect(new URL(`/api/locale?${params}`, request.url), 307);
  }
  const match = raw.match(/^\/(https?):\/+(.+)$/i);
  if (!match) return NextResponse.next();
  let target: URL;
  try {
    target = new URL(`${match[1]!.toLowerCase()}://${match[2]}`);
  } catch {
    return NextResponse.next();
  }
  const destination = new URL('/analyze', request.url);
  destination.searchParams.set('u', target.toString());
  return NextResponse.redirect(destination, 307);
}

// A matcher cannot contain "https:" (the colon starts a parameter), so match
// every page path and decide in the function, which costs one regex test.
export const config = {
  matcher: ['/((?!_next/|api/|favicon|icon|manifest).*)'],
};
