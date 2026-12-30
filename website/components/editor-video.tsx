'use client';

import { useEffect, useRef } from 'react';

/** Plays muted while on screen. Visitors who prefer reduced motion get the poster and the controls. */
export function EditorVideo() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        // The browser may refuse to autoplay; the controls are there for that.
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.3 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      className='editor-video'
      src='/editor.mp4'
      poster='/editor-poster.jpg'
      width={1440}
      height={720}
      muted
      loop
      playsInline
      controls
      preload='none'
      aria-label='Editor recording: field names complete from the schema, a misspelled field is marked as an error, and the result completes only the selected fields.'
    />
  );
}
