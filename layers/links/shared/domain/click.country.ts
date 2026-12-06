export const UNKNOWN_COUNTRY: string = 'XX';

const TOR_COUNTRY = 'T1';

export const UNPLACED_COUNTRIES: ReadonlySet<string> = new Set([
  UNKNOWN_COUNTRY,
  TOR_COUNTRY
]);

export const toCountryKey = (country: string | null): string =>
  !country || UNPLACED_COUNTRIES.has(country) ? UNKNOWN_COUNTRY : country;
