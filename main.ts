// VOID SALVAGE — main.ts
// Hand-in program for the make.fun "Make the best arcade game" bounty.
// Node 22 stdlib only. Copies game/ + screenshots/ into MAKEFUN_OUTPUT_DIR
// (default /output) and writes out/dossier.json in schema "makefun/dossier/v1".
// Refuses (exit 1, reason on stderr) when game/index.html is missing,
// screenshots/ is empty, there are more than 4 screenshots, or any
// screenshot is over 262144 bytes. Deterministic: two runs produce
// byte-identical output (sorted file order, no timestamps, no randomness).
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_SCREENSHOT_BYTES = 262144;
const MAX_SCREENSHOTS = 4;
const DOSSIER_TEXT_CAP = 163840;
const SCHEMA = 'makefun/dossier/v1';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function fail(reason: string): never {
  process.stderr.write('main.ts: ' + reason + '\n');
  process.exit(1);
}

function langFor(file: string): string {
  if (file.endsWith('.html')) return 'html';
  if (file.endsWith('.css')) return 'css';
  if (file.endsWith('.js')) return 'javascript';
  if (file.endsWith('.ts')) return 'typescript';
  if (file.endsWith('.json')) return 'json';
  if (file.endsWith('.md')) return 'markdown';
  return '';
}

// Walk a directory recursively, returning relative paths in sorted order.
function walk(dir: string, base: string): string[] {
  const out: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const e of entries) {
    const full = path.join(dir, e.name);
    const rel = path.relative(base, full);
    if (e.isDirectory()) out.push(...walk(full, base));
    else if (e.isFile()) out.push(rel);
  }
  return out;
}

function main(): void {
  const gameDir = path.join(ROOT, 'game');
  const shotsDir = path.join(ROOT, 'screenshots');

  if (!fs.existsSync(path.join(gameDir, 'index.html'))) {
    fail('game/index.html is missing');
  }
  if (!fs.existsSync(shotsDir) || !fs.statSync(shotsDir).isDirectory()) {
    fail('screenshots/ is missing');
  }
  const shotNames = fs.readdirSync(shotsDir)
    .filter((n) => fs.statSync(path.join(shotsDir, n)).isFile())
    .sort();
  if (shotNames.length === 0) fail('screenshots/ is empty');
  if (shotNames.length > MAX_SCREENSHOTS) {
    fail('too many screenshots: ' + shotNames.length + ' (max ' + MAX_SCREENSHOTS + ')');
  }
  const shots: { name: string; bytes: number; base64: string }[] = [];
  for (const name of shotNames) {
    const buf = fs.readFileSync(path.join(shotsDir, name));
    if (buf.length > MAX_SCREENSHOT_BYTES) {
      fail('screenshot ' + name + ' is ' + buf.length + ' bytes (max ' + MAX_SCREENSHOT_BYTES + ')');
    }
    shots.push({ name, bytes: buf.length, base64: buf.toString('base64') });
  }

  // Source files: the game code + this entrypoint. The vendored Three.js
  // build is listed separately and is NOT counted as source.
  const gameFiles = walk(gameDir, ROOT).filter((f) => !f.startsWith('game/vendor/'));
  const vendored = walk(gameDir, ROOT).filter((f) => f.startsWith('game/vendor/'));
  const sourcePaths = [...gameFiles, 'main.ts'].sort();

  let sourceBytes = 0;
  let sourceLines = 0;
  const sections: string[] = [];
  for (const rel of sourcePaths) {
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const bytes = Buffer.byteLength(text, 'utf8');
    const lines = text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
    sourceBytes += bytes;
    sourceLines += lines;
    sections.push(
      '### ' + rel + ' (' + lines + ' lines, ' + bytes + ' bytes)\n\n' +
      '```' + langFor(rel) + '\n' + text + (text.endsWith('\n') ? '' : '\n') + '```\n',
    );
  }

  const vendoredBytes = vendored.reduce(
    (sum, rel) => sum + fs.statSync(path.join(ROOT, rel)).size, 0);
  const shotBytes = shots.reduce((sum, s) => sum + s.bytes, 0);
  const totalBytes = sourceBytes + vendoredBytes + shotBytes;

  const text =
    '## Game\n\n' +
    'Source files: ' + sourcePaths.length + ' (' + sourceBytes + ' bytes, ' + sourceLines + ' lines)\n' +
    'Vendored files: ' + vendored.map((v) => v + ' (' + fs.statSync(path.join(ROOT, v)).size + ' bytes)').join(', ') + '\n' +
    'Assets: ' + shots.map((s) => s.name + ' (' + s.bytes + ' bytes)').join(', ') + '\n' +
    'Totals: ' + totalBytes + ' bytes across ' + (sourcePaths.length + vendored.length + shots.length) + ' files\n' +
    '\n## Sources\n\n' +
    sections.join('\n');

  if (Buffer.byteLength(text, 'utf8') > DOSSIER_TEXT_CAP) {
    fail('dossier text is ' + Buffer.byteLength(text, 'utf8') + ' bytes (cap ' + DOSSIER_TEXT_CAP + ')');
  }

  const dossier = {
    cover: 0,
    images: shots.map((s) => ({ base64: s.base64 })),
    schema: SCHEMA,
    text,
  };

  // Copy game/ and screenshots/ into the output dir, then write dossier.json.
  // The output dir itself is a mount point the grader owns: never remove,
  // rename or recreate it, only clear the entries inside it (it starts empty
  // on the grader, so this is normally a no-op).
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const entry of fs.readdirSync(OUT_DIR)) {
    fs.rmSync(path.join(OUT_DIR, entry), { recursive: true, force: true });
  }
  fs.cpSync(gameDir, path.join(OUT_DIR, 'game'), { recursive: true });
  fs.cpSync(shotsDir, path.join(OUT_DIR, 'screenshots'), { recursive: true });
  fs.writeFileSync(
    path.join(OUT_DIR, 'dossier.json'),
    JSON.stringify(dossier, null, 2) + '\n',
    'utf8',
  );
  process.stdout.write(
    'ok: ' + sourcePaths.length + ' source files, ' + vendored.length +
    ' vendored, ' + shots.length + ' screenshots -> ' + OUT_DIR + '\n',
  );
}

main();
