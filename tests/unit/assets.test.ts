// The asset list (src/assetKeys.ts, written by scripts/gen-assets.ts) agrees with the pictures on disk and with the
// picture names the code asks for.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ASSETS } from '../../src/assetKeys';

const ASSET_DIR = join(__dirname, '..', '..', 'public', 'assets');
const SRC = join(__dirname, '..', '..', 'src');

describe('the asset list', () => {
  it('names every generated picture once, with the hash of the PNG that is committed', () => {
    const pngs = readdirSync(ASSET_DIR).filter((f) => f.endsWith('.png') && !f.startsWith('icon-'));
    expect(ASSETS.map((e) => e.file).sort()).toEqual(pngs.sort());
    expect(new Set(ASSETS.map((e) => e.key)).size).toBe(ASSETS.length);
    const stale = ASSETS.filter((e) => createHash('sha1').update(readFileSync(join(ASSET_DIR, e.file))).digest('hex').slice(0, 8) !== e.v);
    expect(stale.map((e) => e.key), 'run npm run assets and commit src/assetKeys.ts').toEqual([]);
  });

  it('has every picture the scenes ask for by name', () => {
    const known = new Set<string>(ASSETS.map((e) => e.key));
    const files = (readdirSync(SRC, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts'));
    // add.image(x, y, 'key'), sprite(…), tileSprite(…), setTexture('key'), and the photo painters' img(x, y, 'key')
    const calls = /\.(?:image|sprite|tileSprite|setTexture)\((?:[^,()]+(?:\([^()]*\))?[^,()]*,){0,4}\s*'([a-z0-9_]+)'/g;
    const painters = /(?:img|image)\((?:scene, )?[^,()]+,[^,()]+,\s*'([a-z0-9_]+)'/g;
    const unknown: string[] = [];
    let seen = 0;
    for (const f of files) {
      const s = readFileSync(join(SRC, f), 'utf8');
      for (const re of [calls, painters]) {
        for (const m of s.matchAll(re)) {
          seen++;
          if (!known.has(m[1])) unknown.push(`${f}: ${m[1]}`);
        }
      }
    }
    expect(seen).toBeGreaterThan(40);
    expect(unknown).toEqual([]);
  });
});
