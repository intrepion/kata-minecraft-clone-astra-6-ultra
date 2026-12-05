import { writeFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from './sources.mjs';

registerHooks({
  load(url, context, next) {
    const source = url.startsWith('file:') && compile(fileURLToPath(url));
    return source
      ? {
          format: 'module',
          source: stripTypeScriptTypes(source.code),
          shortCircuit: true,
        }
      : next(url, context);
  },
});
process.on('exit', () =>
  writeFileSync(
    join(process.env.BLOCKFIELD_COVERAGE_RAW, 'node-' + process.pid + '.json'),
    JSON.stringify(globalThis.__coverage__ ?? {}),
  ),
);
