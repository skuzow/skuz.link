import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import withNuxt from './.nuxt/eslint.config.mjs';

import css from '@eslint/css';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import { tailwind4 } from 'tailwind-csstree';

const LAYERS_LOWEST_FIRST = ['base', 'auth', 'links'];

const ROOT_DIR = dirname(fileURLToPath(import.meta.url));

const ROOT_APP_ALIASES = ['~', '@', '~~', '@@', '#shared', '#server'];

const ROOT_IMPORT_MESSAGE =
  'Layers cannot import the root app; import from your own layer or a lower one through #layers/<name> (ADR-0001).';

const higherLayersMessage = (higherLayers) =>
  `Dependencies point root → links → auth → base, so this layer cannot import ${higherLayers.join(' or ')} (ADR-0001).`;

const rootAliasesPattern = ({ allowTestHarness }) => ({
  regex: `^(${ROOT_APP_ALIASES.map((alias) =>
    allowTestHarness && alias === '~~' ? '~~(?!/server/testing/)' : alias
  ).join('|')})(/|$)`,
  message: ROOT_IMPORT_MESSAGE
});

const higherLayersPattern = (higherLayers) => ({
  regex: `^#layers/(${higherLayers.join('|')})(/|$)`,
  message: higherLayersMessage(higherLayers)
});

const relativeImportsRule = {
  meta: {
    type: 'problem',
    schema: [
      {
        type: 'object',
        properties: { allowTestHarness: { type: 'boolean' } },
        additionalProperties: false
      }
    ]
  },
  create(context) {
    const { allowTestHarness = false } = context.options[0] ?? {};
    const importerPath = relative(ROOT_DIR, context.filename).split(sep);
    if (importerPath[0] !== 'layers') return {};

    const higherLayers = LAYERS_LOWEST_FIRST.slice(
      LAYERS_LOWEST_FIRST.indexOf(importerPath[1]) + 1
    );

    const check = (source) => {
      if (typeof source?.value !== 'string' || !source.value.startsWith('.'))
        return;

      const targetPath = relative(
        ROOT_DIR,
        resolve(dirname(context.filename), source.value)
      ).split(sep);

      if (targetPath[0] !== 'layers' || targetPath.length < 3) {
        const isTestHarness =
          targetPath[0] === 'server' && targetPath[1] === 'testing';
        if (!(allowTestHarness && isTestHarness))
          context.report({ node: source, message: ROOT_IMPORT_MESSAGE });
        return;
      }

      if (higherLayers.includes(targetPath[1]))
        context.report({
          node: source,
          message: higherLayersMessage(higherLayers)
        });
    };

    return {
      ImportDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source)
    };
  }
};

const layerBoundaries = LAYERS_LOWEST_FIRST.flatMap((layer, index) => {
  const higherLayers = LAYERS_LOWEST_FIRST.slice(index + 1);

  const boundaryRule = ({ allowTestHarness }) => ({
    'skuz/relative-imports': ['error', { allowTestHarness }],
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          rootAliasesPattern({ allowTestHarness }),
          ...(higherLayers.length ? [higherLayersPattern(higherLayers)] : [])
        ]
      }
    ]
  });

  return [
    {
      name: `skuz/layer-boundaries/${layer}`,
      files: [`layers/${layer}/**`],
      rules: boundaryRule({ allowTestHarness: false })
    },
    {
      name: `skuz/layer-boundaries/${layer}/tests`,
      files: [`layers/${layer}/**/*.test.ts`],
      rules: boundaryRule({ allowTestHarness: true })
    }
  ];
});

const CLEANED_AREAS = [
  'layers/base/**',
  'server/**',
  'nuxt.config.ts',
  'eslint.config.mjs',
  'eslint.config.test.ts',
  'vitest.config.ts',
  'layers/auth/**',
  'layers/links/server/**',
  'layers/links/shared/**',
  'layers/links/scripts/**',
  'layers/links/nuxt.config.ts',
  'layers/links/app/constants/world-grid.constant.ts',
  'scripts/lighthouse/**',
  'app/**',
  'layers/links/app/components/**',
  'layers/links/app/composables/**',
  'layers/links/app/constants/form.constant.ts',
  'layers/links/app/constants/links.constant.ts',
  'layers/links/app/lib/**',
  'layers/links/app/pages/**',
  'layers/links/app/repository/**',
  'layers/links/app/testing/**'
];

const COMMENT_MESSAGE =
  'Comments are banned (ADR-0008): move this into a name, a test, an ADR or the glossary, or delete it. Start it with `why:` only if it holds a reason the code cannot show.';

const ESLINT_LINE_DIRECTIVE = /^eslint-disable(-next)?-line(\s|$)/;

const ESLINT_BLOCK_DIRECTIVE =
  /^(eslint|eslint-disable|eslint-enable|eslint-disable-line|eslint-disable-next-line|global|globals|exported)(\s|$)/;

const TOOL_DIRECTIVE = /^(prettier-ignore|@ts-|\/ <reference )/;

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

const noCommentsRule = {
  meta: { type: 'suggestion', schema: [] },
  create(context) {
    const check = () => {
      for (const comment of allComments(context.sourceCode)) {
        const text = commentText(comment);
        if (
          text.startsWith('why:') ||
          isEslintDirective(comment) ||
          TOOL_DIRECTIVE.test(text)
        )
          continue;
        context.report({ loc: comment.loc, message: COMMENT_MESSAGE });
      }
    };

    return { Program: check, StyleSheet: check };
  }
};

const directiveReasonRule = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const check = () => {
      for (const comment of allComments(context.sourceCode)) {
        if (isEslintDirective(comment) && !/\s--\s+\S/.test(comment.value))
          context.report({
            loc: comment.loc,
            message: 'Give this directive its reason after ` -- ` (ADR-0008).'
          });
      }
    };

    return { Program: check, StyleSheet: check };
  }
};

export default withNuxt(
  eslintConfigPrettier,
  {
    // why: shadcn-vue's registry source (ADR-0006) leaves optional props without defaults
    name: 'skuz/shadcn-components',
    files: ['layers/base/app/components/ui/**'],
    rules: { 'vue/require-default-prop': 'off' }
  },
  {
    name: 'skuz/plugin',
    plugins: {
      skuz: {
        rules: {
          'relative-imports': relativeImportsRule,
          'no-comments': noCommentsRule,
          'directive-reason': directiveReasonRule
        }
      }
    }
  },
  ...layerBoundaries,
  {
    name: 'skuz/directives',
    files: ['**/*.{js,mjs,cjs,ts,mts,cts,vue,css}'],
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
      reportUnusedInlineConfigs: 'error'
    },
    rules: { 'skuz/directive-reason': 'error' }
  },
  ...CLEANED_AREAS.map((area) => ({
    name: `skuz/no-comments/${area}`,
    files: [area],
    rules: { 'skuz/no-comments': 'error' }
  })),
  {
    name: 'skuz/css',
    files: ['**/*.css'],
    language: 'css/css',
    // why: tailwind-csstree cannot parse @keyframes nested in @theme, which Tailwind 4 documents
    languageOptions: { customSyntax: tailwind4, tolerant: true },
    plugins: { css }
  }
).onResolved((configs) =>
  // why: Nuxt's JavaScript configs name no files, so without this they run JavaScript rules on CSS
  configs.map((config) =>
    config.rules && !config.files && !config.language
      ? { ...config, ignores: [...(config.ignores ?? []), '**/*.css'] }
      : config
  )
);
