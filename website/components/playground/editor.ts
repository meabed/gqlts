import type * as Monaco from 'monaco-editor';

import type { Files } from './engine';

type AmdRequire = {
  (modules: string[], onLoad: (...loaded: unknown[]) => void, onError: (error: Error) => void): void;
  config: (options: unknown) => void;
};

let loading: Promise<typeof Monaco> | undefined;

/** Loads Monaco from this site, once. */
export function loadMonaco(): Promise<typeof Monaco> {
  loading ??= new Promise<typeof Monaco>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/playground/vs/loader.js';
    script.onerror = () => reject(new Error('The editor did not load. Reload the page to try again.'));
    script.onload = () => {
      const amdRequire = (window as unknown as { require: AmdRequire }).require;
      amdRequire.config({ paths: { vs: `${location.origin}/playground/vs` } });
      amdRequire(
        ['vs/editor/editor.main'],
        () => resolve((window as unknown as { monaco: typeof Monaco }).monaco),
        reject,
      );
    };
    document.head.append(script);
  }).then(configure);
  return loading;
}

async function configure(monaco: typeof Monaco) {
  const { typescriptDefaults, ScriptTarget, ModuleKind, ModuleResolutionKind } = monaco.typescript;
  typescriptDefaults.setCompilerOptions({
    strict: true,
    target: ScriptTarget.ESNext,
    module: ModuleKind.ESNext,
    moduleResolution: ModuleResolutionKind.NodeJs,
    allowNonTsExtensions: true,
    baseUrl: 'file:///',
    paths: { '@gqlts/runtime': ['file:///runtime/index.d.ts'] },
  });
  typescriptDefaults.setEagerModelSync(true);
  const types: Files = await (await fetch('/playground/runtime-types.json')).json();
  typescriptDefaults.setExtraLibs(
    Object.entries(types).map(([path, content]) => ({ filePath: `file:///runtime/${path}`, content })),
  );

  const theme = (base: 'vs' | 'vs-dark', colors: Record<string, string>, tokens: Record<string, string>) =>
    ({
      base,
      inherit: true,
      colors,
      rules: Object.entries(tokens).map(([token, foreground]) => ({ token, foreground })),
    }) as const;
  monaco.editor.defineTheme(
    'gqlts-dark',
    theme('vs-dark', { 'editor.background': '#1a1422' }, { keyword: 'f08bdc', string: '9ee6c0', identifier: 'e9e2f3' }),
  );
  monaco.editor.defineTheme(
    'gqlts-light',
    theme('vs', { 'editor.background': '#ffffff' }, { keyword: '9f2d8a', string: '1b7a4b', identifier: '1d1526' }),
  );
  return monaco;
}

export function setText(monaco: typeof Monaco, path: string, text: string) {
  const uri = monaco.Uri.parse(`file:///${path}`);
  const model = monaco.editor.getModel(uri);
  if (!model) return monaco.editor.createModel(text, 'typescript', uri);
  if (model.getValue() !== text) model.setValue(text);
  return model;
}

/** Type-checks the model. Returns the compiled code, or the first problem. */
export async function compile(monaco: typeof Monaco, model: Monaco.editor.ITextModel) {
  const uris = monaco.editor.getModels().map(({ uri }) => uri);
  const worker = await (await monaco.typescript.getTypeScriptWorker())(...uris);
  const file = model.uri.toString();
  const [syntactic, semantic] = await Promise.all([
    worker.getSyntacticDiagnostics(file),
    worker.getSemanticDiagnostics(file),
  ]);
  const [first] = [...syntactic, ...semantic].filter(({ category }) => category === 1);
  if (first) {
    const text = typeof first.messageText === 'string' ? first.messageText : first.messageText.messageText;
    return { problem: `Line ${model.getPositionAt(first.start ?? 0).lineNumber}: ${text}` };
  }
  const { outputFiles } = await worker.getEmitOutput(file);
  return { code: outputFiles[0]?.text ?? '' };
}
