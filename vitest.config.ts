import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // jsdom rather than happy-dom: closer to real DOM semantics for the ARIA and
    // focus assertions these components care about.
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
    // Tests live beside the code they test, so a component folder stays the one
    // place everything about that component lives.
    include: ['src/**/*.test.{ts,tsx}'],
    // No globals — tests import `describe`/`it`/`expect` explicitly, which keeps
    // them typed without adding a global types entry to tsconfig.
    globals: false,
    /*
     * Reuse one jsdom environment across test files instead of building a fresh
     * one per file.
     *
     * This is the single biggest lever on how long a run takes, and it is not
     * about the number of tests. Measured on this suite: 103 tests spend 271ms
     * actually running, against ~26s of environment construction when isolated
     * — one jsdom instance plus a full `test/setup.ts` import per file. Turning
     * isolation off takes the wall clock from ~10s to ~1.5s with identical
     * results.
     *
     * What we give up: files in a worker now share module state. That is safe
     * here because `setup.ts` unmounts between tests and these components hold
     * no module-level mutable state. If a test ever starts passing alone but
     * failing in a suite, that assumption has broken — run `vitest --isolate`
     * to confirm before hunting elsewhere.
     */
    isolate: false,
  },
});
