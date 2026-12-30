'use client';

import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import { type CountryRequest, createClient, generateQueryOp } from '../generated';
import { useAnimateInView } from './use-in-view';

const client = createClient({ url: 'https://countries.trevorblades.com' });

const FIELDS = [
  { path: 'name', type: 'string' },
  { path: 'capital', type: 'string', optional: true },
  { path: 'emoji', type: 'string' },
  { path: 'currency', type: 'string', optional: true },
  { path: 'continent.name', type: 'string' },
  { path: 'languages.name', type: 'string', list: true },
  { path: 'languages.rtl', type: 'boolean', list: true },
];
const COUNTRIES = { JP: 'Japan', BR: 'Brazil', CA: 'Canada', EG: 'Egypt', IN: 'India' };
const DEMO_STEPS = ['capital', 'languages.name', 'languages.rtl'];

type Result = Record<string, unknown>;

function toRequest(selected: string[]) {
  const request: Record<string, true | Record<string, true>> = {};
  for (const { path } of FIELDS) {
    if (!selected.includes(path)) continue;
    const [parent, child] = path.split('.');
    request[parent] = child ? { ...(request[parent] as object), [child]: true } : true;
  }
  return request as CountryRequest;
}

/** Breaks the compact operation the runtime prints into indented lines, each with the field path it belongs to. */
function toLines(query: string) {
  const lines: { text: string; path: string }[] = [];
  const stack: string[] = [];
  for (const [token] of query.matchAll(/[^{},]+(?:\([^)]*\))?\s*\{|[^{},]+|\}/g)) {
    if (token === '}') {
      const path = stack.pop() ?? '';
      lines.push({ text: `${'  '.repeat(stack.length)}}`, path });
      continue;
    }
    const isOpen = token.endsWith('{');
    const text = token.replace('{', '').trim();
    const path = [...stack.slice(2), stack.length > 1 ? text : ''].filter(Boolean).join('.');
    lines.push({ text: `${'  '.repeat(stack.length)}${text}${isOpen ? ' {' : ''}`, path });
    if (isOpen) stack.push(text);
  }
  return lines;
}

function Line({ path, active, children }: { path: string; active: string; children: ReactNode }) {
  const isActive = active !== '' && (path === active || path === active.split('.')[0]);
  return <span className={isActive ? 'pg-line pg-line--active' : 'pg-line'}>{children}</span>;
}

export function FieldDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useAnimateInView(ref);
  const [selected, setSelected] = useState(['name', 'emoji']);
  const [active, setActive] = useState('');
  const [code, setCode] = useState('JP');
  const [hasTakenOver, setHasTakenOver] = useState(false);
  const [result, setResult] = useState<Result>();
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');

  const toggle = (path: string) => {
    setActive(path);
    setResult(undefined);
    setStatus('idle');
    setSelected((paths) => (paths.includes(path) ? paths.filter((item) => item !== path) : [...paths, path]));
  };

  // Selects a few fields once to show how the panels follow, until the visitor takes over.
  useEffect(() => {
    if (!isInView || hasTakenOver) return;
    const timers = DEMO_STEPS.map((path, index) =>
      setTimeout(
        () => {
          setActive(path);
          setSelected((paths) => (paths.includes(path) ? paths : [...paths, path]));
        },
        900 + index * 1300,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [isInView, hasTakenOver]);

  const request = useMemo(() => toRequest(selected), [selected]);
  const operation = useMemo(
    () => (selected.length ? generateQueryOp({ country: [{ code }, request] }) : undefined),
    [selected, code, request],
  );

  const run = async () => {
    setStatus('loading');
    const { data, errors } = await client.query({ country: [{ code }, request] });
    setStatus(errors ? 'error' : 'idle');
    setResult(errors ? undefined : (data?.country as Result));
  };

  const valueOf = (path: string) => {
    if (!result) return '';
    const [parent, child] = path.split('.');
    const value = result[parent];
    const picked = Array.isArray(value)
      ? value.map((item) => item[child])
      : child
        ? (value as Result | undefined)?.[child]
        : value;
    return ` // ${Array.isArray(picked) ? picked.map((item) => JSON.stringify(item)).join(', ') : JSON.stringify(picked)}`;
  };

  const renderType = ({ path, type, optional }: (typeof FIELDS)[number], indent: string) => (
    <Line key={path} path={path} active={active}>
      {indent}
      {path.split('.').at(-1)}
      {optional && '?'}: <i className='tok-type'>{type}</i>
      <i className='tok-value'>{valueOf(path)}</i>
    </Line>
  );

  const groups = [
    ...new Set(FIELDS.filter(({ path }) => selected.includes(path)).map(({ path }) => path.split('.')[0])),
  ];

  return (
    <div className='pg' ref={ref} onPointerDown={() => setHasTakenOver(true)} onKeyDown={() => setHasTakenOver(true)}>
      <section className='pg-pane pg-pane--request' aria-label='Request object'>
        <header>
          <h3>You write</h3>
          <span>click a field</span>
        </header>
        <pre>
          <span className='pg-line'>
            <i className='tok-key'>await</i> client.query({'{'}
          </span>
          <span className='pg-line'>
            {'  country: [{ code: '}
            <select
              aria-label='Country'
              value={code}
              onChange={(event) => (setCode(event.target.value), setResult(undefined))}
            >
              {Object.entries(COUNTRIES).map(([value, label]) => (
                <option key={value} value={value} aria-label={label}>
                  &#39;{value}&#39;
                </option>
              ))}
            </select>
            {' }, {'}
          </span>
          {FIELDS.map(({ path }, index) => {
            const [parent, child] = path.split('.');
            const isFirst = child && FIELDS[index - 1]?.path.split('.')[0] !== parent;
            const isLast = child && FIELDS[index + 1]?.path.split('.')[0] !== parent;
            const hasChild = selected.some((item) => item.startsWith(`${parent}.`));
            return (
              <span key={path} className='pg-group'>
                {isFirst && <span className={hasChild ? 'pg-line' : 'pg-line pg-line--off'}>{`    ${parent}: {`}</span>}
                <button
                  type='button'
                  aria-pressed={selected.includes(path)}
                  aria-label={path}
                  className={path === active ? 'pg-line pg-line--active' : 'pg-line'}
                  onClick={() => toggle(path)}
                  onPointerEnter={() => setActive(path)}
                  onPointerLeave={() => setActive('')}
                  onFocus={() => setActive(path)}
                  onBlur={() => setActive('')}
                >
                  {child ? '      ' : '    '}
                  {child ?? parent}: <i className='tok-key'>true</i>,
                </button>
                {isLast && <span className={hasChild ? 'pg-line' : 'pg-line pg-line--off'}>{'    },'}</span>}
              </span>
            );
          })}
          <span className='pg-line'>{'  }],'}</span>
          <span className='pg-line'>{'});'}</span>
        </pre>
      </section>

      <section className='pg-pane' aria-label='Generated GraphQL'>
        <header>
          <h3>Gqlts sends</h3>
          <span>GraphQL</span>
        </header>
        <pre>
          {operation ? (
            toLines(operation.query).map(({ text, path }, index) => (
              <Line key={`${index}-${text}`} path={path} active={active}>
                {text}
              </Line>
            ))
          ) : (
            <span className='pg-line pg-line--off'>Select a field to build a query</span>
          )}
        </pre>
      </section>

      <section className='pg-pane' aria-label='Response type'>
        <header>
          <h3>You get</h3>
          <button type='button' className='pg-run' disabled={!operation || status === 'loading'} onClick={run}>
            {status === 'loading' ? 'Running' : 'Run query'}
          </button>
        </header>
        <pre aria-live='polite'>
          <span className='pg-line'>{'data?.country: {'}</span>
          {groups.map((group) => {
            const fields = FIELDS.filter(({ path }) => selected.includes(path) && path.split('.')[0] === group);
            if (!fields[0].path.includes('.')) return renderType(fields[0], '  ');
            return (
              <span key={group} className='pg-group'>
                <Line path={group} active={active}>{`  ${group}: {`}</Line>
                {fields.map((field) => renderType(field, '    '))}
                <Line path={group} active={active}>
                  {fields[0].list ? '  }[]' : '  }'}
                </Line>
              </span>
            );
          })}
          <span className='pg-line'>{'} | undefined'}</span>
          {status === 'error' && <span className='pg-line'>The countries API did not answer. Try again.</span>}
        </pre>
      </section>
    </div>
  );
}
