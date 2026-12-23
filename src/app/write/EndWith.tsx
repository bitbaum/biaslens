'use client';

import { articleEndingCopy } from '@/lib/config/article-ending-copy';
import type { OutputLanguage } from '@/lib/config/languages';
import {
  ACTION_TYPES,
  LINK_ACTIONS,
  MAX_ACTIONS,
  type ActionType,
  type ArticleAction,
} from '@/lib/actions/model';

import styles from './end-with.module.css';

export const needsLink = (type: ActionType) => (LINK_ACTIONS as readonly string[]).includes(type);

/**
 * The author's "End with" step (FEATURE_ARTICLE_ACTIONS): up to four actions,
 * the first being the main button. A plain list, no dialog; nothing is
 * suggested and nothing leaves the browser until the article is saved.
 */
export function EndWith({
  language,
  value,
  onChange,
  disabled,
}: {
  language: OutputLanguage;
  value: ArticleAction[];
  onChange: (next: ArticleAction[]) => void;
  disabled?: boolean;
}) {
  const c = articleEndingCopy(language);
  const set = (index: number, next: Partial<ArticleAction>) =>
    onChange(value.map((a, i) => (i === index ? { ...a, ...next } : a)));
  const setType = (index: number, type: ActionType) =>
    onChange(
      value.map((a, i) =>
        i === index
          ? { type, ...(needsLink(type) ? { url: a.url ?? '' } : {}), title: a.title }
          : a,
      ),
    );
  return (
    <fieldset className={styles.box} disabled={disabled}>
      <legend className={styles.legend}>{c.endWith}</legend>
      <p className={styles.hint}>{c.endWithHint}</p>
      <ol className={styles.list}>
        {value.map((a, i) => (
          <li key={i} className={styles.item}>
            <label className={styles.field}>
              <span>{c.kind}</span>
              <select value={a.type} onChange={(e) => setType(i, e.target.value as ActionType)}>
                {ACTION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {c[t]}
                  </option>
                ))}
              </select>
            </label>
            {needsLink(a.type) && (
              <label className={styles.field}>
                <span>{c.link}</span>
                <input
                  type="url"
                  inputMode="url"
                  value={a.url ?? ''}
                  placeholder="https://"
                  onChange={(e) => set(i, { url: e.target.value })}
                />
              </label>
            )}
            <label className={styles.field}>
              <span>{c.label}</span>
              <input
                type="text"
                maxLength={80}
                value={a.title ?? ''}
                onChange={(e) => set(i, { title: e.target.value })}
              />
            </label>
            {a.type === 'go' && (
              <label className={styles.field}>
                <span>{c.date}</span>
                <input
                  type="date"
                  value={a.date ?? ''}
                  onChange={(e) => set(i, { date: e.target.value })}
                />
              </label>
            )}
            <div className={styles.buttons}>
              {i === 0 ? (
                <span className={styles.main}>{c.main}</span>
              ) : (
                <button
                  type="button"
                  className={styles.quiet}
                  onClick={() => onChange([a, ...value.filter((_, j) => j !== i)])}
                >
                  {c.makeMain}
                </button>
              )}
              <button
                type="button"
                className={styles.quiet}
                onClick={() => onChange(value.filter((_, j) => j !== i))}
              >
                {c.remove}
              </button>
            </div>
          </li>
        ))}
      </ol>
      {value.length < MAX_ACTIONS && (
        <button
          type="button"
          className="bb-button bb-button--secondary"
          onClick={() => onChange([...value, { type: 'read', url: '' }])}
        >
          {c.add}
        </button>
      )}
    </fieldset>
  );
}
