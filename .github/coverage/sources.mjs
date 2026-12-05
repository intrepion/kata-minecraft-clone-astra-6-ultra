import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import instrument from 'istanbul-lib-instrument';

const sources = new URL('../../src/', import.meta.url);
export const names = readdirSync(sources).filter(
  (name) => /\.ts$/.test(name) && !/\.(d|test)\.ts$/.test(name),
);
const files = new Map(
  names.map((name) => [fileURLToPath(new URL(name, sources)), 'src/' + name]),
);

export function compile(path) {
  if (!files.has(path)) return undefined;
  const compiler = instrument.createInstrumenter({
    esModules: true,
    parserPlugins: ['typescript'],
    coverageGlobalScope: 'globalThis',
    coverageGlobalScopeFunc: false,
  });
  const code = compiler.instrumentSync(
    readFileSync(path, 'utf8'),
    files.get(path),
  );
  return { code, template: compiler.lastFileCoverage() };
}

export function template() {
  return Object.fromEntries(
    names.map((name) => {
      const entry = compile(fileURLToPath(new URL(name, sources))).template;
      return [entry.path, entry];
    }),
  );
}
