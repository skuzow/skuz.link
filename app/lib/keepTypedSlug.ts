import { typedLinkSlug } from '#layers/links/shared/domain/link.schema';

// A typed Slug field's input handler: the field keeps only what a Slug can
// hold, and the caret stays where it was. The kept text goes back through the
// field's own input, so v-model takes it
export const keepTypedSlug = (event: Event) => {
  const field = event.target as HTMLInputElement;
  const kept = typedLinkSlug(field.value);
  if (kept === field.value) return;

  const caret = typedLinkSlug(
    field.value.slice(0, field.selectionStart ?? field.value.length)
  ).length;
  field.value = kept;
  field.setSelectionRange(caret, caret);
  field.dispatchEvent(new Event('input'));
};
