// SRC is the response type, DST is the request that selects from it.
// These types run for every query in an app, so each step resolves only the branch and the keys it needs.

type Scalar = string | number | Date | boolean | null | undefined;
type MetaFields = '__alias' | '__isUnion' | '__scalar' | '__name';
type Nil = undefined | null;

/** The response type of a request: the selected fields of `SRC`, recursively. */
export type FieldsSelection<SRC, DST> = DST extends Nil
  ? never
  : SRC extends Nil
    ? never
    : DST extends readonly [any, infer FIELDS]
      ? FieldsSelection<SRC, FIELDS>
      : DST extends false | 0
        ? never
        : SRC extends Scalar
          ? SRC
          : SRC extends (infer ITEM)[]
            ? FieldsSelection<ITEM, DST>[]
            : SRC extends { __isUnion?: any }
              ? Omit<SRC, MetaFields>
              : DST extends { __scalar?: any }
                ? ScalarFields<SRC, DST>
                : DST extends {}
                  ? ObjectSelection<SRC, DST>
                  : never;

type ObjectSelection<SRC, DST> = DST extends { __alias?: infer ALIASES }
  ? PickedFields<SRC, DST> & AliasedFields<SRC, ALIASES>
  : PickedFields<SRC, DST>;

/** Maps over `Pick` so that optional fields stay optional. */
type PickedFields<SRC, DST> = {
  [Key in keyof Pick<SRC, Exclude<keyof DST, MetaFields> & keyof SRC>]: Key extends keyof DST
    ? FieldsSelection<NonNullable<SRC[Key]>, NonNullable<DST[Key]>>
    : never;
};

type AliasedFields<SRC, ALIASES> =
  ALIASES extends Record<keyof any, any> ? { [Alias in keyof ALIASES]: AliasedField<SRC, ALIASES[Alias]> } : {};

type AliasedField<SRC, ALIAS> = {
  [Key in keyof ALIAS & keyof SRC]: FieldsSelection<NonNullable<SRC[Key]>, NonNullable<ALIAS[Key]>>;
}[keyof ALIAS & keyof SRC];

/**
 * Three requests match an optional `__scalar`:
 * - one that sets it: every scalar field is there;
 * - fields chosen at run time (`Record<string, 1>`): typed the same, as their names are not known;
 * - a whole request type such as `QueryRequest`, as in a mock of `client.query`: any field may be missing.
 */
type ScalarFields<SRC, DST> = string extends keyof DST
  ? ScalarSelection<SRC, DST>
  : DST extends { __scalar: any }
    ? ScalarSelection<SRC, DST>
    : Partial<ScalarSelection<SRC, DST>>;

/** `__scalar` selects every scalar field, next to the fields that are selected by name. */
type ScalarSelection<SRC, DST> = {
  [Key in keyof Pick<SRC, ScalarSelectionKeys<SRC, DST>>]: Key extends keyof DST
    ? FieldsSelection<SRC[Key], DST[Key]>
    : SRC[Key];
};

type ScalarSelectionKeys<SRC, DST> = {
  [Key in keyof SRC]: SRC[Key] extends Nil
    ? never
    : Key extends MetaFields
      ? never
      : SRC[Key] extends Scalar
        ? Key
        : Key extends keyof DST
          ? Key
          : never;
}[keyof SRC];

type SelectionLeaf = boolean | number | string | null | undefined;

/** The object part of a request type, whether the field takes arguments (`[args, fields]`) or not. */
type RequestFields<REQ> = REQ extends SelectionLeaf
  ? never
  : REQ extends readonly unknown[]
    ? REQ extends readonly [any, (infer FIELDS)?]
      ? Exclude<FIELDS, SelectionLeaf>
      : never
    : REQ;

/**
 * Types every field of `R` that `REQ` does not declare as `never`, and everything else as `unknown`; used as `R & ...`.
 * Generic inference (`R extends QueryRequest`) skips excess-property checks, so unknown fields pass without it.
 */
export type StrictSelection<REQ, R> = R extends SelectionLeaf
  ? unknown
  : R extends readonly [any, infer FIELDS]
    ? readonly [unknown, StrictSelection<RequestFields<REQ>, FIELDS>]
    : R extends readonly unknown[]
      ? unknown
      : // Fields chosen at run time (`Record<string, 1>`) have no known keys to check.
        string extends keyof R
        ? unknown
        : StrictFields<RequestFields<REQ>, R>;

type StrictFields<FIELDS, R> = {
  [K in keyof R]: K extends keyof FIELDS
    ? StrictSelection<FIELDS[K], R[K]>
    : K extends '__name' | '__alias'
      ? unknown
      : never;
};
