import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import noComments from './no-comments.mjs';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

const comment = { messageId: 'comment' };

const nearMisses = [
  '// see eslint-disable docs',
  '// eslintrc is gone',
  '// prettier-ignore because the table is aligned',
  '/** The helper. @deprecated soon */',
  '// globally unique',
  '// ts-check without the at sign',
  '/** @param {string} x */',
  '// http://example.com',
];

tester.run('no-comments', noComments.rules['no-comments'], {
  valid: [
    'const a = 1;',
    "const url = 'http://localhost//x';",
    'const re = /^\\//;',
    'const t = `/* not a comment */`;',
    'const el = <a>http://example.com</a>;',
    '#!/usr/bin/env node\nconst a = 1;',
    '// @ts-check\nconst a = 1;',
    '// @ts-expect-error the fixture is wrong on purpose\nfoo();',
    '// eslint-disable-next-line no-console -- measured\nconsole.log(1);',
    '/* eslint-disable */\nconst a = 1;',
    '/* global window */\nwindow.x = 1;',
    '// prettier-ignore\nconst c = [1,2,3];',
    '/// <reference types="vite/client" />\nconst a = 1;',
    '// @vitest-environment jsdom\nconst a = 1;',
    'const x = /*#__PURE__*/ make();',
    'import(/* @vite-ignore */ url);',
    '/** @deprecated use a */\nexport const d = 1;',
    '/**\n * @deprecated use a\n */\nexport const d = 1;',
  ],
  invalid: [
    {
      code: '// plain\nconst a = 1;',
      errors: [{ ...comment, line: 1, column: 1 }],
    },
    {
      code: 'const a = 1; // trailing',
      errors: [{ ...comment, line: 1, column: 14 }],
    },
    { code: '/** docs */\nexport const a = 1;', errors: [comment] },
    { code: '/* block */\nconst a = 1;', errors: [comment] },
    {
      code: 'const el = <div>{/* note */}</div>;',
      errors: [{ ...comment, column: 18 }],
    },
    { code: '// one\n// two\nconst a = 1;', errors: [comment, comment] },
    ...nearMisses.map((line) => ({
      code: `${line}\nconst a = 1;`,
      errors: [comment],
    })),
  ],
});
