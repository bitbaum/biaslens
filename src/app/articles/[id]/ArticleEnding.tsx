import Link from 'next/link';

import { resolveActions, type ActionContext, type ArticleAction } from '@/lib/actions/model';
import { articleEndingCopy } from '@/lib/config/article-ending-copy';
import type { OutputLanguage } from '@/lib/config/languages';

import styles from './article.module.css';

/**
 * "What can you do now?": at most four calm, plain actions at the end of a
 * published article (FEATURE_ARTICLE_ACTIONS). One primary button, the rest
 * quiet links. Nothing is sent from here; every action is an ordinary link.
 */
export function ArticleEnding({
  stored,
  context,
  language,
}: {
  stored: ArticleAction[] | null;
  context: ActionContext;
  language: OutputLanguage;
}) {
  const c = articleEndingCopy(language);
  const actions = resolveActions(stored, context);
  if (actions.length === 0) return null;
  const [primary, ...rest] = actions;
  const label = (a: (typeof actions)[number]) => a.title?.trim() || c[a.type];
  const open = (a: (typeof actions)[number]) =>
    a.external ? { target: '_blank', rel: 'noopener noreferrer' } : {};
  return (
    <section className={styles.ending} aria-labelledby="ending-heading">
      <h2 id="ending-heading">{c.title}</h2>
      <div className={styles.endingRow}>
        <Link className="bb-button bb-button--primary" href={primary.href} {...open(primary)}>
          {label(primary)}
        </Link>
        {rest.length > 0 && (
          <ul className={styles.endingLinks}>
            {rest.map((a, i) => (
              <li key={`${a.type}-${i}`}>
                <Link href={a.href} {...open(a)}>
                  {label(a)}
                </Link>
                {a.date ? <span className={styles.meta}> · {a.date}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </div>
      {primary.date ? <p className={styles.meta}>{primary.date}</p> : null}
    </section>
  );
}
