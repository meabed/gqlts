/** Thrown with `throwOnErrors` when a response has errors; `errors` holds them all. */
export class ClientError extends Error {
  public readonly errors?: readonly Error[];

  constructor(errors?: readonly Error[]) {
    const message = errors?.[0]?.message || 'GraphQL Error';
    super(errors ? `${message}\n${errors.map((error) => JSON.stringify(error, null, 2)).join('\n')}` : message);

    this.name = 'ClientError';
    this.errors = errors;
  }
}
