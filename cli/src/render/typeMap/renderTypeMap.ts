import {
  GraphQLSchema,
  isEnumType,
  isInputObjectType,
  isInterfaceType,
  isObjectType,
  isScalarType,
  isUnionType,
} from 'graphql';
import mapValues from 'lodash/mapValues';

import { excludedTypes } from '../common/excludedTypes';
import { RenderContext } from '../common/RenderContext';
import { objectType } from './objectType';
import type { ArgMap, CompressedField, CompressedTypeMap, Field, TypeMap } from './types';
import { unionType } from './unionType';

export function renderTypeMap(schema: GraphQLSchema, ctx: RenderContext) {
  const result: TypeMap<string> = {
    scalars: [],
    types: {},
  };

  for (const type of Object.values(schema.getTypeMap())) {
    if (excludedTypes.includes(type.name)) continue;

    if (isObjectType(type) || isInterfaceType(type) || isInputObjectType(type)) {
      result.types[type.name] = objectType(type, ctx);
    } else if (isUnionType(type)) {
      result.types[type.name] = unionType(type, ctx);
    } else if (isScalarType(type) || isEnumType(type)) {
      result.scalars.push(type.name);
      result.types[type.name] = {};
    }
  }

  // change names of query, mutation on schemas that chose different names (hasura)
  const q = schema.getQueryType();
  if (q?.name && q?.name !== 'Query') {
    delete result.types[q.name];
    result.types.Query = objectType(q, ctx);
  }

  const m = schema.getMutationType();
  if (m?.name && m.name !== 'Mutation') {
    delete result.types[m.name];
    result.types.Mutation = objectType(m, ctx);
  }

  const s = schema.getSubscriptionType();
  if (s?.name && s.name !== 'Subscription') {
    delete result.types[s.name];
    result.types.Subscription = objectType(s, ctx);
  }

  ctx.addCodeBlock(JSON.stringify(replaceTypeNamesWithIndexes(result), null, 4));
}

/** Shortens the map that ships with every client: `[typeIndex, args]` per field, with type names stored once. */
export function replaceTypeNamesWithIndexes({ scalars, types }: TypeMap<string>): CompressedTypeMap<number> {
  const indexes = new Map(Object.keys(types).map((name, index) => [name, index]));
  const getIndex = (name: string) => indexes.get(name) ?? -1;

  const compressArgs = (args: ArgMap<string>) =>
    mapValues(args, (arg): [number, string] | [number] => {
      const [typeName, typing] = arg as [string, string?];
      return typing ? [getIndex(typeName), typing] : [getIndex(typeName)];
    });
  const compressField = ({ type, args }: Field<string>): CompressedField<number> =>
    args ? [getIndex(type), compressArgs(args)] : [getIndex(type)];

  return {
    scalars: scalars.map(getIndex),
    types: mapValues(types, (fields) => mapValues(fields ?? {}, (field) => compressField(field as Field<string>))),
  };
}
