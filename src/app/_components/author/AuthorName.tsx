import Link from 'next/link';

import type { Byline } from '@/lib/authors/load';
import { authorPath } from '@/lib/authors/profile';

import styles from './author-name.module.css';

/**
 * A byline: the writer's profile name, linked to their author page, when
 * they have one; otherwise the name the byline always showed. `bylines` is
 * empty while FEATURE_AUTHOR_PROFILE is off, so nothing changes then.
 */
export function AuthorName({
  authorId,
  name,
  bylines,
}: {
  authorId: string;
  name: string;
  bylines: Map<string, Byline>;
}) {
  const byline = bylines.get(authorId);
  if (!byline) return <>{name}</>;
  return (
    <Link className={styles.link} href={authorPath(byline.handle)} rel="author">
      {byline.displayName}
    </Link>
  );
}
