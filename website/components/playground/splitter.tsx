import type { KeyboardEvent, PointerEvent } from 'react';

type Props = {
  label: string;
  /** The width in pixels of the pane next to it. */
  value: number;
  min: number;
  max: number;
  /** Which way the pane grows. */
  direction: 1 | -1;
  onChange: (value: number) => void;
};

/** Drag, or use the arrow keys, to resize a pane. */
export function Splitter({ label, value, min, max, direction, onChange }: Props) {
  const resize = (next: number) => onChange(Math.min(Math.max(next, min), max));

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const { currentTarget, pointerId, clientX } = event;
    currentTarget.setPointerCapture(pointerId);
    currentTarget.onpointermove = (move) => resize(value + (move.clientX - clientX) * direction);
    currentTarget.onlostpointercapture = () => (currentTarget.onpointermove = null);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -24, ArrowRight: 24 }[event.key];
    if (!step) return;
    event.preventDefault();
    resize(value + step * direction);
  };

  return (
    // The ARIA pattern for a window splitter is a focusable separator.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      className='play-splitter'
      role='separator'
      aria-orientation='vertical'
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
    />
  );
}
