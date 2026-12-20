import SchemaBuilder from '@pothos/core';
import { GraphQLBigInt, GraphQLDateTime, GraphQLTime, GraphQLUUID } from 'graphql-scalars';

import type { IGraphQLContext } from './graphql/graphql-context';

// Fields are non-null unless they opt in with `nullable: true`, as in the published schema.
export const builder = new SchemaBuilder<{
  Context: IGraphQLContext;
  DefaultFieldNullability: false;
  // Input/Output follow each graphql-scalars parser and serializer.
  Scalars: {
    BigInt: { Input: bigint | number; Output: bigint | number | string };
    DateTime: { Input: Date; Output: Date | number | string };
    File: { Input: File; Output: never };
    Time: { Input: Date; Output: Date | string };
    UUID: { Input: string; Output: string };
  };
}>({ defaultFieldNullability: false });

builder.addScalarType('BigInt', GraphQLBigInt);
builder.addScalarType('DateTime', GraphQLDateTime);
builder.addScalarType('Time', GraphQLTime);
builder.addScalarType('UUID', GraphQLUUID);
// graphql-yoga's multipart parser puts the uploaded File in the variables.
builder.scalarType('File', {
  description: 'The `File` scalar type represents a file upload.',
  serialize: () => {
    throw new Error('File can only be used as an input type');
  },
});

builder.queryType({});
builder.mutationType({});
builder.subscriptionType({});
