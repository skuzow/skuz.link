import { typedLinkSlug } from '#layers/links/shared/domain/link.schema';

export const keepTypedSlug = (event: Event) => {
  const field = event.target as HTMLInputElement;
  const kept = typedLinkSlug(field.value);
  if (kept === field.value) return;

  const caret = typedLinkSlug(
    field.value.slice(0, field.selectionStart ?? field.value.length)
  ).length;
  field.value = kept;
  field.setSelectionRange(caret, caret);
  // why: setting value fires no input event, so v-model would miss the kept text
  field.dispatchEvent(new Event('input'));
};
