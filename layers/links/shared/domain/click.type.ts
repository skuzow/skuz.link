import type { z } from 'zod';
import type { ClickRangeSchema, ClicksQuerySchema } from './click.schema';

export interface Click {
  id: number;
  createdAt: Date;
  country: string | null;
  region: string | null;
  city: string | null;
  referrer: string | null;
  browser: string | null;
  os: string | null;
  device: string | null;
  bot: boolean;
  botName: string | null;
}

export type ClickDetails = Omit<Click, 'id'>;

export type ClickClient = Pick<
  Click,
  'browser' | 'os' | 'device' | 'bot' | 'botName'
>;

export type ClickRange = z.infer<typeof ClickRangeSchema>;

export type ClicksQuery = z.infer<typeof ClicksQuerySchema>;

export type ClickFilter = Pick<ClicksQuery, 'range' | 'bots'>;

export type ClickListFilter = Pick<ClicksQuery, 'range' | 'bots' | 'country'>;

export type ClickCursor = Pick<Click, 'createdAt' | 'id'>;

export interface ClicksPage {
  clicks: Click[];
  cursor: string | null;
}

export interface CountryClicks {
  country: string;
  clicks: number;
}

export interface LinkStatistics {
  rangeClicks: number;
  clickCount: number;
  countries: number;
  topReferrer: string | null;
  countryClicks: CountryClicks[];
}
