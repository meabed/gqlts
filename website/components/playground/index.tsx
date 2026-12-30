'use client';

import dynamic from 'next/dynamic';

/** The generator and the editor load only on this page, and only in the browser. */
export const Playground = dynamic(() => import('./playground').then((module) => module.Playground), {
  ssr: false,
  loading: () => <p className='play-status'>Loading the generator and editor</p>,
});
