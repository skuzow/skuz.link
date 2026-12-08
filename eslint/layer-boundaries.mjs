import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const LAYERS_LOWEST_FIRST = ['base', 'auth', 'links'];

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const ROOT_APP_ALIASES = ['~', '@', '~~', '@@', '#shared', '#server'];

const TEST_HARNESS_PATH = ['server', 'testing'];

const ROOT_IMPORT_MESSAGE =
  'Layers cannot import the root app; import from your own layer or a lower one through #layers/<name> (ADR-0001).';

const LAYER_PARENT_SEGMENT_MESSAGE =
  'A .. segment after #layers/<name>/ can climb into root or a higher layer; import the target layer by its own #layers/<name> path (ADR-0001).';

const higherLayersMessage = (higherLayers) =>
  `Dependencies point root → ${[...LAYERS_LOWEST_FIRST].reverse().join(' → ')}, so this layer cannot import ${higherLayers.join(' or ')} (ADR-0001).`;

const NO_PARENT_SEGMENT_AHEAD = String.raw`(?!(?:.*/)?\.\.(?:/|$))`;

const rootAliasesPattern = ({ allowTestHarness }) => ({
  regex: `^(${ROOT_APP_ALIASES.map((alias) =>
    allowTestHarness && alias === '~~'
      ? `~~(?!/${TEST_HARNESS_PATH.join('/')}/${NO_PARENT_SEGMENT_AHEAD})`
      : alias
  ).join('|')})(/|$)`,
  message: ROOT_IMPORT_MESSAGE
});

const higherLayersPattern = (higherLayers) => ({
  regex: `^#layers/(${higherLayers.join('|')})(/|$)`,
  message: higherLayersMessage(higherLayers)
});

const layerParentSegmentPattern = {
  regex: String.raw`^#layers/(?:.*/)?\.\.(?:/|$)`,
  message: LAYER_PARENT_SEGMENT_MESSAGE
};

const aliasPatterns = ({ higherLayers, allowTestHarness }) => [
  rootAliasesPattern({ allowTestHarness }),
  layerParentSegmentPattern,
  ...(higherLayers.length ? [higherLayersPattern(higherLayers)] : [])
];

const higherLayersThan = (layer) =>
  LAYERS_LOWEST_FIRST.slice(LAYERS_LOWEST_FIRST.indexOf(layer) + 1);

const isInsideALayer = ([root, layer, ...pathInLayer]) =>
  root === 'layers' && layer !== undefined && pathInLayer.length > 0;

const isTestHarness = (targetPath) =>
  TEST_HARNESS_PATH.every((segment, index) => targetPath[index] === segment);

const staticSpecifier = (source) => {
  if (typeof source?.value === 'string') return source.value;
  if (source?.type === 'TemplateLiteral' && source.expressions.length === 0)
    return source.quasis[0].value.cooked;
};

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

    const higherLayers = higherLayersThan(importerPath[1]);

    const checkRelativePath = (source) => {
      const specifier = staticSpecifier(source);
      if (!specifier?.startsWith('.')) return;

      const targetPath = relative(
        ROOT_DIR,
        resolve(dirname(context.filename), specifier)
      ).split(sep);

      if (!isInsideALayer(targetPath)) {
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

    const compiledAliasPatterns = aliasPatterns({
      higherLayers,
      allowTestHarness
    }).map(({ regex, message }) => ({ regex: new RegExp(regex), message }));

    const checkAlias = (source) => {
      const specifier = staticSpecifier(source);
      if (specifier === undefined) return;

      const pattern = compiledAliasPatterns.find(({ regex }) =>
        regex.test(specifier)
      );
      if (pattern) context.report({ node: source, message: pattern.message });
    };

    return {
      ImportDeclaration: (node) => checkRelativePath(node.source),
      ImportExpression: (node) => {
        checkRelativePath(node.source);
        checkAlias(node.source);
      },
      TSImportType: (node) => {
        checkRelativePath(node.source);
        checkAlias(node.source);
      },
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

export const layerBoundaries = LAYERS_LOWEST_FIRST.flatMap((layer) => {
  const higherLayers = higherLayersThan(layer);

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
