import { DOMWrapper } from '@vue/test-utils';
import { vi } from 'vitest';

const menuTrigger = (label: string) => {
  const trigger = document.body.querySelector(
    `[aria-haspopup="menu"][aria-label="${label}"]`
  );
  if (!trigger) throw new Error(`Missing menu ${label}`);

  return new DOMWrapper(trigger);
};

export const openMenu = (label: string) =>
  menuTrigger(label).trigger('keydown', { key: 'Enter' });

export const openLangMenu = openMenu;

export const menuTooltip = async (label: string) => {
  await menuTrigger(label).trigger('pointermove', { pointerType: 'mouse' });

  return vi.waitFor(() => {
    const tooltip = document.body.querySelector('[role="tooltip"]');
    if (!tooltip) throw new Error(`Missing Tooltip of ${label}`);

    return tooltip.textContent;
  });
};

export const langMenuRow = (title: string) =>
  document.body.querySelector(`[role="menuitem"][title="${title}"]`);

export const langMenuLink = (title: string) =>
  langMenuRow(title)?.getAttribute('href');
