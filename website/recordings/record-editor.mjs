// Records public/editor.mp4, its poster and public/banner.jpg: Monaco with the real generated types, typed by Playwright.
// Usage: bun run buildall (repo root), then in this folder: npm install && npx playwright install chromium && npm run record
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { chromium } from 'playwright';

const here = import.meta.dirname;
const repo = join(here, '../..');
const work = mkdtempSync(join(tmpdir(), 'gqlts-recording-'));
const monaco = join(here, 'node_modules/monaco-editor/min/vs');

execFileSync('node', [
  join(repo, 'cli/dist/cli.js'),
  '--schema',
  join(here, '../lib/countries.graphql'),
  '--output',
  join(work, 'generated'),
  '--esm',
  '--strict-selection',
]);

const types = {};
const addTypes = (dir, prefix) => {
  for (const entry of readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.ts')) continue;
    const path = join(entry.parentPath, entry.name);
    types[prefix + path.slice(dir.length)] = readFileSync(path, 'utf8');
  }
};
addTypes(join(work, 'generated'), 'generated');
addTypes(join(repo, 'runtime/dist'), 'runtime');

const mime = { '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.html': 'text/html' };
const server = createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/types.json') return res.end(JSON.stringify(types));
  try {
    const body = readFileSync(path === '/' ? join(here, 'editor.html') : join(monaco, path.replace(/^\/vs/, '')));
    res.setHeader('content-type', mime[path === '/' ? '.html' : extname(path)] ?? 'application/octet-stream');
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0, '127.0.0.1');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 720 } });
page.setDefaultTimeout(5000);
page.on('pageerror', (error) => console.error(error.message));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction('window.ready');

const frames = [];
const cdp = await page.context().newCDPSession(page);
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  frames.push({ data, time: metadata.timestamp });
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});

const pause = (ms) => page.waitForTimeout(ms);
const caption = (text) => page.evaluate((value) => (document.getElementById('caption').textContent = value), text);
const type = (text) => page.keyboard.type(text, { delay: 48 });
// Closes brackets after the cursor, as editors do, so the only error on screen is the one on purpose.
const close = (text) =>
  page.evaluate((value) => {
    const at = window.editor.getPosition();
    window.editor.executeEdits('close', [
      {
        range: {
          startLineNumber: at.lineNumber,
          startColumn: at.column,
          endLineNumber: at.lineNumber,
          endColumn: at.column,
        },
        text: value,
      },
    ]);
    window.editor.setPosition(at);
  }, text);
const suggestions = () => page.waitForSelector('.suggest-widget.visible .monaco-list-row');
const accept = async (label) => {
  await suggestions();
  await pause(900);
  const focused = await page.locator('.suggest-widget .monaco-list-row.focused .label-name').first().textContent();
  if (focused !== label) throw new Error(`Expected the suggestion ${label}, got ${focused}`);
  await page.keyboard.press('Tab');
};
const expectProblems = async (pattern) => {
  const problems = await page.evaluate('problems()');
  if (pattern ? !problems.some((problem) => pattern.test(problem)) : problems.length)
    throw new Error(`Unexpected problems: ${JSON.stringify(problems)}`);
};

await caption('Fields and arguments complete from your schema');
await cdp.send('Page.startScreencast', { format: 'png' });
await pause(700);
await type('const { data } = await client.query({');
await close('\n});');
await type('\n  coun');
await suggestions();
await pause(500);
await page.keyboard.press('ArrowDown');
await accept('country');
await type(": [{ code: 'JP' }, {");
await close('\n  }],');
await type('\n  na');
await accept('name');
await type(': true,\nem');
await accept('emoji');
await type(': true,\n');

await caption('A field the schema does not have is an error, before anything runs');
await type('captial: true,');
await page.keyboard.press('Escape');
await expectProblems(/captial|never/);
await pause(900);
const typo = await page
  .locator('.view-line span', { hasText: /^captial$/ })
  .last()
  .boundingBox();
await page.mouse.move(typo.x + 40, typo.y + 18, { steps: 12 });
await page.waitForSelector('.monaco-hover:not(.hidden)');
await pause(2600);
await page.mouse.move(5, 5);
for (let i = 0; i < 14; i++) await page.keyboard.press('Backspace', { delay: 22 });
await type('cap');
await accept('capital');
await type(': true,');
await page.evaluate('editor.setPosition(editor.getModel().getFullModelRange().getEndPosition())');
await type('\n\n');
await expectProblems();

await caption('The result has the fields you selected, and nothing else');
await type('data?.country?.');
await suggestions();
await pause(2400);
await type('cap');
await accept('capital');
await type(';');
await page.waitForFunction("!document.querySelector('.squiggly-error')");
await expectProblems();
await pause(1800);
await cdp.send('Page.stopScreencast');

const end = frames.at(-1).time + 1.2;
const list = frames.map(({ data, time }, index) => {
  const file = join(work, `${String(index).padStart(5, '0')}.png`);
  writeFileSync(file, Buffer.from(data, 'base64'));
  return `file '${file}'\nduration ${((frames[index + 1]?.time ?? end) - time).toFixed(4)}`;
});
writeFileSync(
  join(work, 'frames.txt'),
  `${list.join('\n')}\nfile '${join(work, `${String(frames.length - 1).padStart(5, '0')}.png`)}'\n`,
);
const out = join(here, '../public');
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args]);
ffmpeg(
  '-f',
  'concat',
  '-safe',
  '0',
  '-i',
  join(work, 'frames.txt'),
  '-vf',
  'fps=30,format=yuv420p',
  '-c:v',
  'libx264',
  '-preset',
  'veryslow',
  '-crf',
  '24',
  '-movflags',
  '+faststart',
  join(out, 'editor.mp4'),
);
ffmpeg(
  '-sseof',
  '-0.2',
  '-i',
  join(out, 'editor.mp4'),
  '-frames:v',
  '1',
  '-q:v',
  '3',
  '-update',
  '1',
  join(out, 'editor-poster.jpg'),
);
console.log(`${frames.length} frames, ${(end - frames[0].time).toFixed(1)} s`);

// The README banner, also the social preview.
const banner = await browser.newPage({ viewport: { width: 1280, height: 640 } });
await banner.goto(pathToFileURL(join(here, 'banner.html')).href);
await banner.screenshot({ path: join(out, 'banner.jpg'), quality: 92 });

await browser.close();
server.close();
