import type { LinkedField, LinkedType } from '../types.js';

// A generated client's types never change, so the members of each interface and union are collected once.
const memberTypes = new WeakMap<LinkedType, LinkedType[]>();

/** The types behind the `on_TypeName` fields of an interface or union. */
function getMemberTypes(type: LinkedType): LinkedType[] {
  let members = memberTypes.get(type);
  if (!members) {
    members = Object.entries(type.fields ?? {}).flatMap(([name, field]) =>
      field && name.startsWith('on_') ? [field.type] : [],
    );
    memberTypes.set(type, members);
  }
  return members;
}

/** Finds a field on a type or on one of its member types; the last member that declares it wins. */
export function findField(type: LinkedType, name: string): LinkedField {
  if (!type.fields) throw new Error(`type \`${type.name}\` does not have fields`);

  let field = type.fields[name];
  for (const member of getMemberTypes(type)) {
    field = member.fields?.[name] ?? field;
  }

  if (!field) throw new Error(`type \`${type.name}\` does not have a field \`${name}\``);
  return field;
}
