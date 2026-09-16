import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { NAV } from '../../layouts/nav';
import en from './locales/en.json';
import ru from './locales/ru.json';
import uz from './locales/uz.json';

type Tree = { [key: string]: string | Tree };

const flatten = (tree: Tree, prefix = ''): string[] =>
  Object.entries(tree).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string' ? [path] : flatten(value, path);
  });

const keysOf = (tree: unknown) => flatten(tree as Tree).sort();

const placeholdersOf = (tree: Tree, prefix = ''): Record<string, string[]> =>
  Object.entries(tree).reduce<Record<string, string[]>>((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      const found = [...value.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
      if (found.length) acc[path] = found.sort();
    } else {
      Object.assign(acc, placeholdersOf(value, path));
    }
    return acc;
  }, {});

const SRC = fileURLToPath(new URL('../../', import.meta.url));

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [path]
      : [];
  });

const SOURCE = sourceFiles(SRC)
  .map((path) => readFileSync(path, 'utf8'))
  .join('\n');

const KEY = String.raw`[a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9_]+)+`;

const KEY_HEAD = /^[a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9_]*)+$/;

function argsAt(source: string, open: number): string {
  const end = Math.min(source.length, open + 2000);
  let depth = 1;
  let i = open;
  let quote: string | null = null;
  while (i < end && depth > 0) {
    const ch = source[i];
    if (quote) {
      if (ch === '\\') i += 1;
      else if (ch === quote) quote = null;
    } else if (ch === `'` || ch === '"' || ch === '`') quote = ch;
    else if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    i += 1;
  }
  return source.slice(open, i - 1);
}

const tCalls = (source: string): string[] => {
  const out: string[] = [];
  for (const m of source.matchAll(/(?:^|[^\w$.])t\(/g)) {
    out.push(argsAt(source, m.index + m[0].length));
  }
  return out;
};

const T_ARGS = tCalls(SOURCE);

const literalKeys = new Set(
  [...SOURCE.matchAll(new RegExp(String.raw`['"\`](${KEY})['"\`]`, 'g'))].map(
    (m) => m[1],
  ),
);

const dynamicPrefixes = [
  ...new Set(
    [...SOURCE.matchAll(/`([^`$]*)\$\{/g)]
      .map((m) => m[1])
      .filter((prefix) => KEY_HEAD.test(prefix)),
  ),
];

describe('locales', () => {
  it.each([
    ['ru', ru],
    ['en', en],
  ])('%s carries every key uz does, and no extras', (_name, locale) => {
    expect(keysOf(locale)).toEqual(keysOf(uz));
  });

  it.each([
    ['ru', ru],
    ['en', en],
  ])('%s interpolates the same values uz does', (_name, locale) => {
    expect(placeholdersOf(locale as Tree)).toEqual(placeholdersOf(uz as Tree));
  });

  it('resolves every key a `t()` call spells out', () => {
    const known = new Set(keysOf(uz));
    const used = new Set(
      T_ARGS.flatMap((args) => [
        ...args.matchAll(new RegExp(String.raw`['"](${KEY})['"]`, 'g')),
      ]).map((m) => m[1]),
    );

    expect([...used].filter((key) => !known.has(key)).sort()).toEqual([]);
  });

  it('translates every nav item and section heading', () => {
    const known = new Set(keysOf(uz));
    const missing = [
      ...NAV.map((item) => `nav.${item.key}`),
      ...new Set(NAV.map((item) => `shell.section.${item.section}`)),
    ].filter((key) => !known.has(key));

    expect(missing).toEqual([]);
  });

  it('has no key nothing asks for', () => {
    const orphans = keysOf(uz).filter(
      (key) =>
        !literalKeys.has(key) &&
        !dynamicPrefixes.some((prefix) => key.startsWith(prefix)),
    );

    expect(orphans).toEqual([]);
  });

  it('has no empty strings, which read as a missing translation', () => {
    for (const [name, locale] of [
      ['uz', uz],
      ['ru', ru],
      ['en', en],
    ] as const) {
      const blanks = flatten(locale as Tree).filter((path) => {
        const value = path
          .split('.')
          .reduce<unknown>((node, key) => (node as Tree)[key], locale);
        return typeof value === 'string' && value.trim() === '';
      });
      expect({ [name]: blanks }).toEqual({ [name]: [] });
    }
  });
});
