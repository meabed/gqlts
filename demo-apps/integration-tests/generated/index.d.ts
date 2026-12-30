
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
    import {QueryRequest,Query,SubscriptionRequest,Subscription} from './schema.js'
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
        query<R extends QueryRequest>(
            request: R & { __name?: string },
            config?: RC,
        ): Promise<GraphqlResponse<FieldsSelection<Query, R>>>
        
        /** Starts a subscription when you call `.subscribe()` on the result. */
        subscription<R extends SubscriptionRequest>(
            request: R & { __name?: string },
        ): Observable<GraphqlResponse<FieldsSelection<Subscription, R>>>
        
    }
    


        /** The response type of a query request. */
        export type QueryResult<fields extends QueryRequest> = GraphqlResponse<FieldsSelection<Query, fields>>

        /** Returns the query text and variables without sending them, for use with another GraphQL client. */
        export declare const generateQueryOp: (fields: QueryRequest & { __name?: string }) => GraphqlOperation
        /** The response type of a subscription request. */
        export type SubscriptionResult<fields extends SubscriptionRequest> = GraphqlResponse<FieldsSelection<Subscription, fields>>

        /** Returns the subscription text and variables without sending them, for use with another GraphQL client. */
        export declare const generateSubscriptionOp: (fields: SubscriptionRequest & { __name?: string }) => GraphqlOperation

export declare const enumSomeEnum: {
  readonly X: 'X',
  readonly Y: 'Y',
  readonly Z: 'Z'
}

export declare const enumSomeEnum2: {
  readonly hello: 'hello',
  readonly world: 'world'
}
