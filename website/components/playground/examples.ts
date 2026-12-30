import type { Project } from './project';

export const COUNTRIES = 'https://countries.trevorblades.com';

const BLOG = `type Query {
  "The signed-in account"
  viewer: User
  user(id: ID!): User
  feed(first: Int = 3, status: Status): [Entry!]!
}

type Mutation {
  publish(input: PublishInput!): Post!
}

type Subscription {
  "A new comment on a post"
  commentAdded(postId: ID!): Comment!
}

enum Status {
  DRAFT
  PUBLISHED
}

scalar DateTime

input PublishInput {
  title: String!
  status: Status = PUBLISHED
}

type User {
  id: ID!
  name: String!
  email: String!
  posts(first: Int): [Post!]!
}

type Post {
  id: ID!
  title: String!
  status: Status!
  author: User!
  createdAt: DateTime!
}

type Photo {
  id: ID!
  url: String!
}

type Comment {
  id: ID!
  text: String!
  author: User!
}

"A post or a photo"
union Entry = Post | Photo
`;

type Example = Project & { title: string; code: string };

export const EXAMPLES: Example[] = [
  {
    title: 'A first query',
    endpoint: COUNTRIES,
    code: `import { createClient } from './generated';

const client = createClient();

// Add a field, or misspell one: the types follow the schema.
const { data } = await client.query({
  country: [{ code: 'JP' }, {
    name: true,
    capital: true,
    languages: { name: true },
  }],
});

console.log(data?.country?.capital);
`,
  },
  {
    title: 'Lists and filters',
    endpoint: COUNTRIES,
    code: `import { createClient } from './generated';

const client = createClient();

const { data } = await client.query({
  countries: [{ filter: { continent: { eq: 'SA' } } }, {
    name: true,
    emoji: true,
    currencies: true,
  }],
});

for (const { emoji, name, currencies } of data?.countries ?? []) {
  console.log(emoji, name, currencies.join(', '));
}
`,
  },
  {
    title: 'Aliases and all scalars',
    endpoint: COUNTRIES,
    code: `import { createClient } from './generated';

const client = createClient();

// The same field twice, each under its own typed name.
const { data } = await client.query({
  __name: 'TwoCountries',
  __alias: {
    home: { country: [{ code: 'CA' }, { __scalar: true, awsRegion: false }] },
    away: { country: [{ code: 'JP' }, { name: true, emoji: true }] },
  },
});

console.log(data?.home?.phone, data?.away?.emoji);
`,
  },
  {
    title: 'Batching',
    sdl: BLOG,
    code: `import { createClient } from './generated';

const client = createClient({ batch: true });

// Three calls from different places, one HTTP request.
const [first, second, viewer] = await Promise.all([
  client.query({ user: [{ id: '1' }, { name: true }] }),
  client.query({ user: [{ id: '2' }, { name: true }] }),
  client.query({ viewer: { email: true } }),
]);

console.log(first.data?.user?.name, second.data?.user?.name, viewer.data?.viewer?.email);
`,
  },
  {
    title: 'Unions and type guards',
    sdl: BLOG,
    code: `import { createClient, isPost } from './generated';

const client = createClient();

const { data } = await client.query({
  feed: [{ first: 4 }, {
    __typename: true,
    on_Post: { title: true, author: { name: true } },
    on_Photo: { url: true },
  }],
});

for (const entry of data?.feed ?? []) {
  // The guard narrows the entry to the fields you selected on Post.
  if (isPost(entry)) console.log(entry.title, 'by', entry.author.name);
  else console.log(entry.url);
}
`,
  },
  {
    title: 'A mutation',
    sdl: BLOG,
    code: `import { createClient } from './generated';

const client = createClient();

const { data } = await client.mutation({
  publish: [{ input: { title: 'Hello', status: 'DRAFT' } }, {
    id: true,
    title: true,
    status: true,
    createdAt: true,
  }],
});

console.log(data?.publish);
`,
  },
  {
    title: 'A subscription',
    sdl: BLOG,
    code: `import { createClient } from './generated';

const client = createClient();

client
  .subscription({
    commentAdded: [{ postId: '7' }, { text: true, author: { name: true } }],
  })
  .subscribe({
    next: ({ data }) => console.log(data?.commentAdded.text),
  });
`,
  },
  {
    title: 'Use another GraphQL client',
    sdl: BLOG,
    code: `import { generateQueryOp, type QueryResult } from './generated';

// Plain { query, variables }, for Apollo, urql, or fetch.
const operation = generateQueryOp({
  viewer: { name: true, posts: [{ first: 2 }, { title: true }] },
});

console.log(operation.variables);

// The response type of a request, without sending it.
type Viewer = QueryResult<{ viewer: { name: true } }>;
const cached: Viewer = { data: { viewer: { name: 'Ada' } } };
console.log(cached.data?.viewer?.name);
`,
  },
];
