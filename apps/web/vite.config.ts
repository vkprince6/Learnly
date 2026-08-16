import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      // @workspace/shared ships a compiled CommonJS build (lib/index.js) for
      // functions/ (plain Node require()) and apps/mobile (Metro, which
      // interops CJS natively). Vite/esbuild pre-bundle that CJS build as its
      // own opaque chunk, which — for a module as large and identity-sensitive
      // as the Firestore SDK — ends up inlining a SECOND, separate copy of
      // firebase/firestore alongside the app's own. The two copies' internal
      // classes are then different objects, so `instanceof` checks inside the
      // Firestore SDK (e.g. what doc() uses to validate its Firestore-instance
      // argument) fail even though both `db` and `doc` ultimately come from
      // the exact same firebase version. Aliasing straight to the shared
      // package's TypeScript source sidesteps this: Vite processes it through
      // the same ESM pipeline as the rest of the app's own source, so it
      // shares the one already-optimized firebase/* module instances instead
      // of bundling its own. Doesn't affect apps/mobile or functions/, which
      // never go through Vite.
      '@workspace/shared': path.resolve(__dirname, '../../packages/shared/src/index.ts'),
    },
  },
  server: {
    port: 5173,
  },
});
