
    import type {
      FieldsSelection,
      GraphqlOperation as RuntimeGraphqlOperation,
      ClientOptions as RuntimeClientOptions,
      ClientRequestConfig as RuntimeClientRequestConfig,
      Observable as RuntimeObservable,
    } from '@gqlts/runtime'
    import type { Client as RuntimeWSClient } from "graphql-ws"
    import type { AxiosInstance as RuntimeAxiosInstance } from 'axios'
    export * from './schema.js'
    import {query_rootRequest,query_root,mutation_rootRequest,mutation_root,subscription_rootRequest,subscription_root} from './schema.js'
    export type { FieldsSelection } from '@gqlts/runtime'
    export interface GraphqlOperation extends RuntimeGraphqlOperation {}
    export interface ClientOptions extends RuntimeClientOptions {}
    export interface ClientRequestConfig<D = any> extends RuntimeClientRequestConfig<D> {}
    export interface Observable<T> extends RuntimeObservable<T> {}
    export interface WSClient extends RuntimeWSClient {}
    export interface AxiosInstance extends RuntimeAxiosInstance {}
    /** Creates a client for this schema. */
    export declare const createClient:(options?: ClientOptions) => Client
    /** Selects every scalar field of a type: `{ user: { ...everything } }`. The same as `__scalar: true`. */
    export declare const everything: { __scalar: boolean }
    /** The Gqlts version that generated this client. */
    export declare const version: string
  


    export type Head<T extends unknown | unknown[]> = T extends [infer H, ...unknown[]] ? H : never
    export interface GraphQLError {
        message: string
        code?: string
        locations?: {
            line: number
            column: number
        }[]
        path?: (string | number)[]
        extensions?: {
          [key: string]: unknown
        }
        [key: string]: unknown
    }

    export interface Extensions {
        [key: string]: unknown
    }

    export interface GraphqlResponse<D = any, E = GraphQLError[], X = Extensions> {
      data?: D;
      errors?: E;
      extensions?: X;
    }

    export interface Client<FI =AxiosInstance, RC =ClientRequestConfig> {
        wsClient?: WSClient
        fetcherInstance?: FI | undefined
        fetcherMethod: (operation: GraphqlOperation | GraphqlOperation[], config?: RC) => Promise<any>
        
        /** Sends a query and resolves with `data` and `errors`. `data` has the type of the selected fields. */
        query<R extends query_rootRequest>(
            request: R & { __name?: string },
            config?: RC,
        ): Promise<GraphqlResponse<FieldsSelection<query_root, R>>>
        
        /** Sends a mutation and resolves with `data` and `errors`. `data` has the type of the selected fields. */
        mutation<R extends mutation_rootRequest>(
            request: R & { __name?: string },
            config?: RC,
        ): Promise<GraphqlResponse<FieldsSelection<mutation_root, R>>>
        
        /** Starts a subscription when you call `.subscribe()` on the result. */
        subscription<R extends subscription_rootRequest>(
            request: R & { __name?: string },
        ): Observable<GraphqlResponse<FieldsSelection<subscription_root, R>>>
        
    }
    


        /** The response type of a query request. */
        export type QueryResult<fields extends query_rootRequest> = GraphqlResponse<FieldsSelection<query_root, fields>>

        /** Returns the query text and variables without sending them, for use with another GraphQL client. */
        export declare const generateQueryOp: (fields: query_rootRequest & { __name?: string }) => GraphqlOperation
        /** The response type of a mutation request. */
        export type MutationResult<fields extends mutation_rootRequest> = GraphqlResponse<FieldsSelection<mutation_root, fields>>

        /** Returns the mutation text and variables without sending them, for use with another GraphQL client. */
        export declare const generateMutationOp: (fields: mutation_rootRequest & { __name?: string }) => GraphqlOperation
        /** The response type of a subscription request. */
        export type SubscriptionResult<fields extends subscription_rootRequest> = GraphqlResponse<FieldsSelection<subscription_root, fields>>

        /** Returns the subscription text and variables without sending them, for use with another GraphQL client. */
        export declare const generateSubscriptionOp: (fields: subscription_rootRequest & { __name?: string }) => GraphqlOperation

export declare const enumcursorOrdering: {
  readonly ASC: 'ASC',
  readonly DESC: 'DESC'
}

export declare const enummessageConstraint: {
  readonly message_pkey: 'message_pkey'
}

export declare const enummessageSelectColumn: {
  readonly id: 'id',
  readonly text: 'text',
  readonly timestamp: 'timestamp',
  readonly username: 'username'
}

export declare const enummessageUpdateColumn: {
  readonly id: 'id',
  readonly text: 'text',
  readonly timestamp: 'timestamp',
  readonly username: 'username'
}

export declare const enumorderBy: {
  readonly asc: 'asc',
  readonly asc_nulls_first: 'asc_nulls_first',
  readonly asc_nulls_last: 'asc_nulls_last',
  readonly desc: 'desc',
  readonly desc_nulls_first: 'desc_nulls_first',
  readonly desc_nulls_last: 'desc_nulls_last'
}

export declare const enumuserConstraint: {
  readonly user_pkey: 'user_pkey',
  readonly user_username_key: 'user_username_key'
}

export declare const enumuserOnlineSelectColumn: {
  readonly id: 'id',
  readonly last_seen: 'last_seen',
  readonly last_typed: 'last_typed',
  readonly username: 'username'
}

export declare const enumuserSelectColumn: {
  readonly id: 'id',
  readonly last_seen: 'last_seen',
  readonly last_typed: 'last_typed',
  readonly username: 'username'
}

export declare const enumuserTypingSelectColumn: {
  readonly id: 'id',
  readonly last_seen: 'last_seen',
  readonly last_typed: 'last_typed',
  readonly username: 'username'
}

export declare const enumuserUpdateColumn: {
  readonly id: 'id',
  readonly last_seen: 'last_seen',
  readonly last_typed: 'last_typed',
  readonly username: 'username'
}
