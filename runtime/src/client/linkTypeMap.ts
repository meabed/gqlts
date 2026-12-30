import type { ArgMap, CompressedTypeMap, LinkedArgMap, LinkedType, LinkedTypeMap } from '../types.js';

/**
 * Expands the compressed type map of a generated client: type indexes become references to the linked types.
 * It runs once when a generated client is imported, so it stays linear in the size of the schema.
 */
export function linkTypeMap({ scalars, types }: CompressedTypeMap<number>): LinkedTypeMap {
  const scalarIndexes = new Set(scalars);
  const linkedTypes = Object.keys(types).map((name): LinkedType => ({ name, scalar: [], fields: {} }));
  const linkedTypeMap: LinkedTypeMap = {};

  for (const linkedType of linkedTypes) {
    const { name, scalar = [], fields = {} } = linkedType;
    const compressedFields = types[name] ?? {};
    linkedTypeMap[name] = linkedType;

    for (const fieldName of Object.keys(compressedFields)) {
      const field = compressedFields[fieldName];
      if (!field) continue;

      const [typeIndex, args] = field;
      if (scalarIndexes.has(typeIndex)) scalar.push(fieldName);
      fields[fieldName] = { type: linkedTypes[typeIndex], args: linkArgs(args, linkedTypes) };
    }
  }

  return linkedTypeMap;
}

function linkArgs(args: ArgMap | undefined, linkedTypes: LinkedType[]): LinkedArgMap {
  const linkedArgs: LinkedArgMap = {};

  for (const argName in args) {
    const arg = args[argName];
    if (!arg) continue;

    // The type string is left out when it equals the type name.
    const [typeIndex, typing] = arg;
    const type = linkedTypes[typeIndex];
    linkedArgs[argName] = [type, typing || type.name];
  }

  return linkedArgs;
}
