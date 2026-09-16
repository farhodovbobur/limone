// @ts-check
import eslint from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import noComments from '../../eslint-rules/no-comments.mjs';

export default tseslint.config(
  {
    ignores: ['eslint.config.mjs', 'dist'],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  reactHooks.configs.flat.recommended,
  eslintConfigPrettier,
  {
    languageOptions: {
      globals: {
        ...globals.browser,
      },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    plugins: { local: noComments },
    rules: {
      'local/no-comments': 'error',
      '@typescript-eslint/no-deprecated': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXAttribute[name.name="onPressEnter"]',
          message:
            "onPressEnter fires only once per component. Use onKeyDown and test e.key === 'Enter'.",
        },
        {
          selector:
            'Property[key.name=/^on(Success|Error|Settled)$/] > ArrowFunctionExpression > CallExpression.body[callee.object.name="message"]',
          message:
            'message.* returns a thenable that resolves when the toast closes, and React Query awaits the callback: the mutation stays pending ~3s. Use a block body.',
        },
      ],
    },
  },
  {
    files: ['scripts/**/*.mjs'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
);
