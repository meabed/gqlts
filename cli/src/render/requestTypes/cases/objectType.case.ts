export interface InterfaceRequest {
  /** @deprecated No longer supported */
  noArgs?: boolean | number
  /**
   * single line description
   * @deprecated No longer supported
   */
  other?: boolean | number
  on_Object?: ObjectRequest
  __typename?: boolean | number
  /** Selects every scalar field of this type. */
  __scalar?: boolean | number
  /** Selects fields under other names: `{ newName: { field: true } }`. */
  __alias?: {
    [alias: string]: InterfaceRequest
  }
}

/** single line description */
export interface ObjectRequest {
  /**
   * single line description
   * @deprecated No longer supported
   */
  noArgs?: boolean | number
  other?: boolean | number
  optionalArg?: [{ optional?: Scalars['String'] | null }] | boolean | number
  requiredArg?: [
    {
      /** single line description */
      required: Scalars['String']
    },
  ]
  optionalArgObj?:
    | [{ optional?: Scalars['String'] | null }, InterfaceRequest]
    | InterfaceRequest
  requiredArgObj?: [
    {
      /** single line description */
      required: Enum
    },
    InterfaceRequest,
  ]
  argTypes?: [
    {
      /**
       * multiline
       * description
       */
      value: Scalars['Int']
      /** single line description */
      maybeValue?: Scalars['Int'] | null
      valueList: Scalars['Int'][]
      maybeValueList: (Scalars['Int'] | null)[]
      valueMaybeList?: Scalars['Int'][] | null
      maybeValueMaybeList?: (Scalars['Int'] | null)[] | null
      nested: Scalars['Int'][][][]
      maybeNested?: (((Scalars['Int'] | null)[] | null)[] | null)[] | null
    },
  ]
  __typename?: boolean | number
  /** Selects every scalar field of this type. */
  __scalar?: boolean | number
  /** Selects fields under other names: `{ newName: { field: true } }`. */
  __alias?: {
    [alias: string]: ObjectRequest
  }
}

export interface InterfaceFieldRequest {
  field?: InterfaceRequest
  __typename?: boolean | number
  /** Selects every scalar field of this type. */
  __scalar?: boolean | number
  /** Selects fields under other names: `{ newName: { field: true } }`. */
  __alias?: {
    [alias: string]: InterfaceFieldRequest
  }
}
