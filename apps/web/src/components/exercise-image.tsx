'use client';

import Image from 'next/image';
import { useState } from 'react';

/**
 * Exercise picture from /public/exercises (already optimized WebP). `unoptimized` keeps the URL
 * as /exercises/<slug>.webp so the service worker can cache it for offline use.
 */
export function ExerciseImage({
  src,
  alt,
  className = '',
  sizes = '100vw',
  priority,
}: {
  src: string;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className={`relative overflow-hidden ${failed ? 'bg-surface-2' : 'bg-white'} ${className}`}
    >
      {failed ? (
        <div
          className="flex h-full w-full items-center justify-center text-4xl text-muted"
          aria-label={alt}
        >
          🏋️
        </div>
      ) : (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          unoptimized
          priority={priority}
          className="object-contain"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
