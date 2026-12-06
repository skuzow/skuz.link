declare module '*.md' {
  import type { DefineComponent } from 'vue';
  import type { LegalSection } from '~/types/legal';

  const component: DefineComponent;
  export default component;

  export const sections: LegalSection[];
}
