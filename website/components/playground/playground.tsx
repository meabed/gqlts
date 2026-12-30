import { strToU8, zipSync } from 'fflate';
import { type GraphQLSchema, parse, print } from 'graphql';
import type * as Monaco from 'monaco-editor';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { compile, loadMonaco, setText } from './editor';
import { generateFiles, introspect, type Operation, parseSchema, run, starterCode } from './engine';

const SAMPLE_ENDPOINT = 'https://countries.trevorblades.com';
const SAMPLE_CODE = `import { createClient } from './generated';

const client = createClient();

const { data } = await client.query({
  country: [{ code: 'JP' }, {
    name: true,
    capital: true,
    languages: { name: true },
  }],
});

console.log(data?.country?.capital);
`;
const SAMPLE_SDL = `type Query {
  "The signed-in account"
  viewer: User
  feed(first: Int = 10, status: Status): [Entry!]!
}

type Mutation {
  publish(id: ID!): Post
}

enum Status {
  DRAFT
  PUBLISHED
}

type User {
  id: ID!
  name: String!
  posts(first: Int): [Post!]!
}

type Post {
  id: ID!
  title: String!
  status: Status!
  author: User!
}

type Photo {
  id: ID!
  url: String!
}

union Entry = Post | Photo
`;

type Source = 'endpoint' | 'schema';
type Tab = 'GraphQL' | 'Result' | 'Files';
type Loaded = { schema: GraphQLSchema; source: Source; endpoint?: string; headers: Record<string, string> };

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Try again.');

function parseHeaders(text: string): Record<string, string> {
  return Object.fromEntries(
    text
      .split('\n')
      .filter((line) => line.trim())
      .map((line) => {
        const index = line.indexOf(':');
        if (index < 1) throw new Error(`Write each header as "Name: value". This line has no name: ${line}`);
        return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
      }),
  );
}

export function Playground() {
  const [source, setSource] = useState<Source>('endpoint');
  const [endpoint, setEndpoint] = useState(SAMPLE_ENDPOINT);
  const [headers, setHeaders] = useState('');
  const [sdl, setSdl] = useState(SAMPLE_SDL);
  const [isStrict, setIsStrict] = useState(true);
  const [isEsm, setIsEsm] = useState(true);

  const [loaded, setLoaded] = useState<Loaded>();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const [tab, setTab] = useState<Tab>('GraphQL');
  const [fileName, setFileName] = useState('schema.ts');
  const [operations, setOperations] = useState<Operation[]>([]);
  const [problem, setProblem] = useState('');
  const [output, setOutput] = useState<{ title: string; text: string }[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [hasCopied, setHasCopied] = useState(false);

  const [monaco, setMonaco] = useState<typeof Monaco>();
  const editorRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<Monaco.editor.ITextModel>(undefined);
  const checkCount = useRef(0);

  const config = useMemo(() => ({ endpoint: loaded?.endpoint, strictSelection: isStrict }), [loaded, isStrict]);
  const esmFiles = useMemo(
    () => (loaded ? generateFiles(loaded.schema, { ...config, onlyEsModules: true }) : undefined),
    [loaded, config],
  );
  const files = useMemo(
    () => (loaded && !isEsm ? generateFiles(loaded.schema, { ...config, onlyCJSModules: true }) : esmFiles),
    [loaded, config, isEsm, esmFiles],
  );

  const generate = useCallback(async (from: Source, url: string, headerText: string, schemaText: string) => {
    setIsLoading(true);
    setError('');
    try {
      const requestHeaders = from === 'endpoint' ? parseHeaders(headerText) : {};
      // `href` also escapes quotes, since the URL becomes part of the generated code.
      const href = from === 'endpoint' ? new URL(url).href : undefined;
      const schema = href ? await introspect(href, requestHeaders) : parseSchema(schemaText);
      const code = url === SAMPLE_ENDPOINT && href ? SAMPLE_CODE : starterCode(schema);
      const instance = await loadMonaco();
      setMonaco(() => instance);
      modelRef.current = setText(instance, 'query.ts', code);
      setOutput([]);
      setLoaded({ schema, source: from, endpoint: href, headers: requestHeaders });
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void generate('endpoint', SAMPLE_ENDPOINT, '', '');
  }, [generate]);

  // The printed GraphQL follows the code: every edit that type-checks runs without sending anything.
  const check = useCallback(async () => {
    const model = modelRef.current;
    if (!monaco || !model || !esmFiles) return undefined;
    const id = ++checkCount.current;
    const result = await compile(monaco, model);
    if (id !== checkCount.current) return undefined;
    setProblem(result.problem ?? '');
    if (result.code === undefined) return undefined;

    const found: Operation[] = [];
    // Code that needs real data can fail here; Run shows that error.
    await run(esmFiles, result.code, { headers: {}, shouldSend: false, onOperation: (item) => found.push(item) }).catch(
      () => {},
    );
    if (id === checkCount.current) setOperations(found);
    return result.code;
  }, [monaco, esmFiles]);

  useEffect(() => {
    if (!monaco || !editorRef.current) return;
    const setTheme = () =>
      monaco.editor.setTheme(document.documentElement.classList.contains('dark') ? 'gqlts-dark' : 'gqlts-light');
    setTheme();
    const observer = new MutationObserver(setTheme);
    observer.observe(document.documentElement, { attributeFilter: ['class'] });
    const editor = monaco.editor.create(editorRef.current, {
      model: modelRef.current,
      ariaLabel: 'Query code',
      automaticLayout: true,
      fixedOverflowWidgets: true,
      fontFamily: getComputedStyle(document.body).getPropertyValue('--font-mono'),
      fontLigatures: false,
      fontSize: 14,
      lineHeight: 24,
      lineNumbersMinChars: 3,
      minimap: { enabled: false },
      padding: { top: 14 },
      scrollBeyondLastLine: false,
      tabSize: 2,
      wordBasedSuggestions: 'off',
    });
    return () => {
      observer.disconnect();
      editor.dispose();
    };
  }, [monaco]);

  useEffect(() => {
    if (!monaco || !esmFiles || !modelRef.current) return;
    setText(monaco, 'generated/schema.ts', esmFiles['schema.ts']);
    setText(monaco, 'generated/index.d.ts', esmFiles['index.d.ts']);
    void check();
    let timer: ReturnType<typeof setTimeout>;
    const listener = modelRef.current.onDidChangeContent(() => {
      clearTimeout(timer);
      timer = setTimeout(() => void check(), 350);
    });
    return () => {
      clearTimeout(timer);
      listener.dispose();
    };
  }, [monaco, esmFiles, check]);

  const runCode = async () => {
    setIsRunning(true);
    setTab('Result');
    const lines: { title: string; text: string }[] = [];
    const add = (title: string, value: unknown) => {
      lines.push({ title, text: typeof value === 'string' ? value : (JSON.stringify(value, null, 2) ?? 'undefined') });
      setOutput([...lines]);
    };
    setOutput([]);
    try {
      const code = await check();
      if (code === undefined || !esmFiles || !loaded) return add('Not run', 'Fix the type error first.');
      await run(esmFiles, code, {
        headers: loaded.headers,
        shouldSend: true,
        onOperation: () => {},
        onResponse: (response) => add('Response', response),
        onLog: (...values) => values.forEach((value) => add('console.log', value)),
      });
      if (!lines.length) add('Done', 'The code ran without a request or a log.');
    } catch (cause) {
      add('Error', messageOf(cause));
    } finally {
      setIsRunning(false);
    }
  };

  const command = [
    'npx @gqlts/cli',
    loaded?.endpoint ? `--endpoint ${loaded.endpoint}` : '--schema ./schema.graphql',
    '--output ./generated',
    isEsm && '--esm',
    isStrict && '--strict-selection',
  ]
    .filter(Boolean)
    .join(' ');

  const copyCommand = async () => {
    await navigator.clipboard.writeText(command);
    setHasCopied(true);
    setTimeout(() => setHasCopied(false), 1500);
  };

  const download = () => {
    if (!files) return;
    const entries = Object.entries(files).map(([name, content]) => [`generated/${name}`, strToU8(content)]);
    const url = URL.createObjectURL(new Blob([zipSync(Object.fromEntries(entries))], { type: 'application/zip' }));
    Object.assign(document.createElement('a'), { href: url, download: 'generated.zip' }).click();
    URL.revokeObjectURL(url);
  };

  const names = Object.keys(files ?? {});
  const shownFile = names.includes(fileName) ? fileName : names[0];
  const typeCount = loaded && Object.keys(loaded.schema.getTypeMap()).filter((name) => !name.startsWith('__')).length;

  return (
    <>
      <form
        className='play-source'
        onSubmit={(event) => {
          event.preventDefault();
          void generate(source, endpoint, headers, sdl);
        }}
      >
        <div className='play-row'>
          <div className='play-tabs' role='group' aria-label='Schema source'>
            <button type='button' aria-pressed={source === 'endpoint'} onClick={() => setSource('endpoint')}>
              From an endpoint
            </button>
            <button type='button' aria-pressed={source === 'schema'} onClick={() => setSource('schema')}>
              Paste a schema
            </button>
          </div>
          <label>
            <input type='checkbox' checked={isStrict} onChange={(event) => setIsStrict(event.target.checked)} />
            Strict selection
          </label>
          <label>
            <input type='checkbox' checked={isEsm} onChange={(event) => setIsEsm(event.target.checked)} />
            ES modules
          </label>
        </div>

        {source === 'endpoint' ? (
          <>
            <div className='play-row'>
              <input
                type='url'
                required
                aria-label='GraphQL endpoint'
                placeholder='https://api.example.com/graphql'
                value={endpoint}
                onChange={(event) => setEndpoint(event.target.value)}
              />
              <button className='play-button' disabled={isLoading}>
                {isLoading ? 'Generating' : 'Generate'}
              </button>
            </div>
            <details>
              <summary className='play-status'>Headers</summary>
              <label className='play-headers'>
                <span>One per line. Sent only to this endpoint, and not stored.</span>
                <textarea
                  rows={2}
                  spellCheck={false}
                  placeholder='Authorization: Bearer token'
                  value={headers}
                  onChange={(event) => setHeaders(event.target.value)}
                />
              </label>
            </details>
          </>
        ) : (
          <>
            <textarea
              rows={9}
              required
              spellCheck={false}
              aria-label='GraphQL schema'
              value={sdl}
              onChange={(event) => setSdl(event.target.value)}
            />
            <div className='play-row'>
              <button className='play-button' disabled={isLoading}>
                {isLoading ? 'Generating' : 'Generate'}
              </button>
              <label className='play-status'>
                <input
                  type='file'
                  accept='.graphql,.graphqls,.gql,.txt'
                  aria-label='Open a schema file'
                  onChange={async (event) => setSdl((await event.target.files?.[0]?.text()) ?? sdl)}
                />
              </label>
            </div>
          </>
        )}
        <p className='play-status' role='status' data-error={error || undefined}>
          {error || (typeCount ? `Client ready: ${typeCount} types, ${names.length} files.` : 'Reading the schema')}
        </p>
      </form>

      <div className='play-work'>
        <section className='play-pane' aria-label='Code'>
          <div className='play-bar'>
            <strong>query.ts</strong>
            <button
              type='button'
              className='play-button'
              disabled={!loaded?.endpoint || isRunning || Boolean(problem)}
              onClick={runCode}
            >
              {isRunning ? 'Running' : 'Run'}
            </button>
          </div>
          <div className='play-editor' ref={editorRef} />
          <p className='play-note' data-error={problem || undefined}>
            {problem ||
              (loaded && !loaded.endpoint
                ? 'A pasted schema has no server, so the code is checked and printed but not sent.'
                : 'Press Ctrl+Space for the fields of your schema.')}
          </p>
        </section>

        <section className='play-pane' aria-label='Output'>
          <div className='play-bar'>
            <div className='play-tabs' role='group' aria-label='Output view'>
              {(['GraphQL', 'Result', 'Files'] as const).map((name) => (
                <button key={name} type='button' aria-pressed={tab === name} onClick={() => setTab(name)}>
                  {name}
                </button>
              ))}
            </div>
            {tab === 'Files' && (
              <button type='button' className='play-button play-button--quiet' disabled={!files} onClick={download}>
                Download zip
              </button>
            )}
          </div>

          <div className='play-output'>
            {tab === 'GraphQL' &&
              (operations.length ? (
                operations.map(({ query, variables }, index) => (
                  <div key={index}>
                    <h2>{operations.length > 1 ? `Operation ${index + 1}` : 'Operation'}</h2>
                    <pre>{print(parse(query))}</pre>
                    {variables && Object.keys(variables).length > 0 && (
                      <>
                        <h2>Variables</h2>
                        <pre>{JSON.stringify(variables, null, 2)}</pre>
                      </>
                    )}
                  </div>
                ))
              ) : (
                <p className='play-empty'>The GraphQL that your code sends appears here as you type.</p>
              ))}

            {tab === 'Result' &&
              (output.length ? (
                output.map(({ title, text }, index) => (
                  <div key={index}>
                    <h2>{title}</h2>
                    <pre>{text}</pre>
                  </div>
                ))
              ) : (
                <p className='play-empty'>
                  {isRunning ? 'Waiting for the endpoint' : 'Press Run to send the query and see the response.'}
                </p>
              ))}

            {tab === 'Files' && files && (
              <>
                <h2>Same result in your project</h2>
                <pre>{command}</pre>
                <div className='play-row' style={{ margin: '12px 0 16px' }}>
                  <button type='button' className='play-button play-button--quiet' onClick={copyCommand}>
                    {hasCopied ? 'Copied' : 'Copy command'}
                  </button>
                  <select
                    aria-label='Generated file'
                    value={shownFile}
                    onChange={(event) => setFileName(event.target.value)}
                  >
                    {names.map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </select>
                </div>
                <pre>{files[shownFile]}</pre>
              </>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
