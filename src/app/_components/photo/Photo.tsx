import Image from 'next/image';

import { bucketSources, photo, type PhotoId } from '@/lib/content/photos';

/**
 * One photograph from the registry, treated the one way the design contract
 * allows (`.photo-treated`: desaturated, darker at night). From the bucket's
 * variants when the app has one, else from the source bundled with the app.
 * The box it fills is the caller's: `fill` covers a positioned parent; without
 * it the picture keeps its own aspect ratio, so nothing shifts as it loads.
 */
export function Photo({
  id,
  alt,
  sizes,
  priority = false,
  fill = false,
  className,
}: {
  id: PhotoId;
  alt: string;
  sizes: string;
  priority?: boolean;
  fill?: boolean;
  className?: string;
}) {
  const p = photo(id);
  const classes = ['photo-treated', className].filter(Boolean).join(' ');
  const remote = bucketSources(id);
  if (remote) {
    const style = fill
      ? ({
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: p.position,
        } as const)
      : ({
          width: '100%',
          height: 'auto',
          aspectRatio: `${p.image.width} / ${p.image.height}`,
        } as const);
    return (
      <picture>
        <source type="image/avif" srcSet={remote.avif} sizes={sizes} />
        <source type="image/webp" srcSet={remote.webp} sizes={sizes} />
        {/* eslint-disable-next-line @next/next/no-img-element -- the bucket's own variants, already sized */}
        <img
          className={classes}
          src={remote.fallback}
          alt={alt}
          width={p.image.width}
          height={p.image.height}
          sizes={sizes}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          style={style}
        />
      </picture>
    );
  }
  return fill ? (
    <Image
      className={classes}
      src={p.image}
      alt={alt}
      sizes={sizes}
      priority={priority}
      fill
      style={{ objectFit: 'cover', objectPosition: p.position }}
    />
  ) : (
    <Image
      className={classes}
      src={p.image}
      alt={alt}
      sizes={sizes}
      priority={priority}
      style={{ width: '100%', height: 'auto' }}
    />
  );
}
