import type { EventHandlerRequest, H3Event } from 'h3';
import type { ClickDetails } from '#layers/links/shared/domain/click.type';
import { CLICK_TEXT_MAX } from '#layers/links/shared/domain/click.constant';
import { readClickClient } from '#layers/links/server/click-client';

interface CloudflareRequestPlace {
  country?: unknown;
  region?: unknown;
  city?: unknown;
}

const readClickText = (value: unknown): string | null =>
  typeof value === 'string' && value ? value.slice(0, CLICK_TEXT_MAX) : null;

const siteOfLowercaseHost = (host: string): string =>
  host.replace(/^www\./, '').replace(/\.$/, '');

const WEB_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:']);

const readReferrerSite = (referer: string | undefined): string | null => {
  const url = referer ? URL.parse(referer) : null;
  if (!url || !WEB_PROTOCOLS.has(url.protocol)) return null;

  return readClickText(siteOfLowercaseHost(url.hostname));
};

export const readClickDetails = (
  event: H3Event<EventHandlerRequest>
): ClickDetails => {
  const cf: CloudflareRequestPlace = event.context.cf ?? {};

  return {
    createdAt: new Date(),
    country: readClickText(cf.country),
    region: readClickText(cf.region),
    city: readClickText(cf.city),
    referrer: readReferrerSite(getRequestHeader(event, 'referer')),
    ...readClickClient(getRequestHeader(event, 'user-agent'))
  };
};
