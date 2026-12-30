import { type LinkedType } from '../types.js';
import { findField } from './findField.js';

export interface Args {
  [arg: string]: any | undefined;
}

export interface Fields {
  [field: string]: Request;
}

export type Request = boolean | number | Fields | [Args, Fields?];

export interface GraphqlOperation {
  query: string;
  variables: Record<string, unknown>;
}

export interface ParseRequestOptions {
  /** Guess the type of an argument that the schema does not declare, instead of throwing. */
  skipTypingCheck?: boolean;
}

interface Context {
  options?: ParseRequestOptions;
  /** Printed variable definitions, `$v1:ID!`. */
  variableDefinitions: string[];
  variables: Record<string, unknown>;
  fragmentCounter: number;
  fragments: string[];
}

/** Where a request sits: `type` owns the requested `field`; the root selection has no field. */
interface Position {
  type: LinkedType;
  field?: string;
  path: string;
}

const selectionMetaFields = new Set(['__alias', '__name', '__scalar']);

function getChildPosition(type: LinkedType, field: string, path: string): Position {
  return { type, field, path: path ? `${path}.${field}` : field };
}

function printRequest(request: Request | undefined, position: Position, ctx: Context): string {
  if (Array.isArray(request)) {
    const [args, fields] = request;
    return `${printArgs(args, position, ctx)}${printRequest(fields, position, ctx)}`;
  }

  if (typeof request === 'object' && request !== null) {
    return printSelection(request, position, ctx);
  }

  return '';
}

function printArgs(args: Args, { type, field, path }: Position, ctx: Context): string {
  const argNames = Object.keys(args);
  if (argNames.length === 0) return '';
  if (!field) throw new Error('path is empty');

  const argTypes = findField(type, field).args;
  const printedArgs = argNames.map((argName) => {
    const typing = argTypes?.[argName]?.[1] ?? inferTyping(args[argName], argName, path, ctx.options);
    const variableName = `v${ctx.variableDefinitions.length + 1}`;

    ctx.variableDefinitions.push(`$${variableName}:${typing}`);
    ctx.variables[variableName] = args[argName];

    return `${argName}:$${variableName}`;
  });

  return `(${printedArgs.join(',')})`;
}

/** Guesses the type of an argument that the schema does not declare; only allowed with `skipTypingCheck`. */
function inferTyping(value: unknown, argName: string, path: string, options?: ParseRequestOptions): string {
  const typing = options?.skipTypingCheck ? getTypingOfValue(value) : undefined;
  if (!typing) throw new Error(`No typing defined for argument \`${argName}\` in path \`${path}\``);

  console.warn(
    `Infer type for argument \`${argName}\` in path \`${path}\` as \`${typing}\` - consider adding typing and updating the schema`,
  );
  return typing;
}

function getTypingOfValue(value: unknown): string | undefined {
  if (value === null) return 'Null';
  // Assumes a list of strings, for simplicity.
  if (Array.isArray(value)) return '[String]';

  switch (typeof value) {
    case 'string':
      return 'String';
    case 'number':
      return 'Int';
    case 'boolean':
      return 'Boolean';
    case 'object':
      return 'Object';
    default:
      return undefined;
  }
}

function printSelection(fields: Fields, position: Position, ctx: Context): string {
  const fieldNames = Object.keys(fields).filter((name) => fields[name]);
  if (fieldNames.length === 0) throw new Error('Field selection should not be empty');

  const type = position.field ? findField(position.type, position.field).type : position.type;
  // Numbered before the nested fragments, printed after the fields.
  const scalarFragment = fields.__scalar ? addScalarFragment(fields, type, ctx) : undefined;

  const selection = fieldNames
    .filter((name) => !selectionMetaFields.has(name))
    .map((name) => {
      const printed = printRequest(fields[name], getChildPosition(type, name, position.path), ctx);
      return name.startsWith('on_') ? addMemberFragment(name, printed, ctx) : `${name}${printed}`;
    });

  selection.push(...printAliases(fields.__alias, type, position.path, ctx));
  if (scalarFragment) selection.push(scalarFragment);

  return `{${selection.join(',')}}`;
}

/** Adds the fragment for `__scalar`: every scalar field except the ones set to a falsy value. */
function addScalarFragment(fields: Fields, type: LinkedType, ctx: Context): string | undefined {
  if (!type.scalar?.length) return undefined;

  const selected = type.scalar.filter((name) => !(name in fields) || fields[name]);
  const fragmentName = `f${++ctx.fragmentCounter}`;
  ctx.fragments.push(`fragment ${fragmentName} on ${type.name}{${selected.join(',')}}`);

  return `...${fragmentName}`;
}

function addMemberFragment(name: string, printedSelection: string, ctx: Context): string {
  const typeName = name.slice('on_'.length);
  if (!typeName) throw new Error(`Invalid fragment type in field: ${name}`);

  const fragmentName = `f${++ctx.fragmentCounter}`;
  ctx.fragments.push(`fragment ${fragmentName} on ${typeName}${printedSelection}`);

  return `...${fragmentName}`;
}

function printAliases(aliases: Request | undefined, type: LinkedType, path: string, ctx: Context): string[] {
  if (!aliases) return [];
  if (typeof aliases !== 'object' || Array.isArray(aliases)) throw new Error('`__alias` should be an object');

  return Object.entries(aliases)
    .filter(([, aliasRequest]) => aliasRequest)
    .map(([aliasName, aliasRequest]) => printAlias(aliasName, aliasRequest, type, path, ctx));
}

function printAlias(aliasName: string, aliasRequest: Request, type: LinkedType, path: string, ctx: Context): string {
  const selected =
    typeof aliasRequest === 'object' && !Array.isArray(aliasRequest)
      ? Object.entries(aliasRequest).filter(([, request]) => request)
      : [];
  if (selected.length !== 1) throw new Error(`Alias \`${aliasName}\` should select exactly one field`);

  const [[fieldName, request]] = selected;
  return `${aliasName}:${fieldName}${printRequest(request, getChildPosition(type, fieldName, path), ctx)}`;
}

/** Turns a request object into GraphQL text and variables. Every argument becomes a variable. */
export function generateGraphqlOperation(
  operation: 'query' | 'mutation' | 'subscription',
  root: LinkedType,
  fields: Fields,
  options?: ParseRequestOptions,
): GraphqlOperation {
  const ctx: Context = { options, variableDefinitions: [], variables: {}, fragmentCounter: 0, fragments: [] };
  const selection = printRequest(fields, { type: root, path: '' }, ctx);
  const variables = ctx.variableDefinitions.length > 0 ? `(${ctx.variableDefinitions.join(',')})` : '';

  return {
    query: [`${operation} ${fields.__name || ''}${variables}${selection}`, ...ctx.fragments].join(','),
    variables: ctx.variables,
  };
}
