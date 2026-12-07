import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const LAYERS_LOWEST_FIRST = ['base', 'auth', 'links'];

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const ROOT_APP_ALIASES = ['~', '@', '~~', '@@', '#shared', '#server'];

const TEST_HARNESS_PATH = ['server', 'testing'];

const ROOT_IMPORT_MESSAGE =
  'Layers cannot import the root app; import from your own layer or a lower one through #layers/<name> (ADR-0001).';

const higherLayersMessage = (higherLayers) =>
  `Dependencies point root → ${[...LAYERS_LOWEST_FIRST].reverse().join(' → ')}, so this layer cannot import ${higherLayers.join(' or ')} (ADR-0001).`;

const rootAliasesPattern = ({ allowTestHarness }) => ({
  regex: `^(${ROOT_APP_ALIASES.map((alias) =>
    allowTestHarness && alias === '~~'
      ? `~~(?!/${TEST_HARNESS_PATH.join('/')}/)`
      : alias
  ).join('|')})(/|$)`,
  message: ROOT_IMPORT_MESSAGE
});

const higherLayersPattern = (higherLayers) => ({
  regex: `^#layers/(${higherLayers.join('|')})(/|$)`,
  message: higherLayersMessage(higherLayers)
});

const aliasPatterns = ({ higherLayers, allowTestHarness }) => [
  rootAliasesPattern({ allowTestHarness }),
  ...(higherLayers.length ? [higherLayersPattern(higherLayers)] : [])
];

const isTestHarness = (targetPath) =>
  TEST_HARNESS_PATH.every((segment, index) => targetPath[index] === segment);

const importBoundariesRule = {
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

    const checkRelativePath = (source) => {
      if (typeof source?.value !== 'string' || !source.value.startsWith('.'))
        return;

      const targetPath = relative(
        ROOT_DIR,
        resolve(dirname(context.filename), source.value)
      ).split(sep);

      if (targetPath[0] !== 'layers' || targetPath.length < 3) {
        if (!(allowTestHarness && isTestHarness(targetPath)))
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
      ImportDeclaration: (node) => checkRelativePath(node.source),
      ImportExpression: (node) => checkRelativePath(node.source),
      ExportNamedDeclaration: (node) => checkRelativePath(node.source),
      ExportAllDeclaration: (node) => checkRelativePath(node.source)
    };
  }
};

export const layerBoundaryRules = { 'import-boundaries': importBoundariesRule };

const boundaryRules = ({ higherLayers, allowTestHarness }) => ({
  'skuz/import-boundaries': ['error', { allowTestHarness }],
  'no-restricted-imports': [
    'error',
    { patterns: aliasPatterns({ higherLayers, allowTestHarness }) }
  ]
});

export const layerBoundaries = LAYERS_LOWEST_FIRST.flatMap((layer, index) => {
  const higherLayers = LAYERS_LOWEST_FIRST.slice(index + 1);

  return [
    {
      name: `skuz/layer-boundaries/${layer}`,
      files: [`layers/${layer}/**`],
      rules: boundaryRules({ higherLayers, allowTestHarness: false })
    },
    {
      name: `skuz/layer-boundaries/${layer}/tests`,
      files: [`layers/${layer}/**/*.test.ts`],
      rules: boundaryRules({ higherLayers, allowTestHarness: true })
    }
  ];
});
