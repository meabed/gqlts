// Adds the files that agents and crawlers read to the exported site: a Markdown copy of each page, llms.txt (llmstxt.org),
// llms-full.txt, the skill with its discovery index (agentskills.io), robots.txt and sitemap.xml.
import { createHash } from 'node:crypto';
import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = join(import.meta.dirname, '..');
const site = 'https://gqlts.vercel.app';

const write = (path, content) => {
  const file = join(root, 'out', path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
};

const parseFrontmatter = (source) => {
  const [, head, body] = source.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const read = (key) => head.match(new RegExp(`^${key}: *(.+)$`, 'm'))?.[1].replace(/^'(.*)'$/, '$1');
  return { title: read('title'), description: read('description'), name: read('name'), body };
};

/** MDX to Markdown. Code blocks stay as they are; outside them, imports and component tags go. */
const toMarkdown = (mdx) =>
  mdx
    .split(/(^ *```[\s\S]*?^ *```$)/m)
    .map((part, index) =>
      index % 2
        ? part.replace(/^( *```\w+) npm2yarn/, '$1')
        : part
            .replace(/^import .*$/gm, '')
            .replace(/<Cards\.Card title='([^']+)' href='([^']+)'[^>]*\/>/g, '- [$1]($2)')
            .replace(/^ *<\/?[A-Z][\w.]*[^>\n]*>|<\/[A-Z][\w.]*>$/gm, ''),
    )
    .join('')
    .replace(
      /\]\(\/([\w/-]+)(#[\w-]+)?\)/g,
      (_, path, hash = '') => `](${site}/${path}${path === 'playground' ? '' : '.md'}${hash})`,
    )
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const order = ['quick-start', 'usage/', 'generate/', 'examples', 'features', 'comparisons/', 'development'];
const rank = (path) => order.findIndex((prefix) => path.startsWith(prefix));
const all = globSync('**/*.mdx', { cwd: join(root, 'content') }).map((file) => ({
  path: file.replaceAll('\\', '/').replace(/\.mdx$/, ''),
  ...parseFrontmatter(readFileSync(join(root, 'content', file), 'utf8')),
}));
// The home page and the playground are interactive; their content is in llms.txt and the docs.
const pages = all
  .filter(({ path }) => rank(path) >= 0 || path === 'agents')
  .sort((a, b) => rank(a.path) - rank(b.path) || a.path.localeCompare(b.path));

for (const page of pages) {
  if (!page.description) throw new Error(`content/${page.path}.mdx needs a description: llms.txt lists it.`);
  page.markdown = toMarkdown(page.body);
  write(`${page.path}.md`, `> All pages: ${site}/llms.txt\n\n${page.markdown}\n`);
}

const list = (prefix) =>
  pages
    .filter(({ path }) => prefix.some((item) => path.startsWith(item)))
    .map(({ path, title, description }) => `- [${title}](${site}/${path}.md): ${description}`)
    .join('\n');
const summary = `# Gqlts

> Generates a typed GraphQL client from a schema. Requests are TypeScript objects, and the response type has exactly the selected fields.

The generator is \`@gqlts/cli\` (command \`gqlts\`), and generated clients import \`@gqlts/runtime\`. A field with arguments takes a pair: \`country: [{ code: 'CA' }, { name: true }]\`. Generate with \`--strict-selection\` so that a wrong field name fails the type check.

## Start

${list(['quick-start', 'agents'])}
- [Skill](${site}/.well-known/agent-skills/gqlts/SKILL.md): Short working instructions for a coding agent.

## Write requests

${list(['usage/'])}

## Generate clients

${list(['generate/'])}

## Optional

${list(['examples', 'features', 'comparisons/', 'development'])}
- [All pages in one file](${site}/llms-full.txt)
`;
write('llms.txt', summary);
write('index.md', summary);
write(
  'llms-full.txt',
  `${pages.map(({ path, markdown }) => `<!-- ${site}/${path} -->\n\n${markdown}`).join('\n\n---\n\n')}\n`,
);

const skill = readFileSync(join(root, '../skills/gqlts/SKILL.md'), 'utf8');
const { name, description } = parseFrontmatter(skill);
const skillPath = `.well-known/agent-skills/${name}/SKILL.md`;
write(skillPath, skill);
write(
  '.well-known/agent-skills/index.json',
  JSON.stringify(
    {
      $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
      skills: [
        {
          name,
          type: 'skill-md',
          description,
          url: `/${skillPath}`,
          digest: `sha256:${createHash('sha256').update(skill).digest('hex')}`,
        },
      ],
    },
    null,
    2,
  ),
);

const urls = all.map(({ path }) => `  <url><loc>${site}/${path === 'index' ? '' : path}</loc></url>`).join('\n');
write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);
console.log(`Agent files: ${pages.length} Markdown pages, llms.txt, llms-full.txt, 1 skill`);
