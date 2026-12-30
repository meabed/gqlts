import { strToU8, zipSync } from 'fflate';
import { GraphQLError, type GraphQLField, type GraphQLSchema, printSchema } from 'graphql';
import type * as Monaco from 'monaco-editor';
import {
  type CSSProperties,
  type FormEvent,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react';

import { compile, loadMonaco, modelOf, type Problem, refreshProblems, responseTypes, setText } from './editor';
import { createWorker, type Files, introspect, parseSchema, type RunEvent, type RunJob } from './engine';
import { COUNTRIES, EXAMPLES } from './examples';
import { Explorer } from './explorer';
import { Code, Requests, Results } from './output';
import { keepProject, openInStackBlitz, type Project, restoreProject, toLink } from './project';
import { Splitter } from './splitter';
import { operationCode, type OperationKind, SETUP_CODE, starterCode } from './starter-code';

const CODE = 'query.ts';
const SCHEMA = 'schema.graphql';
/** Generated files that the editor reads types from. */
const TYPED = ['schema.ts', 'index.d.ts'];
const MOCK_LIMIT = 10_000;

const TABS = ['GraphQL', 'Types', 'Result', 'Project'] as const;
type Tab = (typeof TABS)[number];
type Client = { schema: GraphQLSchema; sdl: string; endpoint?: string; headers: Record<string, string> };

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
  const [source, setSource] = useState<'endpoint' | 'schema'>('endpoint');
  const [endpoint, setEndpoint] = useState(COUNTRIES);
  const [headers, setHeaders] = useState('');
  const [isStrict, setIsStrict] = useState(true);
  const [isShared, setIsShared] = useState(false);

  const [client, setClient] = useState<Client>();
  const [files, setFiles] = useState<Files>();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const [file, setFile] = useState(CODE);
  const [preview, setPreview] = useState<string>();
  const [problems, setProblems] = useState<Problem[]>([]);
  const [types, setTypes] = useState<{ name: string; type: string }[]>([]);

  const [tab, setTab] = useState<Tab>('GraphQL');
  const [isMock, setIsMock] = useState(false);
  const [mockEvents, setMockEvents] = useState<RunEvent[]>([]);
  const [liveEvents, setLiveEvents] = useState<RunEvent[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [copied, setCopied] = useState('');
  const [sideWidth, setSideWidth] = useState(250);
  const [outputWidth, setOutputWidth] = useState(480);

  const [monaco, setMonaco] = useState<typeof Monaco>();
  const [editor, setEditor] = useState<Monaco.editor.IStandaloneCodeEditor>();
  const frameRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const viewStates = useRef(new Map<string, Monaco.editor.ICodeEditorViewState | null>());
  const openCount = useRef(0);
  const checkCount = useRef(0);
  const workers = useMemo(() => ({ generator: createWorker(), mock: createWorker(), live: createWorker() }), []);

  const usesMock = isMock || !client?.endpoint;
  const events = usesMock ? mockEvents : liveEvents;

  const openProject = useCallback(async (project: Project, headerText = '', fromLink = false) => {
    const id = ++openCount.current;
    setIsLoading(true);
    setError('');
    try {
      const instance = await loadMonaco();
      setMonaco(() => instance);
      setIsShared(fromLink);
      setIsStrict(project.isStrict ?? true);
      if (project.code !== undefined) setText(instance, CODE, project.code);
      // `href` also escapes quotes, since the URL becomes part of the generated code.
      const href = project.endpoint && new URL(project.endpoint).href;
      const requestHeaders = href ? parseHeaders(headerText) : {};
      const schema = href ? await introspect(href, requestHeaders) : parseSchema(project.sdl ?? '');
      if (id !== openCount.current) return;

      const sdl = href ? printSchema(schema) : (project.sdl ?? '');
      setText(instance, SCHEMA, sdl);
      if (project.code === undefined) setText(instance, CODE, starterCode(schema));
      setLiveEvents([]);
      setMockEvents([]);
      setClient({ schema, sdl, endpoint: href, headers: requestHeaders });
      setSource(href ? 'endpoint' : 'schema');
      if (project.endpoint) setEndpoint(project.endpoint);
      setFile(CODE);
    } catch (cause) {
      if (id === openCount.current) setError(messageOf(cause));
    } finally {
      if (id === openCount.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const { project, isShared: fromLink } = restoreProject();
    void openProject(project ?? EXAMPLES[0], '', fromLink);
  }, [openProject]);

  useEffect(() => () => Object.values(workers).forEach(({ stop }) => stop()), [workers]);

  /** Opens a file in the editor, and moves to a place in it. */
  const openFile = (path: string, position?: Monaco.IPosition) => {
    if (!monaco || !editor) return;
    const name = path.replace('generated/', '');
    const target = name === SCHEMA ? SCHEMA : path;
    if (target !== CODE && target !== SCHEMA) {
      if (!files?.[name]) return;
      setText(monaco, target, files[name]);
      setPreview(target);
    }
    if (file !== target) {
      viewStates.current.set(file, editor.saveViewState());
      editor.setModel(modelOf(monaco, target));
      editor.restoreViewState(viewStates.current.get(target) ?? null);
      setFile(target);
    }
    if (!position) return;
    editor.setPosition(position);
    editor.revealPositionInCenter(position);
    editor.focus();
  };
  const onOpenFile = useEffectEvent(openFile);

  const projectOf = (current: Client): Project => ({
    ...(current.endpoint ? { endpoint: current.endpoint } : { sdl: current.sdl }),
    code: monaco && modelOf(monaco, CODE)?.getValue(),
    isStrict,
  });

  const runMock = async (job: Omit<RunJob, 'type' | 'live'>, id: number) => {
    const next: RunEvent[] = [];
    const show = (event?: RunEvent) => {
      if (id !== checkCount.current) return;
      if (event) next.push(event);
      setMockEvents([...next]);
    };
    const fail = (text: string) => show({ type: 'log', level: 'error', text });
    const timer = setTimeout(() => {
      if (id !== checkCount.current) return;
      workers.mock.stop();
      fail(`Stopped after ${MOCK_LIMIT / 1000} seconds. Is there a loop that does not end?`);
    }, MOCK_LIMIT);
    try {
      if (await workers.mock.run(job, show)) show();
    } catch (cause) {
      fail(messageOf(cause));
    } finally {
      clearTimeout(timer);
    }
  };

  /** Checks the code, then runs it against made-up data to show its requests, types and result. */
  const check = useEffectEvent(async () => {
    const model = monaco && modelOf(monaco, CODE);
    if (!model || !files || !client) return undefined;
    keepProject(projectOf(client));
    const id = ++checkCount.current;
    const { problems: found, code } = await compile(monaco, model);
    if (id !== checkCount.current) return undefined;
    setProblems(found);
    if (code === undefined) return undefined;

    void responseTypes(monaco, model.getValue()).then((result) => id === checkCount.current && setTypes(result));
    void runMock({ files, code, sdl: client.sdl }, id);
    return code;
  });

  const runCode = async () => {
    setTab('Result');
    if (usesMock || !client?.endpoint) return void check();
    setIsRunning(true);
    setLiveEvents([]);
    const next: RunEvent[] = [];
    const show = (event: RunEvent) => {
      next.push(event);
      setLiveEvents([...next]);
    };
    try {
      const code = await check();
      if (code === undefined || !files) return;
      const live = { endpoint: client.endpoint, headers: client.headers };
      const isDone = await workers.live.run({ files, code, sdl: client.sdl, live }, show);
      if (!isDone) show({ type: 'log', level: 'warn', text: 'Stopped' });
      else if (!next.length) show({ type: 'log', level: 'log', text: 'The code ran without a request or a log.' });
    } catch (cause) {
      show({ type: 'log', level: 'error', text: messageOf(cause) });
    } finally {
      setIsRunning(false);
    }
  };
  const onRun = useEffectEvent(() => {
    if (!isRunning) void runCode();
  });

  // The generated files follow the schema and the options.
  useEffect(() => {
    if (!monaco || !client) return;
    let isCurrent = true;
    const config = { endpoint: client.endpoint, strictSelection: isStrict, onlyEsModules: true };
    workers.generator
      .generate(client.sdl, config)
      .then((next) => {
        if (!isCurrent || !next) return;
        for (const [name, text] of Object.entries(next)) {
          const path = `generated/${name}`;
          if (TYPED.includes(name) || modelOf(monaco, path)) setText(monaco, path, text);
        }
        refreshProblems(monaco);
        setFiles(next);
      })
      .catch((cause) => isCurrent && setError(messageOf(cause)));
    return () => {
      isCurrent = false;
    };
  }, [monaco, client, isStrict, workers]);

  useEffect(() => {
    const model = monaco && modelOf(monaco, CODE);
    if (!model || !files) return;
    void check();
    let timer: ReturnType<typeof setTimeout>;
    const listener = model.onDidChangeContent(() => {
      clearTimeout(timer);
      timer = setTimeout(() => void check(), 250);
    });
    return () => {
      clearTimeout(timer);
      listener.dispose();
    };
  }, [monaco, files]);

  // An edited schema makes a new client as you type.
  useEffect(() => {
    const model = monaco && modelOf(monaco, SCHEMA);
    if (!model || !client || source !== 'schema') return;
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      const sdl = model.getValue();
      try {
        const schema = parseSchema(sdl);
        monaco.editor.setModelMarkers(model, 'schema', []);
        setError('');
        setClient({ schema, sdl, headers: {} });
      } catch (cause) {
        const { line, column } = (cause instanceof GraphQLError && cause.locations?.[0]) || { line: 1, column: 1 };
        const end = model.getWordAtPosition({ lineNumber: line, column })?.endColumn ?? column + 1;
        monaco.editor.setModelMarkers(model, 'schema', [
          {
            severity: monaco.MarkerSeverity.Error,
            message: messageOf(cause),
            startLineNumber: line,
            startColumn: column,
            endLineNumber: line,
            endColumn: end,
          },
        ]);
        setError(`${SCHEMA}, line ${line}: ${messageOf(cause)}`);
      }
    };
    const listener = model.onDidChangeContent(() => {
      clearTimeout(timer);
      timer = setTimeout(update, 300);
    });
    return () => {
      clearTimeout(timer);
      listener.dispose();
      monaco.editor.setModelMarkers(model, 'schema', []);
    };
  }, [monaco, client, source]);

  useEffect(() => {
    if (!monaco || !editorRef.current) return;
    const setTheme = () =>
      monaco.editor.setTheme(document.documentElement.classList.contains('dark') ? 'gqlts-dark' : 'gqlts-light');
    setTheme();
    const observer = new MutationObserver(setTheme);
    observer.observe(document.documentElement, { attributeFilter: ['class'] });
    const created = monaco.editor.create(editorRef.current, {
      model: modelOf(monaco, CODE),
      ariaLabel: 'Code',
      automaticLayout: true,
      bracketPairColorization: { enabled: false },
      fixedOverflowWidgets: true,
      fontFamily: getComputedStyle(document.body).getPropertyValue('--font-mono'),
      fontLigatures: false,
      fontSize: 13.5,
      lineHeight: 22,
      lineNumbersMinChars: 3,
      minimap: { enabled: false },
      padding: { top: 12, bottom: 12 },
      quickSuggestions: { other: true, comments: false, strings: true },
      renderLineHighlight: 'none',
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      stickyScroll: { enabled: false },
      suggest: { preview: true, showWords: false },
      tabSize: 2,
      wordBasedSuggestions: 'off',
    });
    created.addAction({
      id: 'gqlts.run',
      label: 'Run the code',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
      contextMenuGroupId: 'navigation',
      run: () => onRun(),
    });
    created.addAction({
      id: 'gqlts.format',
      label: 'Format the code',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS],
      run: () => created.getAction('editor.action.formatDocument')?.run(),
    });
    // "Go to definition" on a field opens the generated types.
    const opener = monaco.editor.registerEditorOpener({
      openCodeEditor(_editor, resource, target) {
        const position = target && ('lineNumber' in target ? target : monaco.Range.getStartPosition(target));
        onOpenFile(resource.path.slice(1), position);
        return true;
      },
    });
    setEditor(created);
    return () => {
      observer.disconnect();
      opener.dispose();
      created.dispose();
    };
  }, [monaco]);

  // A newly opened project starts at its code.
  useEffect(() => {
    if (monaco && file === CODE) editor?.setModel(modelOf(monaco, CODE));
    editor?.updateOptions({ readOnly: file !== CODE && !(file === SCHEMA && source === 'schema') });
  }, [monaco, editor, file, source]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const isSame =
      client?.endpoint !== undefined && URL.canParse(endpoint) && new URL(endpoint).href === client.endpoint;
    void openProject(
      { endpoint, isStrict, code: isSame && monaco ? modelOf(monaco, CODE)?.getValue() : undefined },
      headers,
    );
  };

  const editSchema = () => {
    setSource('schema');
    setClient((current) => current && { ...current, endpoint: undefined, headers: {} });
    openFile(SCHEMA);
  };

  const addOperation = (kind: OperationKind, field: GraphQLField<unknown, unknown>) => {
    const model = monaco && modelOf(monaco, CODE);
    if (!model || !client) return;
    const code = model.getValue();
    const setup = /\bclient\s*=/.test(code) ? '' : `${SETUP_CODE}\n`;
    const text = `${code.trim() ? '\n' : ''}${setup}${operationCode(client.schema, kind, field, code)}`;
    const end = model.getFullModelRange().getEndPosition();
    model.pushEditOperations([], [{ range: monaco.Range.fromPositions(end), text }], () => null);
    openFile(CODE, { lineNumber: end.lineNumber + 2, column: 1 });
  };

  const copy = async (what: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(what);
    setTimeout(() => setCopied(''), 1600);
  };

  const names = Object.keys(files ?? {});
  const typeCount = client && Object.keys(client.schema.getTypeMap()).filter((name) => !name.startsWith('__')).length;
  const [problem] = problems;

  return (
    <div className='play-frame' ref={frameRef}>
      <form className='play-top' onSubmit={submit}>
        <div className='play-tabs' role='group' aria-label='Schema source'>
          <button type='button' aria-pressed={source === 'endpoint'} onClick={() => setSource('endpoint')}>
            Endpoint
          </button>
          <button type='button' aria-pressed={source === 'schema'} disabled={!client} onClick={editSchema}>
            Schema
          </button>
        </div>
        {source === 'endpoint' ? (
          <>
            <input
              type='url'
              required
              aria-label='GraphQL endpoint'
              placeholder='https://api.example.com/graphql'
              value={endpoint}
              onChange={(event) => setEndpoint(event.target.value)}
            />
            <button type='button' className='play-button play-button--quiet' popoverTarget='play-headers'>
              Headers
            </button>
            <div popover='auto' id='play-headers' className='play-headers'>
              <label>
                <span>One per line. Sent only to this endpoint, and never stored or shared.</span>
                <textarea
                  rows={3}
                  spellCheck={false}
                  placeholder='Authorization: Bearer token'
                  value={headers}
                  onChange={(event) => setHeaders(event.target.value)}
                />
              </label>
            </div>
            <button className='play-button' disabled={isLoading}>
              {isLoading ? 'Generating' : 'Generate'}
            </button>
          </>
        ) : (
          <p className='play-hint'>
            Edit or paste <code>{SCHEMA}</code>. The client follows as you type, and made-up data answers the code.
          </p>
        )}
        <div className='play-actions'>
          <select
            aria-label='Open an example'
            value=''
            onChange={(event) => void openProject(EXAMPLES[Number(event.target.value)])}
          >
            <option value='' disabled>
              Examples
            </option>
            {EXAMPLES.map(({ title }, index) => (
              <option key={title} value={index}>
                {title}
              </option>
            ))}
          </select>
          <button
            type='button'
            className='play-button play-button--quiet'
            disabled={!client}
            title='The link holds the endpoint or schema, and the code. Not the headers.'
            onClick={() => client && copy('link', toLink(projectOf(client)))}
          >
            {copied === 'link' ? 'Link copied' : 'Share'}
          </button>
          {document.fullscreenEnabled && (
            <button
              type='button'
              className='play-button play-button--quiet'
              onClick={() =>
                document.fullscreenElement ? document.exitFullscreen() : frameRef.current?.requestFullscreen()
              }
            >
              Full screen
            </button>
          )}
        </div>
      </form>

      {isShared && (
        <p className='play-notice'>This code came from a link. Read it before you run it with your own headers.</p>
      )}

      <div
        className='play-work'
        style={{ '--side': `${sideWidth}px`, '--output': `${outputWidth}px` } as CSSProperties}
      >
        <aside className='play-side' aria-label='Schema and files'>
          {client ? (
            <Explorer schema={client.schema} onAdd={addOperation} />
          ) : (
            <p className='play-empty'>Reading the schema</p>
          )}
          <section aria-label='Files' className='play-files'>
            <h2>Files</h2>
            <ul>
              {[CODE, SCHEMA, ...names.filter((name) => name !== SCHEMA).map((name) => `generated/${name}`)].map(
                (path) => (
                  <li key={path}>
                    <button type='button' aria-current={file === path || undefined} onClick={() => openFile(path)}>
                      {path}
                    </button>
                  </li>
                ),
              )}
            </ul>
          </section>
        </aside>
        <Splitter
          label='Resize the schema'
          value={sideWidth}
          min={180}
          max={420}
          direction={1}
          onChange={setSideWidth}
        />

        <section className='play-pane' aria-label='Editor'>
          <div className='play-bar'>
            <div className='play-tabs' role='group' aria-label='Open files'>
              {[CODE, SCHEMA, preview]
                .filter((path) => path !== undefined)
                .map((path) => (
                  <button key={path} type='button' aria-pressed={file === path} onClick={() => openFile(path)}>
                    {path.replace('generated/', '')}
                  </button>
                ))}
            </div>
            <div className='play-actions'>
              {client?.endpoint && (
                <select
                  aria-label='Run against'
                  value={isMock ? 'mock' : 'live'}
                  onChange={(event) => setIsMock(event.target.value === 'mock')}
                >
                  <option value='live'>Endpoint</option>
                  <option value='mock'>Made-up data</option>
                </select>
              )}
              {isRunning ? (
                <button type='button' className='play-button' onClick={workers.live.stop}>
                  Stop
                </button>
              ) : (
                <button
                  type='button'
                  className='play-button'
                  title='Ctrl+Enter or Cmd+Enter'
                  disabled={!files || problems.length > 0}
                  onClick={runCode}
                >
                  Run
                </button>
              )}
            </div>
          </div>
          <div className='play-editor' ref={editorRef} />
        </section>
        <Splitter
          label='Resize the output'
          value={outputWidth}
          min={280}
          max={820}
          direction={-1}
          onChange={setOutputWidth}
        />

        <section className='play-pane' aria-label='Output'>
          <div className='play-bar'>
            <div className='play-tabs' role='group' aria-label='Output view'>
              {TABS.map((name) => (
                <button key={name} type='button' aria-pressed={tab === name} onClick={() => setTab(name)}>
                  {name}
                </button>
              ))}
            </div>
          </div>
          <div className='play-output' data-stale={(problem && tab !== 'Project') || undefined}>
            {tab === 'GraphQL' && (
              <>
                <Requests monaco={monaco} requests={mockEvents.filter((event) => event.type === 'request')} />
                {!mockEvents.some(({ type }) => type === 'request') && (
                  <p className='play-empty'>The GraphQL that your code sends appears here as you type.</p>
                )}
              </>
            )}

            {tab === 'Types' &&
              (types.length ? (
                types.map(({ name, type }, index) => (
                  <section key={index}>
                    <h2>{name}</h2>
                    <Code monaco={monaco} language='typescript' text={type} />
                  </section>
                ))
              ) : (
                <p className='play-empty'>
                  The exact type of every awaited response appears here. Await a query at the top level to see it.
                </p>
              ))}

            {tab === 'Result' && (
              <>
                {usesMock && (
                  <p className='play-empty'>Made-up data from the schema. It follows your code as you type.</p>
                )}
                <Results monaco={monaco} events={events} />
                {!usesMock && !events.length && (
                  <p className='play-empty'>
                    {isRunning ? 'Waiting for the endpoint' : 'Press Run to send the code to the endpoint.'}
                  </p>
                )}
              </>
            )}

            {tab === 'Project' && files && client && (
              <ProjectPanel
                client={client}
                isStrict={isStrict}
                copied={copied}
                onCopy={(command) => copy('command', command)}
                onOpenProject={() =>
                  client.endpoint &&
                  openInStackBlitz(client.endpoint, (monaco && modelOf(monaco, CODE)?.getValue()) ?? '', isStrict)
                }
              />
            )}
          </div>
        </section>
      </div>

      <div className='play-status'>
        <p role='status' data-error={error || problem ? true : undefined}>
          {error ||
            (problem ? (
              <button
                type='button'
                onClick={() => openFile(CODE, { lineNumber: problem.line, column: problem.column })}
              >
                Line {problem.line}: {problem.message}
                {problems.length > 1 && ` (${problems.length - 1} more)`}
              </button>
            ) : files ? (
              `Client ready: ${typeCount} types, no problems`
            ) : (
              'Reading the schema'
            ))}
        </p>
        <label title='Reject fields that the schema does not have, also inside nested objects'>
          <input type='checkbox' checked={isStrict} onChange={(event) => setIsStrict(event.target.checked)} />
          Strict selection
        </label>
      </div>
    </div>
  );
}

type ProjectPanelProps = {
  client: Client;
  isStrict: boolean;
  copied: string;
  onCopy: (command: string) => void;
  onOpenProject: () => void;
};

/** How to get the same client into a project. */
function ProjectPanel({ client, isStrict, copied, onCopy, onOpenProject }: ProjectPanelProps) {
  const [isEsm, setIsEsm] = useState(true);
  const [failure, setFailure] = useState('');
  const generator = useMemo(() => createWorker(), []);
  useEffect(() => generator.stop, [generator]);

  const command = [
    'npx @gqlts/cli',
    client.endpoint ? `--endpoint ${client.endpoint}` : `--schema ./${SCHEMA}`,
    '--output ./generated',
    isEsm && '--esm',
    isStrict && '--strict-selection',
  ]
    .filter(Boolean)
    .join(' ');

  const download = async () => {
    setFailure('');
    try {
      const files = await generator.generate(client.sdl, {
        endpoint: client.endpoint,
        strictSelection: isStrict,
        [isEsm ? 'onlyEsModules' : 'onlyCJSModules']: true,
      });
      if (!files) return;
      const entries = Object.entries(files).map(([name, content]) => [`generated/${name}`, strToU8(content)]);
      const url = URL.createObjectURL(new Blob([zipSync(Object.fromEntries(entries))], { type: 'application/zip' }));
      Object.assign(document.createElement('a'), { href: url, download: 'generated.zip' }).click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setFailure(messageOf(cause));
    }
  };

  return (
    <>
      <section>
        <h2>Generate it in your project</h2>
        <pre className='play-command'>{command}</pre>
        <label>
          <input type='checkbox' checked={isEsm} onChange={(event) => setIsEsm(event.target.checked)} />
          ES modules
        </label>
        <div className='play-actions'>
          <button type='button' className='play-button' onClick={() => onCopy(command)}>
            {copied === 'command' ? 'Copied' : 'Copy command'}
          </button>
          <button type='button' className='play-button play-button--quiet' onClick={download}>
            Download zip
          </button>
        </div>
        {failure && <p data-error>{failure}</p>}
      </section>
      <section>
        <h2>Run the CLI in your browser</h2>
        <p className='play-empty'>
          {client.endpoint
            ? 'Opens this code as a Node.js project on StackBlitz, where the real CLI runs on WebAssembly. It sends the endpoint and the code to StackBlitz, not your headers.'
            : 'Load a schema from an endpoint to open a Node.js project that calls it.'}
        </p>
        <button
          type='button'
          className='play-button play-button--quiet'
          disabled={!client.endpoint}
          onClick={onOpenProject}
        >
          Open in StackBlitz
        </button>
      </section>
    </>
  );
}
