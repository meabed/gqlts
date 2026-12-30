const QUERIES = ['user { name }', 'user { avatarUrl }', 'notifications { id }'];

/** Three calls that share one HTTP request. */
export function BatchDiagram() {
  return (
    <figure className='batch'>
      <div className='batch-calls'>
        {QUERIES.map((query) => (
          <code key={query}>{query}</code>
        ))}
      </div>
      <svg viewBox='0 0 120 132' preserveAspectRatio='none' aria-hidden='true'>
        {[18, 66, 114].map((y) => (
          <g key={y}>
            <path d={`M0 ${y} C60 ${y} 60 66 120 66`} />
            <path className='batch-pulse' d={`M0 ${y} C60 ${y} 60 66 120 66`} pathLength={1} />
          </g>
        ))}
      </svg>
      <code className='batch-request'>1 × POST /graphql</code>
      <figcaption>Calls made in the same 40 ms window leave as one request, and each gets its own result.</figcaption>
    </figure>
  );
}
