import withNuxt from './.nuxt/eslint.config.mjs';

import eslintConfigPrettier from 'eslint-config-prettier/flat';
import {
  commentRules,
  comments,
  keepJavaScriptConfigsOffCss
} from './eslint/comments.mjs';
import {
  layerBoundaries,
  layerBoundaryRules
} from './eslint/layer-boundaries.mjs';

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
      skuz: { rules: { ...layerBoundaryRules, ...commentRules } }
    }
  },
  ...layerBoundaries,
  ...comments
).onResolved(keepJavaScriptConfigsOffCss);
