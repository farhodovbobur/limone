const DIRECTIVES = [
  /^\s*@ts-(check|nocheck|expect-error|ignore)\b/,
  /^\s*eslint(-disable|-enable)?(-line|-next-line)?(\s|$)/,
  /^\s*globals?\s/,
  /^\s*prettier-ignore\s*$/,
  /^\/\s*<reference\s/,
  /^\s*@vitest-environment\s/,
  /^\s*([#@]__PURE__|@vite-ignore)\s*$/,
  /^\*[\s*]*@deprecated\b/,
];

const isDirective = (value) => DIRECTIVES.some((d) => d.test(value));

export default {
  meta: { name: 'no-comments' },
  rules: {
    'no-comments': {
      meta: {
        schema: [],
        messages: {
          comment:
            'Code carries no comments: let names and structure say it, and put a lasting reason in a test or the docs.',
        },
      },
      create(context) {
        return {
          Program() {
            for (const comment of context.sourceCode.getAllComments()) {
              if (comment.type === 'Shebang' || isDirective(comment.value)) {
                continue;
              }
              context.report({ loc: comment.loc, messageId: 'comment' });
            }
          },
        };
      },
    },
  },
};
