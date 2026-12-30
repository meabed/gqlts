import { parse, print } from 'graphql';
import type * as Monaco from 'monaco-editor';
import { useEffect, useState } from 'react';

import { RESPONSE_LANGUAGE } from './editor';
import type { RunEvent } from './engine';

type Request = Extract<RunEvent, { type: 'request' }>;

// Coloring a very large response would block the page.
const COLOR_LIMIT = 100_000;

/** Text in the colors of the editor. */
export function Code({ monaco, text, language }: { monaco?: typeof Monaco; text: string; language: string }) {
  const [colored, setColored] = useState({ text: '', html: '' });
  useEffect(() => {
    if (!monaco || text.length > COLOR_LIMIT) return;
    let isCurrent = true;
    void monaco.editor.colorize(text, language, { tabSize: 2 }).then((html) => isCurrent && setColored({ text, html }));
    return () => {
      isCurrent = false;
    };
  }, [monaco, text, language]);

  // Monaco escapes the text that it colors.
  if (colored.text === text && colored.html) return <pre dangerouslySetInnerHTML={{ __html: colored.html }} />;
  return <pre>{text}</pre>;
}

const REQUEST_TITLES: Record<Request['kind'], (count: number) => string> = {
  sent: (count) => (count > 1 ? `One HTTP request with ${count} operations` : 'HTTP request'),
  subscribed: () => 'Subscription',
  generated: () => 'Generated, not sent',
};

export function Requests({ monaco, requests }: { monaco?: typeof Monaco; requests: Request[] }) {
  return requests.map(({ kind, operations }, index) => (
    <section key={index}>
      <h2>{REQUEST_TITLES[kind](operations.length)}</h2>
      {operations.map(({ query, variables }, position) => (
        <div key={position} className='play-operation'>
          <Code monaco={monaco} language='graphql' text={print(parse(query))} />
          {variables && Object.keys(variables).length > 0 && (
            <>
              <h3>Variables</h3>
              <Code monaco={monaco} language={RESPONSE_LANGUAGE} text={JSON.stringify(variables, null, 2)} />
            </>
          )}
        </div>
      ))}
    </section>
  ));
}

export function Results({ monaco, events }: { monaco?: typeof Monaco; events: RunEvent[] }) {
  return events.map((event, index) => {
    if (event.type === 'request') return null;
    if (event.type === 'log') {
      return (
        <div key={index} className='play-log' data-level={event.level}>
          <span>{event.level}</span>
          <Code
            monaco={monaco}
            language={/^[[{]/.test(event.text) ? RESPONSE_LANGUAGE : 'plaintext'}
            text={event.text}
          />
        </div>
      );
    }
    const size = new Blob([event.text]).size;
    return (
      <details key={index} open className='play-response'>
        <summary>
          Response
          <small>
            {event.ms !== undefined && `${event.ms} ms, `}
            {size < 1024 ? `${size} B` : `${(size / 1024).toFixed(1)} kB`}
          </small>
        </summary>
        <Code monaco={monaco} language={RESPONSE_LANGUAGE} text={event.text} />
      </details>
    );
  });
}
