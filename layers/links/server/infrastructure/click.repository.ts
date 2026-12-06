import type {
  Click,
  ClickCursor,
  ClickDetails
} from '#layers/links/shared/domain/click.type';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  or,
  sql
} from 'drizzle-orm';
import type { Database } from '#layers/base/server/platform/db';
import { CLICKS_PAGE_SIZE } from '#layers/links/shared/domain/click.constant';
import {
  UNKNOWN_COUNTRY,
  UNPLACED_COUNTRIES
} from '#layers/links/shared/domain/click.country';
import { clicks, links } from './schema';

const boundValueAsColumn = <T>(value: T, alias: string) =>
  sql<T>`${value}`.as(alias);

const columnsButLinkId = {
  id: clicks.id,
  createdAt: clicks.createdAt,
  country: clicks.country,
  region: clicks.region,
  city: clicks.city,
  referrer: clicks.referrer,
  browser: clicks.browser,
  os: clicks.os,
  device: clicks.device,
  bot: clicks.bot,
  botName: clicks.botName
};

interface ClickScope {
  linkId: string;
  since: Date;
  bots: boolean;
}

const inScope = ({ linkId, since, bots }: ClickScope) =>
  and(
    eq(clicks.linkId, linkId),
    gte(clicks.createdAt, since),
    bots ? undefined : eq(clicks.bot, false)
  );

const olderThanCursor = (cursor: ClickCursor) =>
  or(
    lt(clicks.createdAt, cursor.createdAt),
    and(eq(clicks.createdAt, cursor.createdAt), lt(clicks.id, cursor.id))
  );

const inCountry = (country: string) =>
  country === UNKNOWN_COUNTRY
    ? or(
        inArray(clicks.country, [...UNPLACED_COUNTRIES]),
        isNull(clicks.country)
      )
    : eq(clicks.country, country);

const ONE_CLICK_TO_TELL_IF_MORE_FOLLOW = 1;

class ClickRepository {
  constructor(private readonly db: Database) {}

  async recordBySlug(slug: string, details: ClickDetails): Promise<void> {
    await this.db.batch([
      this.db
        .update(links)
        .set({ clicks: sql`${links.clicks} + 1` })
        .where(eq(links.slug, slug)),
      this.db.insert(clicks).select(
        this.db
          .select({
            id: boundValueAsColumn(null, 'id'),
            linkId: links.id,
            createdAt: boundValueAsColumn(
              details.createdAt.getTime(),
              'createdAt'
            ),
            country: boundValueAsColumn(details.country, 'country'),
            region: boundValueAsColumn(details.region, 'region'),
            city: boundValueAsColumn(details.city, 'city'),
            referrer: boundValueAsColumn(details.referrer, 'referrer'),
            browser: boundValueAsColumn(details.browser, 'browser'),
            os: boundValueAsColumn(details.os, 'os'),
            device: boundValueAsColumn(details.device, 'device'),
            bot: boundValueAsColumn(details.bot ? 1 : 0, 'bot'),
            botName: boundValueAsColumn(details.botName, 'botName')
          })
          .from(links)
          .where(eq(links.slug, slug))
      )
    ]);
  }

  async findPage(
    { country, ...scope }: ClickScope & { country?: string },
    { cursor, after }: { cursor: ClickCursor | null; after: number | null }
  ): Promise<{ clicks: Click[]; hasMore: boolean }> {
    const rows = await this.db
      .select(columnsButLinkId)
      .from(clicks)
      .where(
        and(
          inScope(scope),
          country ? inCountry(country) : undefined,
          cursor ? olderThanCursor(cursor) : undefined,
          // why: ids follow the order Clicks were saved, even when a Click's time does not. SQLite reuses the newest id once its row is deleted, which only Link removal (closing the page) or the retention purge (a page open past retention) can do
          after === null ? undefined : gt(clicks.id, after)
        )
      )
      .orderBy(desc(clicks.createdAt), desc(clicks.id))
      .limit(CLICKS_PAGE_SIZE + ONE_CLICK_TO_TELL_IF_MORE_FOLLOW);

    return {
      clicks: rows.slice(0, CLICKS_PAGE_SIZE),
      hasMore: rows.length > CLICKS_PAGE_SIZE
    };
  }

  countByCountry(
    scope: ClickScope
  ): Promise<{ country: string | null; clicks: number }[]> {
    return this.db
      .select({ country: clicks.country, clicks: count() })
      .from(clicks)
      .where(inScope(scope))
      .groupBy(clicks.country);
  }

  async findTopReferrer(scope: ClickScope): Promise<string | null> {
    const [top] = await this.db
      .select({ referrer: clicks.referrer })
      .from(clicks)
      .where(and(inScope(scope), isNotNull(clicks.referrer)))
      .groupBy(clicks.referrer)
      .orderBy(desc(count()), asc(clicks.referrer))
      .limit(1);

    return top?.referrer ?? null;
  }
}

export default ClickRepository;
