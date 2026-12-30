'use client';

import { useEffect, useRef, useState } from 'react';

import { useAnimateInView } from './use-in-view';

const LINES = [
  { command: 'npm install -D @gqlts/cli && npm install @gqlts/runtime graphql' },
  { command: 'npx gqlts --endpoint https://countries.trevorblades.com --output ./generated' },
  { output: "Success! Generated client code inside './generated'" },
  { command: 'ls generated' },
  { output: 'guards.cjs.js  index.d.ts  index.js  schema.graphql  schema.ts  types.cjs.js' },
];

/** Replays a real run of the CLI. All text is in the page from the start, so nothing moves and it stays selectable. */
export function Terminal() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useAnimateInView(ref);
  const [position, setPosition] = useState({ line: 0, char: 0 });

  useEffect(() => {
    if (!isInView || position.line >= LINES.length) return;
    const { command } = LINES[position.line];
    const isTyping = command && position.char < command.length;
    const timer = setTimeout(
      () => setPosition(isTyping ? { ...position, char: position.char + 2 } : { line: position.line + 1, char: 0 }),
      isTyping ? 22 : 350,
    );
    return () => clearTimeout(timer);
  }, [isInView, position]);

  return (
    <div className='term' ref={ref}>
      {LINES.map(({ command, output }, line) => {
        const shown = !isInView || line < position.line ? Infinity : line === position.line ? position.char : -1;
        const text = command ?? output ?? '';
        const visible = command ? Math.max(shown, 0) : shown === Infinity ? Infinity : 0;
        return (
          <div key={text} className={command ? 'term-command' : 'term-output'} data-hidden={shown < 0 || undefined}>
            {text.slice(0, visible)}
            <span className='term-pending'>{text.slice(visible)}</span>
          </div>
        );
      })}
    </div>
  );
}
