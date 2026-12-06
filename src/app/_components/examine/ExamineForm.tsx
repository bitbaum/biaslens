'use client';

import Form from 'next/form';
import { useEffect, useState, type ReactNode } from 'react';

import { ExamineButton, shouldSubmit } from './ExamineButton';

/**
 * The home page's link box. Without scripts it is a plain GET form to
 * /analyze, so it works before the page hydrates and from any share sheet;
 * with them, next/form opens the examination page at once (its loading state
 * is prefetched) and the button shows that it is on its way.
 */
export function ExamineForm({
  action,
  className,
  rowClassName,
  label = 'Link to an article',
  placeholder = 'https://…',
  button = 'Examine',
  children,
}: {
  /** Where the link goes: the examination page, as a plain GET. */
  action: string;
  className?: string;
  rowClassName?: string;
  /** The field's label, its placeholder and the button, in the reader's language. */
  label?: string;
  placeholder?: string;
  button?: string;
  children?: ReactNode;
}) {
  const [pending, setPending] = useState(false);
  // Back from the examination (bfcache): the button is ready again.
  useEffect(() => {
    const reset = () => setPending(false);
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  return (
    <Form
      className={className}
      action={action}
      role="search"
      aria-busy={pending || undefined}
      onSubmit={(event) => {
        const value = new FormData(event.currentTarget).get('u');
        if (!shouldSubmit(pending, typeof value === 'string' ? value : '')) {
          event.preventDefault();
          return;
        }
        setPending(true);
      }}
    >
      <label htmlFor="home-link">{label}</label>
      <div className={rowClassName}>
        <input
          id="home-link"
          className="bb-control"
          type="url"
          name="u"
          required
          readOnly={pending}
          inputMode="url"
          autoComplete="off"
          placeholder={placeholder}
        />
        <ExamineButton pending={pending} label={button} />
      </div>
      {children}
    </Form>
  );
}
