import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime';
import { DOMWrapper, flushPromises } from '@vue/test-utils';
import { createError, readBody } from 'h3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'vue-sonner';
import { makeLink } from '#layers/links/app/testing/fixtures';
import LinksFormDialog from './FormDialog.vue';

vi.mock('vue-sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-sonner')>()),
  toast: { success: vi.fn(), error: vi.fn() }
}));

const createLink = vi.fn(async (event) => makeLink(await readBody(event)));
const updateLink = vi.fn(async (event) => makeLink(await readBody(event)));
const updateOtherLink = vi.fn(async (event) => makeLink(await readBody(event)));

registerEndpoint('/api/links', { method: 'POST', handler: createLink });
registerEndpoint('/api/links/link-1', { method: 'PUT', handler: updateLink });
registerEndpoint('/api/links/link-2', {
  method: 'PUT',
  handler: updateOtherLink
});

const mountClosedDialog = async (
  link: ReturnType<typeof makeLink> | null = null
) => {
  const onSuccess = vi.fn();
  const onUpdateOpen = vi.fn();
  const wrapper = await mountSuspended(LinksFormDialog, {
    props: { open: false, link, onSuccess, 'onUpdate:open': onUpdateOpen },
    attachTo: document.body
  });

  return { wrapper, onSuccess, onUpdateOpen };
};

const mountDialog = async (link: ReturnType<typeof makeLink> | null = null) => {
  const { wrapper, onSuccess, onUpdateOpen } = await mountClosedDialog(link);

  await wrapper.setProps({ open: true });
  await flushPromises();

  const find = <T extends Element>(selector: string) => {
    const element = document.body.querySelector<T>(selector);
    if (!element) throw new Error(`Missing ${selector}`);

    return new DOMWrapper(element);
  };

  const fill = async (fields: { slug?: string; redirectUrl?: string }) => {
    if (fields.slug !== undefined) {
      await find<HTMLInputElement>('input[name="slug"]').setValue(fields.slug);
    }
    if (fields.redirectUrl !== undefined) {
      await find<HTMLInputElement>('input[name="redirectUrl"]').setValue(
        fields.redirectUrl
      );
    }
  };

  const submit = () => find('form').trigger('submit');

  const input = (name: string) =>
    find<HTMLInputElement>(`input[name="${name}"]`).element;

  return { wrapper, onSuccess, onUpdateOpen, fill, submit, input };
};

const dialogText = () => document.body.textContent ?? '';

const submitButton = () => document.body.querySelector('button[type="submit"]');

const formMessage = () =>
  document.body.querySelector('[data-slot="form-message"]');

const cancelButton = () =>
  document.body.querySelector<HTMLButtonElement>('button[type="button"]');

const pressEscape = () =>
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

const pressOutside = () =>
  document.body
    .querySelector('[data-slot="dialog-overlay"]')
    ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));

const outlastValidationDebounce = () =>
  new Promise((resolve) => setTimeout(resolve, 20));

const dialogHue = () =>
  document.body
    .querySelector<HTMLElement>('[role="dialog"]')
    ?.style.getPropertyValue('--link-hue');

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('LinksFormDialog', () => {
  it('submits with Create link when creating', async () => {
    await mountDialog();

    expect(submitButton()?.textContent?.trim()).toBe('Create link');
  });

  it('submits with Save changes when editing', async () => {
    await mountDialog(makeLink({ id: 'link-1' }));

    expect(submitButton()?.textContent?.trim()).toBe('Save changes');
  });

  it.each([
    ['creating', null],
    ['editing', makeLink({ id: 'link-1' })]
  ])('opens without validation errors when %s', async (_, link) => {
    const { wrapper } = await mountClosedDialog(link);

    await outlastValidationDebounce();
    await wrapper.setProps({ open: true });

    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
    expect(formMessage()).toBeNull();

    await outlastValidationDebounce();

    expect(formMessage()).toBeNull();
  });

  it('reopens without the errors and values of a failed submit', async () => {
    const { wrapper, fill, submit, input } = await mountDialog();

    await fill({ slug: 'Bad Slug!', redirectUrl: '' });
    await submit();
    await vi.waitFor(() => expect(formMessage()).not.toBeNull());

    await wrapper.setProps({ open: false });
    await outlastValidationDebounce();

    expect(document.body.querySelector('[role="dialog"]')).toBeNull();

    await wrapper.setProps({ open: true });

    expect(formMessage()).toBeNull();

    await outlastValidationDebounce();

    expect(formMessage()).toBeNull();
    expect(input('slug').value).toBe('');
  });

  it('edits the Link it reopens with', async () => {
    const other = makeLink({ id: 'link-2', slug: 'other-slug' });
    const { wrapper, fill, submit, input, onSuccess } = await mountDialog(
      makeLink({ id: 'link-1', slug: 'old-slug' })
    );

    await wrapper.setProps({ open: false });
    await outlastValidationDebounce();
    await wrapper.setProps({ open: true, link: other });
    await outlastValidationDebounce();

    expect(input('slug').value).toBe('other-slug');

    await fill({ slug: 'new-slug' });
    await submit();

    await vi.waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(updateOtherLink).toHaveBeenCalledTimes(1);
    expect(updateLink).not.toHaveBeenCalled();
  });

  it("keeps the browser's validation bubble off its own messages", async () => {
    await mountDialog();

    expect(document.body.querySelector('form')?.noValidate).toBe(true);
  });

  it('has no hue of its own when creating', async () => {
    await mountDialog();

    expect(dialogHue()).toBeFalsy();
  });

  it('holds the saved slug hue while the slug changes', async () => {
    const { fill } = await mountDialog(
      makeLink({ id: 'link-1', slug: 'repo' })
    );

    expect(dialogHue()).toBe('var(--hue-gold)');

    await fill({ slug: 'github' });

    expect(dialogHue()).toBe('var(--hue-gold)');
  });

  it('creates a link with the normalized slug', async () => {
    const { fill, submit, onSuccess } = await mountDialog();

    expect(dialogText()).toContain('Choose a slug and the URL to redirect to.');

    await fill({ slug: ' /Repo ', redirectUrl: 'https://example.com/repo' });
    await submit();

    await vi.waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(createLink).toHaveBeenCalledTimes(1);
    expect(await createLink.mock.results[0]!.value).toMatchObject({
      slug: 'repo',
      redirectUrl: 'https://example.com/repo'
    });
    expect(toast.success).toHaveBeenCalledWith('Link created successfully');
  });

  it('prefills and updates an existing link', async () => {
    const link = makeLink({ id: 'link-1', slug: 'old-slug' });
    const { fill, submit, input, onSuccess } = await mountDialog(link);

    expect(dialogText()).toContain('Update the slug or the redirect URL.');

    expect(input('slug').value).toBe('old-slug');
    expect(input('redirectUrl').value).toBe(link.redirectUrl);

    await fill({ slug: 'new-slug' });
    await submit();

    await vi.waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(await updateLink.mock.results[0]!.value).toMatchObject({
      slug: 'new-slug',
      redirectUrl: link.redirectUrl
    });
    expect(createLink).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith('Link updated successfully');
  });

  it('marks the submit button busy while saving', async () => {
    let finishSaving = () => {};
    createLink.mockImplementationOnce(async (event) => {
      await new Promise<void>((resolve) => (finishSaving = resolve));

      return makeLink(await readBody(event));
    });
    const { fill, submit, onSuccess } = await mountDialog();

    expect(submitButton()?.hasAttribute('aria-busy')).toBe(false);

    await fill({ slug: 'repo', redirectUrl: 'https://example.com' });
    await submit();

    await vi.waitFor(() =>
      expect(submitButton()?.getAttribute('aria-busy')).toBe('true')
    );

    finishSaving();

    await vi.waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    await vi.waitFor(() =>
      expect(submitButton()?.hasAttribute('aria-busy')).toBe(false)
    );
  });

  it.each([
    ['Escape', pressEscape],
    ['a click outside', pressOutside]
  ])('stays open on %s until the save finishes', async (_, dismiss) => {
    let finishSaving = () => {};
    createLink.mockImplementationOnce(async (event) => {
      await new Promise<void>((resolve) => (finishSaving = resolve));

      return makeLink(await readBody(event));
    });
    const { fill, submit, onSuccess, onUpdateOpen } = await mountDialog();

    await fill({ slug: 'repo', redirectUrl: 'https://example.com' });
    await submit();
    await vi.waitFor(() =>
      expect(submitButton()?.getAttribute('aria-busy')).toBe('true')
    );

    await outlastValidationDebounce();
    dismiss();
    await outlastValidationDebounce();

    expect(onUpdateOpen).not.toHaveBeenCalled();
    expect(cancelButton()?.disabled).toBe(true);

    finishSaving();
    await vi.waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(cancelButton()?.disabled).toBe(false));

    dismiss();
    await outlastValidationDebounce();

    expect(onUpdateOpen).toHaveBeenCalledWith(false);
  });

  it('marks the slug as taken on a 409', async () => {
    createLink.mockImplementationOnce(() => {
      throw createError({ statusCode: 409 });
    });
    const { fill, submit, onSuccess } = await mountDialog();

    await fill({ slug: 'taken', redirectUrl: 'https://example.com' });
    await submit();

    await vi.waitFor(() =>
      expect(dialogText()).toContain('Slug is already in use.')
    );
    expect(toast.error).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('shows an error toast for other failures', async () => {
    createLink.mockImplementationOnce(() => {
      throw createError({ statusCode: 500 });
    });
    const { fill, submit, onSuccess } = await mountDialog();

    await fill({ slug: 'broken', redirectUrl: 'https://example.com' });
    await submit();

    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Something went wrong with your links'
      )
    );
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it.each([
    [
      { slug: '', redirectUrl: '' },
      ['Slug is required.', 'Redirect URL is required.']
    ],
    [
      { slug: 'Bad Slug!', redirectUrl: 'https://example.com' },
      [
        'Slug can only contain lowercase letters, numbers, hyphens and underscores.'
      ]
    ],
    [
      { slug: 'login', redirectUrl: 'https://example.com' },
      ['Slug is reserved.']
    ],
    [
      { slug: 'repo', redirectUrl: 'ftp://example.com' },
      ['Redirect URL must be a valid http(s) URL.']
    ],
    [
      { slug: 'repo', redirectUrl: 'not a url' },
      ['Redirect URL must be a valid http(s) URL.']
    ]
  ])('rejects %j without calling the API', async (fields, messages) => {
    const { fill, submit } = await mountDialog();

    await fill(fields);
    await submit();

    await vi.waitFor(() => {
      for (const message of messages) {
        expect(dialogText()).toContain(message);
      }
    });
    expect(createLink).not.toHaveBeenCalled();
  });
});
