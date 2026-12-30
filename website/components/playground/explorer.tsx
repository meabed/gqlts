import { getNamedType, type GraphQLField, type GraphQLSchema, isCompositeType, isEnumType, isUnionType } from 'graphql';
import { useMemo, useState } from 'react';

import type { OperationKind } from './starter-code';

type Field = GraphQLField<unknown, unknown>;
type Props = { schema: GraphQLSchema; onAdd: (kind: OperationKind, field: Field) => void };

// A large schema has thousands of fields; search finds the rest.
const LIMIT = 100;

/** The operations of the schema. Each one opens to show what it returns, and adds working code to the editor. */
export function Explorer({ schema, onAdd }: Props) {
  const [search, setSearch] = useState('');
  const groups = useMemo(() => {
    const roots = [
      ['query', schema.getQueryType()],
      ['mutation', schema.getMutationType()],
      ['subscription', schema.getSubscriptionType()],
    ] as const;
    return roots.map(([kind, type]) => ({ kind, fields: Object.values(type?.getFields() ?? {}) }));
  }, [schema]);

  const term = search.trim().toLowerCase();
  const shown = groups
    .map(({ kind, fields }) => ({
      kind,
      fields: fields.filter(({ name, type }) => `${name} ${type}`.toLowerCase().includes(term)),
    }))
    .filter(({ fields }) => fields.length);

  return (
    <div className='play-explorer'>
      <input
        type='search'
        placeholder='Search operations'
        aria-label='Search operations'
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {shown.map(({ kind, fields }) => (
        <section key={kind} aria-label={kind}>
          <h2>{kind}</h2>
          <ul>
            {fields.slice(0, LIMIT).map((field) => (
              <li key={field.name}>
                <details>
                  <summary title={field.description ?? undefined}>
                    <span>{field.name}</span>
                    <small>{String(field.type)}</small>
                  </summary>
                  <FieldDetails field={field} />
                </details>
                <button type='button' title={`Add ${field.name} to the code`} onClick={() => onAdd(kind, field)}>
                  <span aria-hidden='true'>+</span>
                  <span className='play-hidden'>Add {field.name} to the code</span>
                </button>
              </li>
            ))}
          </ul>
          {fields.length > LIMIT && <p>{fields.length - LIMIT} more. Search to find them.</p>}
        </section>
      ))}
      {!shown.length && <p>No operation matches.</p>}
    </div>
  );
}

function FieldDetails({ field }: { field: Field }) {
  const type = getNamedType(field.type);
  return (
    <div className='play-field'>
      {field.description && <p>{field.description}</p>}
      {field.args.length > 0 && (
        <>
          <h3>Arguments</h3>
          <Rows items={field.args} />
        </>
      )}
      <h3>{type.name}</h3>
      {isEnumType(type) && (
        <p>
          {type
            .getValues()
            .map(({ name }) => name)
            .join(', ')}
        </p>
      )}
      {isUnionType(type) && <p>One of {type.getTypes().join(', ')}</p>}
      {isCompositeType(type) && !isUnionType(type) && <Rows items={Object.values(type.getFields())} />}
    </div>
  );
}

function Rows({ items }: { items: readonly { name: string; type: unknown; description?: string | null }[] }) {
  return (
    <dl>
      {items.map(({ name, type, description }) => (
        <div key={name} title={description ?? undefined}>
          <dt>{name}</dt>
          <dd>{String(type)}</dd>
        </div>
      ))}
    </dl>
  );
}
