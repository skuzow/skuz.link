import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

const lintFixture = async (filePath: string, code: string) => {
  const [result] = await eslint.lintText(code, { filePath });

  return result!.messages
    .filter(({ ruleId }) => ruleId !== '@typescript-eslint/no-unused-vars')
    .map(({ message }) => message);
};

describe('layer boundaries', () => {
  it.each([
    "import config from '../../../../app/app.config';",
    "export * from '../../../../shared/types';",
    "const page = import('../../../../app/pages/index.vue');",
    "import { setupTestServer } from '../../../../server/testing/server';"
  ])('rejects a relative import into root: %s', async (code) => {
    const messages = await lintFixture(
      'layers/auth/server/infrastructure/fixture.ts',
      code
    );

    expect(messages).toEqual([
      expect.stringContaining('Layers cannot import the root app')
    ]);
  });

  it('rejects a relative import into a higher layer', async () => {
    const messages = await lintFixture(
      'layers/auth/server/infrastructure/fixture.ts',
      "import { LinkService } from '../../../links/server/application/link.service';"
    );

    expect(messages).toEqual([
      expect.stringContaining('this layer cannot import links')
    ]);
  });

  it('reports a relative import across the boundary as skuz/import-boundaries', async () => {
    const [result] = await eslint.lintText(
      "import config from '../../../../app/app.config';",
      { filePath: 'layers/auth/server/infrastructure/fixture.ts' }
    );

    expect(
      result!.messages
        .map(({ ruleId }) => ruleId)
        .filter((ruleId) => ruleId !== '@typescript-eslint/no-unused-vars')
    ).toEqual(['skuz/import-boundaries']);
  });

  it('allows relative imports into the own layer and lower layers', async () => {
    const messages = await lintFixture(
      'layers/auth/server/infrastructure/fixture.ts',
      [
        "import * as schema from './schema';",
        "import type { User } from '../../shared/domain/user.type';",
        "import { getDB } from '../../../base/server/platform/db';"
      ].join('\n')
    );

    expect(messages).toEqual([]);
  });

  it.each(['~', '@', '~~', '@@', '#shared', '#server'])(
    'rejects a dynamic import of the root alias %s',
    async (alias) => {
      const messages = await lintFixture(
        'layers/auth/server/infrastructure/fixture.ts',
        `const app = import('${alias}/app.vue');`
      );

      expect(messages).toEqual([
        expect.stringContaining('Layers cannot import the root app')
      ]);
    }
  );

  it('rejects a dynamic import of a higher layer', async () => {
    const messages = await lintFixture(
      'layers/auth/server/infrastructure/fixture.ts',
      "const service = import('#layers/links/server/application/link.service');"
    );

    expect(messages).toEqual([
      expect.stringContaining('this layer cannot import links')
    ]);
  });

  it.each([
    "import app from '#layers/base/../../app/app.vue';",
    "const app = import('#layers/base/../../app/app.vue');",
    "import { LinkService } from '#layers/base/../links/server/application/link.service';",
    "export * from '#layers/auth/server/../../links/server/application/link.service';"
  ])('rejects a .. segment after #layers/<name>/: %s', async (code) => {
    const messages = await lintFixture(
      'layers/auth/server/infrastructure/fixture.ts',
      code
    );

    expect(messages).toEqual([expect.stringContaining('#layers/<name>/')]);
  });

  it.each([
    "type App = typeof import('~/app.vue');",
    "type App = typeof import('../../../../app/app.vue');"
  ])('rejects a type import into root: %s', async (code) => {
    const messages = await lintFixture(
      'layers/auth/server/infrastructure/fixture.ts',
      code
    );

    expect(messages).toEqual([
      expect.stringContaining('Layers cannot import the root app')
    ]);
  });

  it('rejects a type import of a higher layer', async () => {
    const messages = await lintFixture(
      'layers/auth/server/infrastructure/fixture.ts',
      "type Service = typeof import('#layers/links/server/application/link.service');"
    );

    expect(messages).toEqual([
      expect.stringContaining('this layer cannot import links')
    ]);
  });

  it('allows a type import from a lower layer', async () => {
    const messages = await lintFixture(
      'layers/auth/server/infrastructure/fixture.ts',
      "type DB = typeof import('#layers/base/server/platform/db');"
    );

    expect(messages).toEqual([]);
  });

  it.each([
    "import app from '~~/server/testing/../../app/app.vue';",
    "import app from '~~/server/testing/fixtures/../../../app/app.vue';",
    "const app = import('~~/server/testing/../../app/app.vue');"
  ])(
    'rejects a layer test climbing out of the root test harness: %s',
    async (code) => {
      const messages = await lintFixture(
        'layers/auth/server/infrastructure/fixture.test.ts',
        code
      );

      expect(messages).toEqual([
        expect.stringContaining('Layers cannot import the root app')
      ]);
    }
  );

  it.each([
    "import { setupTestServer } from '~~/server/testing/server';",
    "const harness = import('~~/server/testing/server');"
  ])(
    'allows a layer test to import the root test harness by alias: %s',
    async (code) => {
      const messages = await lintFixture(
        'layers/auth/server/infrastructure/fixture.test.ts',
        code
      );

      expect(messages).toEqual([]);
    }
  );

  it.each([
    "import { setupTestServer } from '~~/server/testing/server';",
    "const harness = import('~~/server/testing/server');"
  ])('rejects the root test harness outside a layer test: %s', async (code) => {
    const messages = await lintFixture(
      'layers/auth/server/infrastructure/fixture.ts',
      code
    );

    expect(messages).toEqual([
      expect.stringContaining('Layers cannot import the root app')
    ]);
  });

  it.each([
    'const app = import(`~/app.vue`);',
    'const app = import(`../../../../app/app.vue`);'
  ])('rejects a template-literal import into root: %s', async (code) => {
    const messages = await lintFixture(
      'layers/auth/server/infrastructure/fixture.ts',
      code
    );

    expect(messages).toEqual([
      expect.stringContaining('Layers cannot import the root app')
    ]);
  });

  it.each(['import app from `~/app.vue`;', 'export * from `~/app.vue`;'])(
    'fails to parse a static template-literal import: %s',
    async (code) => {
      const messages = await lintFixture(
        'layers/auth/server/infrastructure/fixture.ts',
        code
      );

      expect(messages).toEqual([
        expect.stringContaining('Module specifier must be a string literal')
      ]);
    }
  );

  it('leaves a template literal with an expression unchecked', async () => {
    const messages = await lintFixture(
      'layers/auth/server/infrastructure/fixture.ts',
      "const page = 'index';\nconst app = import(`~/pages/${page}.vue`);"
    );

    expect(messages).toEqual([]);
  });

  it('allows a layer test to import the root test harness', async () => {
    const messages = await lintFixture(
      'layers/auth/server/infrastructure/fixture.test.ts',
      "import { setupTestServer } from '../../../../server/testing/server';"
    );

    expect(messages).toEqual([]);
  });
});

const lintComments = async (filePath: string, code: string) => {
  const [result] = await eslint.lintText(code, { filePath });

  return result!.messages.map(({ ruleId, message }) => ({ ruleId, message }));
};

const commentBanned = {
  ruleId: 'skuz/no-comments',
  message: expect.stringContaining('ADR-0008')
};

describe('comments', () => {
  it.each([
    ['a line comment', '// the answer\nexport const answer = 42;\n'],
    ['a block comment', '/* the answer */\nexport const answer = 42;\n'],
    ['a JSDoc block', '/**\n * The answer.\n */\nexport const answer = 42;\n']
  ])('rejects %s in a TypeScript file', async (_, code) => {
    const messages = await lintComments('layers/base/app/lib/fixture.ts', code);

    expect(messages).toEqual([commentBanned]);
  });

  it('allows a why: comment in a TypeScript file', async () => {
    const messages = await lintComments(
      'layers/base/app/lib/fixture.ts',
      '// why: SQLite reuses the highest rowid after a delete\nexport const answer = 42;\n'
    );

    expect(messages).toEqual([]);
  });

  it('rejects an HTML comment in a Vue template', async () => {
    const messages = await lintComments(
      'layers/base/app/components/FixtureCard.vue',
      '<template>\n  <!-- the answer -->\n  <p>42</p>\n</template>\n'
    );

    expect(messages).toEqual([commentBanned]);
  });

  it('rejects a comment in a Vue script block', async () => {
    const messages = await lintComments(
      'layers/base/app/components/FixtureCard.vue',
      '<script lang="ts" setup>\n// the answer\nconst answer = 42;\n</script>\n\n<template>\n  <p>{{ answer }}</p>\n</template>\n'
    );

    expect(messages).toEqual([commentBanned]);
  });

  it('allows a why: comment in a Vue template', async () => {
    const messages = await lintComments(
      'layers/base/app/components/FixtureCard.vue',
      '<template>\n  <!-- why: Safari drops the gap otherwise -->\n  <p>42</p>\n</template>\n'
    );

    expect(messages).toEqual([]);
  });

  it('rejects a comment in a CSS file', async () => {
    const messages = await lintComments(
      'layers/base/app/assets/css/fixture.css',
      '/* the brand colour */\n.brand {\n  color: red;\n}\n'
    );

    expect(messages).toEqual([commentBanned]);
  });

  it('allows a why: comment in a CSS file', async () => {
    const messages = await lintComments(
      'layers/base/app/assets/css/fixture.css',
      '/* why: contrast stays above 4.5:1 on the card */\n.brand {\n  color: red;\n}\n'
    );

    expect(messages).toEqual([]);
  });

  it('rejects a comment in a new file anywhere in the repo', async () => {
    const messages = await lintFixture(
      'scripts/new-tool/fixture.ts',
      '// the answer\nexport const answer = 42;\n'
    );

    expect(messages).toEqual([expect.stringContaining('ADR-0008')]);
  });
});

describe('tool directives', () => {
  it('allows a directive that gives its reason', async () => {
    const messages = await lintComments(
      'layers/base/app/lib/fixture.ts',
      '// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the payload is untyped JSON\nexport const payload: any = {};\n'
    );

    expect(messages).toEqual([]);
  });

  it('rejects a directive without a reason', async () => {
    const messages = await lintFixture(
      'layers/base/app/lib/fixture.ts',
      '// eslint-disable-next-line @typescript-eslint/no-explicit-any\nexport const payload: any = {};\n'
    );

    expect(messages).toEqual([expect.stringContaining('ADR-0008')]);
  });

  it('rejects a Vue template directive without a reason', async () => {
    const messages = await lintFixture(
      'layers/base/app/components/FixtureCard.vue',
      '<!-- eslint-disable vue/require-default-prop -->\n<script lang="ts" setup>\ndefineProps<{ label?: string }>();\n</script>\n\n<template>\n  <p>{{ label }}</p>\n</template>\n'
    );

    expect(messages).toEqual([expect.stringContaining('ADR-0008')]);
  });

  it('treats a line comment that starts with global as a comment', async () => {
    const messages = await lintComments(
      'layers/base/app/lib/fixture.ts',
      '// global $fetch drops cookies\nexport const answer = 42;\n'
    );

    expect(messages).toEqual([commentBanned]);
  });

  it('allows a TypeScript directive that gives its reason', async () => {
    const messages = await lintFixture(
      'layers/base/app/lib/fixture.ts',
      "// @ts-expect-error -- the fixture assigns a string to a number\nexport const answer: number = '42';\n"
    );

    expect(messages).toEqual([]);
  });

  it('rejects a TypeScript directive without a reason', async () => {
    const messages = await lintFixture(
      'layers/base/app/lib/fixture.ts',
      "// @ts-expect-error\nexport const answer: number = '42';\n"
    );

    expect(messages).toContainEqual(
      expect.stringContaining('Give this directive its reason')
    );
  });

  it('allows prettier-ignore without a reason', async () => {
    const messages = await lintFixture(
      'layers/base/app/lib/fixture.ts',
      '// prettier-ignore\nexport const matrix = [1,0,0,1];\n'
    );

    expect(messages).toEqual([]);
  });

  it('rejects a directive that suppresses nothing', async () => {
    const messages = await lintFixture(
      'layers/base/app/lib/fixture.ts',
      '// eslint-disable-next-line no-console -- logs on purpose\nexport const answer = 42;\n'
    );

    expect(messages).toEqual([
      expect.stringContaining('Unused eslint-disable directive')
    ]);
  });
});

describe('Vue style blocks', () => {
  it('rejects a style block, whose comments the comment rule cannot read', async () => {
    const messages = await lintComments(
      'layers/base/app/components/FixtureCard.vue',
      '<template>\n  <p class="brand">42</p>\n</template>\n\n<style>\n/* the brand colour */\n.brand {\n  color: red;\n}\n</style>\n'
    );

    expect(messages).toEqual([
      {
        ruleId: 'vue/no-restricted-block',
        message: expect.stringContaining('Tailwind')
      }
    ]);
  });
});
