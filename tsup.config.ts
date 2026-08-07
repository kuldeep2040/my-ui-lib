import { defineConfig } from 'tsup';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const COMPONENTS_DIR = resolve(__dirname, 'src/components');

/**
 * Discover one build entry per component folder.
 *
 * This is the piece that makes the package scale: adding
 * `src/components/Tooltip/` automatically produces `dist/tooltip/`, which the
 * wildcard `exports` map in package.json already routes. No config edit, no
 * per-component bookkeeping — the filesystem is the manifest.
 */
function componentEntries(): Record<string, string> {
  const entries: Record<string, string> = {};

  for (const dirent of readdirSync(COMPONENTS_DIR, { withFileTypes: true })) {
    if (!dirent.isDirectory()) continue;
    // `Button` -> dist/button/index.js, so imports stay lowercase and
    // case-insensitive filesystems can't bite us.
    entries[`${dirent.name.toLowerCase()}/index`] =
      `src/components/${dirent.name}/index.ts`;
  }

  return entries;
}

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    ...componentEntries(),
  },
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  // Shared code (utils/cx, utils/variants) is hoisted into a common chunk
  // instead of being copied into every component bundle.
  splitting: true,
  sourcemap: true,
  // React is provided by the app that USES this library, not bundled in.
  external: ['react', 'react-dom'],
});
