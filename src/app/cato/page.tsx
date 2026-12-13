import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { authorPath, OWNER_HANDLE } from '@/lib/authors/profile';
import { featureEnabled } from '@/lib/config/features';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false } };

/** `/cato`: a short address for the owner's author page. 404 while FEATURE_AUTHOR_PROFILE is off. */
export default function OwnerAlias() {
  if (!featureEnabled('authorProfile')) notFound();
  redirect(authorPath(OWNER_HANDLE));
}
