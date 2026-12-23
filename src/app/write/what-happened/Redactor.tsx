'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';

import type { FirstPersonCopy } from '@/lib/config/first-person-copy';
import { burnIn, MAX_UPLOAD_BYTES, type Box } from '@/lib/first-person/redact';

import styles from './first-person.module.css';

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];
/** The original may be larger than an upload: only the redacted copy is sent. */
const MAX_ORIGINAL_BYTES = 25 * 1024 * 1024;

/** Send the redacted copy (never the original) to the image upload; answer its address. */
export async function uploadRedacted(
  file: File,
  alt: string,
): Promise<{ url: string } | { code: string | null }> {
  const form = new FormData();
  form.set('file', file);
  form.set('alt', alt);
  try {
    const response = await fetch('/api/images/upload', { method: 'POST', body: form });
    const body = (await response.json()) as {
      ok?: boolean;
      url?: string;
      error?: { code?: string };
    } | null;
    return body?.ok && body.url ? { url: body.url } : { code: body?.error?.code ?? null };
  } catch {
    return { code: null };
  }
}

/**
 * A photograph of a paper, redacted in the browser: drag black boxes over
 * names, number plates and faces, then "Black out and add" draws a new
 * picture with the boxes burned in. The new picture is encoded from the
 * canvas, so none of the original's hidden data (place, time, camera) comes
 * with it; the original file is read here and never sent anywhere.
 */
export function Redactor({
  copy,
  onAdd,
  onCancel,
}: {
  copy: FirstPersonCopy;
  onAdd: (doc: { caption: string; image: string }) => void;
  onCancel: () => void;
}) {
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [drawing, setDrawing] = useState<{ x: number; y: number; box: Box } | null>(null);
  const [caption, setCaption] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const captionRef = useRef<HTMLInputElement>(null);

  // Release the decoded original when the panel closes.
  useEffect(() => () => bitmap?.close(), [bitmap]);

  // Draw the picture and every box (the one being dragged included).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !bitmap) return;
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(bitmap, 0, 0);
    context.fillStyle = 'black';
    for (const box of drawing ? [...boxes, drawing.box] : boxes)
      context.fillRect(box.x, box.y, box.w, box.h);
  }, [bitmap, boxes, drawing]);

  const choose = async (file: File | undefined) => {
    setProblem('');
    if (!file) return;
    if (!ACCEPT.includes(file.type) || file.size > MAX_ORIGINAL_BYTES) {
      setProblem(copy.imageType);
      return;
    }
    try {
      // The picture as the camera meant it to stand; the file itself stays here.
      const decoded = await createImageBitmap(file, { imageOrientation: 'from-image' });
      setBoxes([]);
      setBitmap(decoded);
      captionRef.current?.focus();
    } catch {
      setProblem(copy.imageType);
    }
  };

  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  const start = (event: PointerEvent<HTMLCanvasElement>) => {
    if (busy) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const { x, y } = point(event);
    setDrawing({ x, y, box: { x, y, w: 0, h: 0 } });
  };
  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const { x, y } = point(event);
    setDrawing({
      ...drawing,
      box: {
        x: Math.min(x, drawing.x),
        y: Math.min(y, drawing.y),
        w: Math.abs(x - drawing.x),
        h: Math.abs(y - drawing.y),
      },
    });
  };
  const end = () => {
    if (!drawing) return;
    const { box } = drawing;
    setDrawing(null);
    if (box.w >= 4 && box.h >= 4) setBoxes((current) => [...current, box]);
  };

  const add = async () => {
    if (!bitmap) return;
    if (!caption.trim()) {
      setProblem(copy.needsCaption);
      captionRef.current?.focus();
      return;
    }
    setProblem('');
    setBusy(true);
    try {
      const blob = await burnIn(bitmap, boxes);
      if (!blob || blob.size > MAX_UPLOAD_BYTES) {
        setProblem(copy.imageType);
        return;
      }
      // A neutral file name: the original's name could itself say too much.
      const file = new File([blob], 'document.jpg', { type: 'image/jpeg' });
      const sent = await uploadRedacted(file, caption.trim());
      if ('url' in sent) onAdd({ caption: caption.trim(), image: sent.url });
      else setProblem(sent.code === 'sign_in' ? copy.imageSignIn : copy.imageFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.redactor} aria-labelledby="redact-heading">
      <h3 id="redact-heading">{copy.redactTitle}</h3>
      <p className={styles.hint}>{copy.redactHint}</p>
      {!bitmap ? (
        <label className={styles.pick}>
          <input
            type="file"
            accept={ACCEPT.join(',')}
            onChange={(event) => void choose(event.target.files?.[0])}
          />
          <span className="bb-button bb-button--secondary">{copy.addPhoto}</span>
        </label>
      ) : (
        <>
          <canvas
            ref={canvasRef}
            className={styles.canvas}
            aria-label={copy.redactTitle}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
          />
          <p className={styles.hint} aria-live="polite">
            {boxes.length ? copy.boxes(boxes.length) : copy.noBoxes}
          </p>
          <div className={styles.row}>
            <button
              type="button"
              className="bb-button bb-button--secondary"
              disabled={!boxes.length || busy}
              onClick={() => setBoxes((current) => current.slice(0, -1))}
            >
              {copy.undoBox}
            </button>
          </div>
        </>
      )}
      <label className={styles.label} htmlFor="redact-caption">
        {copy.captionLabel}
      </label>
      <input
        id="redact-caption"
        ref={captionRef}
        className="bb-control"
        value={caption}
        onChange={(event) => setCaption(event.target.value)}
        maxLength={200}
        placeholder={copy.captionPlaceholder}
        disabled={busy}
      />
      {problem && (
        <p role="alert" className={styles.problem}>
          {problem}
        </p>
      )}
      <div className={styles.row}>
        <button
          type="button"
          className="bb-button bb-button--primary"
          disabled={!bitmap || busy}
          onClick={() => void add()}
        >
          {busy ? copy.uploading : copy.burnAndAdd}
        </button>
        <button
          type="button"
          className="bb-button bb-button--secondary"
          onClick={onCancel}
          disabled={busy}
        >
          {copy.cancel}
        </button>
      </div>
    </section>
  );
}
