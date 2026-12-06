'use client';

import { useEffect, useRef, useState } from 'react';

import type { WriteCopy } from '@/lib/config/write-copy';

import styles from './write.module.css';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';
const MAX_BYTES = 5 * 1024 * 1024;

/** Markdown for a picture; brackets in the alt text would end it early. */
export function imageMarkdown(alt: string, url: string): string {
  return `![${alt.replace(/[[\]\n]/g, ' ').trim()}](${url})`;
}

/**
 * Send one picture to `/api/images/upload` with its alt text, reporting
 * progress, and answer the Markdown to insert. XHR, because fetch cannot
 * report upload progress.
 */
function upload(
  file: File,
  alt: string,
  onProgress: (share: number) => void,
): Promise<{ ok: true; markdown: string } | { ok: false; code: string | null }> {
  return new Promise((resolve) => {
    const form = new FormData();
    form.set('file', file);
    form.set('alt', alt);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/images/upload');
    xhr.responseType = 'json';
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      const body = xhr.response as {
        ok?: boolean;
        url?: string;
        error?: { code?: string };
      } | null;
      resolve(
        body?.ok && body.url
          ? { ok: true, markdown: imageMarkdown(alt, body.url) }
          : { ok: false, code: body?.error?.code ?? null },
      );
    };
    xhr.onerror = () => resolve({ ok: false, code: null });
    xhr.send(form);
  });
}

/** The server says why in a code; the words are the writer's language, never the server's English. */
function refusal(copy: WriteCopy, code: string | null): string {
  switch (code) {
    case 'sign_in':
      return copy.imageSignIn;
    case 'not_configured':
      return copy.imageOff;
    case 'rate_limited':
      return copy.imageTooMany;
    case 'alt':
      return copy.imageNeedsAlt;
    case 'too_large':
    case 'size':
    case 'type':
    case 'dimensions':
    case 'unreadable':
      return copy.imageRefused;
    default:
      return copy.imageFailed;
  }
}

/**
 * The writer's own picture: choose one (or drop or paste it on the text),
 * describe it, add it. The server removes its hidden details; the Markdown
 * lands where the cursor was.
 */
export function ImagePanel({
  copy,
  initialFile,
  onInsert,
}: {
  copy: WriteCopy;
  initialFile: File | null;
  onInsert: (markdown: string) => void;
}) {
  const [file, setFile] = useState<File | null>(initialFile);
  const [alt, setAlt] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [problem, setProblem] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const altRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    queueMicrotask(() => setPreview(url));
    altRef.current?.focus();
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const choose = (next: File | null | undefined) => {
    setProblem('');
    if (!next) return;
    if (!ACCEPT.split(',').includes(next.type)) return setProblem(copy.imageTitle);
    if (next.size > MAX_BYTES) return setProblem(copy.imageTitle);
    setFile(next);
  };

  const add = async () => {
    if (!file) return;
    if (!alt.trim()) {
      setProblem(copy.imageNeedsAlt);
      altRef.current?.focus();
      return;
    }
    setProblem('');
    setProgress(0);
    const result = await upload(file, alt.trim(), setProgress);
    setProgress(null);
    if (result.ok) onInsert(result.markdown);
    else setProblem(refusal(copy, result.code));
  };

  return (
    <section
      className={styles.panel}
      aria-labelledby="image-heading"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        choose(event.dataTransfer.files[0]);
      }}
    >
      <div className={styles.panelHead}>
        <h2 id="image-heading">{copy.imageHeading}</h2>
      </div>
      <label className={styles.imagePick}>
        <input
          type="file"
          accept={ACCEPT}
          onChange={(event) => choose(event.target.files?.[0])}
          disabled={progress !== null}
        />
        <span className="bb-button bb-button--secondary">{copy.imageChoose}</span>
        <span className={styles.meta}>{file ? file.name : copy.imageDrop}</span>
      </label>
      {preview && (
        // A local preview of the chosen file (a blob: address); never sent anywhere as is.
        // eslint-disable-next-line @next/next/no-img-element
        <img className={styles.imagePreview} src={preview} alt="" />
      )}
      <label className={styles.label} htmlFor="image-alt">
        {copy.imageAlt}
      </label>
      <input
        id="image-alt"
        ref={altRef}
        className="bb-control"
        value={alt}
        maxLength={200}
        onChange={(event) => setAlt(event.target.value)}
        aria-describedby="image-alt-hint"
        disabled={progress !== null}
      />
      <p id="image-alt-hint" className={styles.meta}>
        {copy.imageAltHint} {copy.imageRemoved}
      </p>
      {progress !== null && (
        <p className={styles.meta} role="status">
          <progress value={progress} max={1} /> {copy.imageUploading}
        </p>
      )}
      {problem && <p role="alert">{problem}</p>}
      <div className={styles.panelActions}>
        <button
          type="button"
          className="bb-button bb-button--primary"
          disabled={!file || progress !== null}
          onClick={() => void add()}
        >
          {copy.imageAdd}
        </button>
      </div>
    </section>
  );
}
