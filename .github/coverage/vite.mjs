import { defineConfig, transformWithOxc } from 'vite';
import { compile } from './sources.mjs';

export default defineConfig({
  plugins: [
    {
      name: 'blockfield-authored-istanbul',
      enforce: 'pre',
      transform(_, id) {
        const source = compile(id);
        if (!source) return;
        return transformWithOxc(source.code, id, { sourcemap: false });
      },
    },
  ],
});
