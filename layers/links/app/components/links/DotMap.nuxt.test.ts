import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';
import LinksDotMap from './DotMap.vue';

const mountMap = () =>
  mountSuspended(LinksDotMap, {
    props: {
      label: 'Sample map',
      countryClicks: [
        { country: 'ES', clicks: 118 },
        { country: 'US', clicks: 3 }
      ],
      max: 118
    }
  });

describe('LinksDotMap', () => {
  it('is a picture under the name its consumer gives', async () => {
    const wrapper = await mountMap();

    expect(wrapper.attributes('role')).toBe('img');
    expect(wrapper.attributes('aria-label')).toBe('Sample map');
  });

  it('draws each country in the step of its Clicks', async () => {
    const wrapper = await mountMap();
    const country = (code: string) => wrapper.find(`[data-country="${code}"]`);

    // ceil(4 × ln(1 + n) / ln(1 + 118)) is 4 for 118 and 2 for 3
    expect(country('ES').attributes('fill-opacity')).toBe('1');
    expect(country('US').attributes('fill-opacity')).toBe('0.64');
    expect(country('ES').classes()).toContain('fill-signal');
    // land with no Clicks is drawn as land, in no step
    expect(country('FR').attributes('fill-opacity')).toBeUndefined();
    expect(country('FR').classes()).toContain('fill-border-strong');
  });

  it('shows no Tooltip while the pointer is on a country', async () => {
    const wrapper = await mountMap();

    await wrapper.find('[data-country="ES"]').trigger('pointerover');

    expect(wrapper.find('[role="tooltip"]').exists()).toBe(false);
    expect(wrapper.find('.cursor-pointer').exists()).toBe(false);
  });
});
