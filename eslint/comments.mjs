import css from '@eslint/css';
import { tailwind4 } from 'tailwind-csstree';

const COMMENT_MESSAGE =
  'Comments are banned (ADR-0008): move this into a name, a test, an ADR or the glossary, or delete it. Start it with `why:` only if it holds a reason the code cannot show.';

const DIRECTIVE_REASON_MESSAGE =
  'Give this directive its reason after ` -- ` (ADR-0008).';

const ESLINT_LINE_DIRECTIVE = /^eslint-disable(-next)?-line(\s|$)/;

const ESLINT_BLOCK_DIRECTIVE =
  /^(eslint|eslint-disable|eslint-enable|eslint-disable-line|eslint-disable-next-line|global|globals|exported)(\s|$)/;

const TYPESCRIPT_DIRECTIVE_PREFIX = '@ts-';

const TOOL_DIRECTIVE = /^(prettier-ignore|\/ <reference )/;

const allComments = (sourceCode) => [
  ...(sourceCode.comments ?? sourceCode.getAllComments()),
  ...(sourceCode.parserServices?.getDocumentFragment?.()?.comments ?? [])
];

const commentText = (comment) => comment.value.replace(/^\*/, '').trim();

const isEslintDirective = (comment) =>
  (comment.type === 'Line'
    ? ESLINT_LINE_DIRECTIVE
    : ESLINT_BLOCK_DIRECTIVE
  ).test(commentText(comment));

const isTypeScriptDirective = (comment) =>
  commentText(comment).startsWith(TYPESCRIPT_DIRECTIVE_PREFIX);

const needsReason = (comment) =>
  isEslintDirective(comment) || isTypeScriptDirective(comment);

const isAllowedComment = (comment) => {
  const text = commentText(comment);
  return (
    text.startsWith('why:') || needsReason(comment) || TOOL_DIRECTIVE.test(text)
  );
};

const onEveryLanguage = (check) => ({ Program: check, StyleSheet: check });

const noCommentsRule = {
  meta: { type: 'suggestion', schema: [] },
  create: (context) =>
    onEveryLanguage(() => {
      for (const comment of allComments(context.sourceCode))
        if (!isAllowedComment(comment))
          context.report({ loc: comment.loc, message: COMMENT_MESSAGE });
    })
};

const directiveReasonRule = {
  meta: { type: 'problem', schema: [] },
  create: (context) =>
    onEveryLanguage(() => {
      for (const comment of allComments(context.sourceCode))
        if (needsReason(comment) && !/\s--\s+\S/.test(comment.value))
          context.report({
            loc: comment.loc,
            message: DIRECTIVE_REASON_MESSAGE
          });
    })
};

export const commentRules = {
  'no-comments': noCommentsRule,
  'directive-reason': directiveReasonRule
};

export const comments = [
  {
    name: 'skuz/comments',
    files: ['**/*.{js,mjs,cjs,ts,mts,cts,vue,css}'],
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
      reportUnusedInlineConfigs: 'error'
    },
    rules: {
      'skuz/directive-reason': 'error',
      'skuz/no-comments': 'error'
    }
  },
  {
    name: 'skuz/comments/vue-style-blocks',
    files: ['**/*.vue'],
    rules: {
      'vue/no-restricted-block': [
        'error',
        {
          element: 'style',
          message:
            'Style components with Tailwind classes, or put shared CSS in a .css file.'
        }
      ]
    }
  },
  {
    name: 'skuz/comments/css',
    files: ['**/*.css'],
    language: 'css/css',
    // why: tailwind-csstree cannot parse @keyframes nested in @theme, which Tailwind 4 documents
    languageOptions: { customSyntax: tailwind4, tolerant: true },
    plugins: { css }
  }
];

export const keepJavaScriptConfigsOffCss = (configs) =>
  // why: Nuxt's JavaScript configs name no files, so without this they run JavaScript rules on CSS
  configs.map((config) =>
    config.rules && !config.files && !config.language
      ? { ...config, ignores: [...(config.ignores ?? []), '**/*.css'] }
      : config
  );
