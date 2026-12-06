import type {
  ClickFilter,
  ClickListFilter,
  ClickRange,
  ClicksPage,
  CountryClicks,
  LinkStatistics
} from '#layers/links/shared/domain/click.type';
import type { Link } from '#layers/links/shared/domain/link.type';
import { CLICK_RANGE_MS } from '#layers/links/shared/domain/click.constant';
import {
  decodeClickCursor,
  encodeClickCursor
} from '#layers/links/shared/domain/click.cursor';
import {
  UNKNOWN_COUNTRY,
  toCountryKey
} from '#layers/links/shared/domain/click.country';
import type LinkService from '#layers/links/server/application/link.service';
import type ClickRepository from '#layers/links/server/infrastructure/click.repository';

const rangeStartByServerClock = (range: ClickRange): Date =>
  new Date(Date.now() - CLICK_RANGE_MS[range]);

const toCountryClicksWithOneUnknownLast = (
  counts: { country: string | null; clicks: number }[]
): CountryClicks[] => {
  const byCountry = new Map<string, number>();
  for (const { country, clicks } of counts) {
    const key = toCountryKey(country);
    byCountry.set(key, (byCountry.get(key) ?? 0) + clicks);
  }

  return [...byCountry]
    .map(([country, clicks]) => ({ country, clicks }))
    .sort(
      (a, b) =>
        Number(a.country === UNKNOWN_COUNTRY) -
          Number(b.country === UNKNOWN_COUNTRY) ||
        b.clicks - a.clicks ||
        a.country.localeCompare(b.country)
    );
};

class StatisticsService {
  constructor(
    private readonly linkService: LinkService,
    private readonly clickRepository: ClickRepository
  ) {}

  findLink(ownerId: string, id: string): Promise<Link> {
    return this.linkService.findOwned(ownerId, id);
  }

  async getStatistics(
    ownerId: string,
    id: string,
    { range, bots }: ClickFilter
  ): Promise<LinkStatistics> {
    const link = await this.linkService.findOwned(ownerId, id);
    const scope = {
      linkId: link.id,
      since: rangeStartByServerClock(range),
      bots
    };

    const [counts, topReferrer] = await Promise.all([
      this.clickRepository.countByCountry(scope),
      this.clickRepository.findTopReferrer(scope)
    ]);
    const countryClicks = toCountryClicksWithOneUnknownLast(counts);

    return {
      rangeClicks: countryClicks.reduce((sum, entry) => sum + entry.clicks, 0),
      clickCount: link.clicks,
      countries: countryClicks.filter(
        (entry) => entry.country !== UNKNOWN_COUNTRY
      ).length,
      topReferrer,
      countryClicks
    };
  }

  async listClicks(
    ownerId: string,
    id: string,
    { range, bots, country }: ClickListFilter,
    { cursor, after }: { cursor?: string; after?: number }
  ): Promise<ClicksPage> {
    const link = await this.linkService.findOwned(ownerId, id);

    const { clicks, hasMore } = await this.clickRepository.findPage(
      { linkId: link.id, since: rangeStartByServerClock(range), bots, country },
      {
        cursor: cursor ? decodeClickCursor(cursor) : null,
        after: after ?? null
      }
    );
    const last = clicks.at(-1);

    return {
      clicks,
      cursor: hasMore && last ? encodeClickCursor(last) : null
    };
  }
}

export default StatisticsService;
