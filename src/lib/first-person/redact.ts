/**
 * Burning redaction boxes into a picture, in the browser.
 *
 * The result is a new JPEG drawn from a canvas: the boxes are pixels of the
 * picture, not a layer over it, and a canvas carries no EXIF, so the
 * original's place, time and camera do not come along. The original file is
 * never sent; only what this returns is.
 */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The upload's own limit (`/api/images/upload`). */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
/** Longest side of the uploaded copy: legible for a paper, small enough to send. */
export const MAX_SIDE = 2400;

/** The size a picture is drawn at so its longer side is at most `max`. */
export function fitWithin(width: number, height: number, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale), scale };
}

/**
 * Boxes in the drawn picture's pixels, grown by a pixel on every side and
 * clamped to it, so scaling never leaves a sliver of a name uncovered.
 */
export function scaleBoxes(boxes: Box[], scale: number, width: number, height: number): Box[] {
  return boxes.map((box) => {
    const x = Math.max(0, Math.floor(box.x * scale) - 1);
    const y = Math.max(0, Math.floor(box.y * scale) - 1);
    const right = Math.min(width, Math.ceil((box.x + box.w) * scale) + 1);
    const bottom = Math.min(height, Math.ceil((box.y + box.h) * scale) + 1);
    return { x, y, w: right - x, h: bottom - y };
  });
}

/** The redacted copy as a JPEG, or null when the browser could not encode it. */
export async function burnIn(source: ImageBitmap, boxes: Box[]): Promise<Blob | null> {
  const { width, height, scale } = fitWithin(source.width, source.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.drawImage(source, 0, 0, width, height);
  context.fillStyle = 'black';
  for (const box of scaleBoxes(boxes, scale, width, height))
    context.fillRect(box.x, box.y, box.w, box.h);
  for (const quality of [0.9, 0.8, 0.65]) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    );
    if (!blob || blob.size <= MAX_UPLOAD_BYTES) return blob;
  }
  return null;
}
