const isReadableStream = (val) =>
  val !== null &&
  typeof val === 'object' &&
  typeof val.pipe === 'function' &&
  typeof val._read === 'function' &&
  typeof val._readableState === 'object';

export class ReactNativeFile {
  uri: string;
  name?: string;
  type?: string;

  constructor(uri: string, name?: string, type?: string) {
    this.uri = uri;
    this.name = name;
    this.type = type;
  }
}

export function isExtractableFile(value: File | Blob | ReadableStream | ReactNativeFile) {
  return (
    (typeof File !== 'undefined' && value instanceof File) ||
    (typeof Blob !== 'undefined' && value instanceof Blob) ||
    isReadableStream(value) ||
    value instanceof ReactNativeFile
  );
}

export interface ExtractedFiles<T> {
  /** The input with every file replaced by `null`. */
  clone: T;
  /** Each file with the object paths it was found at. */
  files: Map<any, string[]>;
}

export function extractFiles<T>(value: T, path = '', isFile = isExtractableFile): ExtractedFiles<T> {
  const files = new Map<any, string[]>();
  // A value that is referenced several times gets one clone.
  const clones = new Map<object, any>();
  // The containers around the current value, so a circular reference ends the recursion.
  const ancestors = new Set<object>();

  function clone(value: any, path: string): any {
    if (isFile(value)) {
      const paths = files.get(value);
      if (paths) paths.push(path);
      else files.set(value, [path]);
      return null;
    }

    if (value === null || typeof value !== 'object') return value;

    const isList = Array.isArray(value) || (typeof FileList !== 'undefined' && value instanceof FileList);
    if (!isList && value.constructor !== Object) return value;

    const existing = clones.get(value);
    const result = existing ?? (isList ? [] : {});
    if (!existing) clones.set(value, result);
    if (ancestors.has(value)) return result;

    // A value seen before is walked again: its files also need the paths of this reference.
    ancestors.add(value);
    const prefix = path ? `${path}.` : '';
    for (const key of Object.keys(value)) {
      result[key] = clone(value[key], prefix + key);
    }
    ancestors.delete(value);

    return result;
  }

  return { clone: clone(value, path), files };
}
