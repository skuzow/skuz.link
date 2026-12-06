import type { ClickClient } from '#layers/links/shared/domain/click.type';
import { getPattern, isbot } from 'isbot';
import {
  CLICK_OTHER,
  CLICK_TEXT_MAX
} from '#layers/links/shared/domain/click.constant';

const EVERY_ISBOT_MATCH = new RegExp(
  getPattern().source,
  `${getPattern().flags}g`
);

const USER_AGENT_PART = /[^\s;(),]+/g;

const URL_MAIL_OR_HTTP_LIBRARY = /:\/\/|@|^\+|^https?\b/i;

const VERSIONED_PRODUCT_BUT_MOZILLA = /^(?!Mozilla\/)[A-Za-z][\w.-]*\//;

const productNameWithoutVersion = (part: string): string | null =>
  part.split('/')[0]?.slice(0, CLICK_TEXT_MAX) || null;

const readBotNameFromFirstMatchingProduct = (
  userAgent: string
): string | null => {
  const parts = [...userAgent.matchAll(USER_AGENT_PART)]
    .map((part) => ({
      text: part[0],
      start: part.index,
      end: part.index + part[0].length
    }))
    .filter(({ text }) => !URL_MAIL_OR_HTTP_LIBRARY.test(text));

  for (const match of userAgent.matchAll(EVERY_ISBOT_MATCH)) {
    const part = parts.find(
      ({ start, end }) => start <= match.index && match.index < end
    );
    const name = part && productNameWithoutVersion(part.text);
    if (name) return name;
  }

  const product = parts.find(({ text }) =>
    VERSIONED_PRODUCT_BUT_MOZILLA.test(text)
  );
  return product ? productNameWithoutVersion(product.text) : null;
};

const BROWSER_RULES_MOST_SPECIFIC_FIRST: [RegExp, string][] = [
  [/\bEdg(?:e|A|iOS)?\//, 'Edge'],
  [/\bOPR\/|\bOPT\/|\bOPiOS\/|\bOpera\b/, 'Opera'],
  [/\bSamsungBrowser\//, 'Samsung Internet'],
  [/\b(?:Firefox|FxiOS)\//, 'Firefox'],
  [/\b(?:Chrome|CriOS)\//, 'Chrome'],
  [/\bVersion\/[\d.]+ .*\bSafari\//, 'Safari']
];

const OS_RULES: [RegExp, string][] = [
  [/\biPad\b/, 'iPadOS'],
  [/\b(?:iPhone|iPod)\b/, 'iOS'],
  [/\bAndroid\b/, 'Android'],
  [/\bCrOS\b/, 'ChromeOS'],
  [/\bWindows\b/, 'Windows'],
  [/\bMac(?:intosh| OS X)\b/, 'macOS'],
  [/\bLinux\b/, 'Linux']
];

const DESKTOP_OSES: ReadonlySet<string> = new Set([
  'Windows',
  'macOS',
  'Linux',
  'ChromeOS'
]);

const readDevice = (userAgent: string, os: string): string => {
  if (os === 'iPadOS' || /\bTablet\b/.test(userAgent)) return 'Tablet';
  if (os === 'iOS' || /\bMobile\b/.test(userAgent)) return 'Mobile';
  if (os === 'Android') return 'Tablet';
  if (DESKTOP_OSES.has(os)) return 'Desktop';
  return CLICK_OTHER;
};

const firstMatch = (userAgent: string, rules: [RegExp, string][]): string =>
  rules.find(([pattern]) => pattern.test(userAgent))?.[1] ?? CLICK_OTHER;

export const readClickClient = (userAgent: string | undefined): ClickClient => {
  if (!userAgent || isbot(userAgent)) {
    return {
      browser: null,
      os: null,
      device: null,
      bot: true,
      botName: userAgent ? readBotNameFromFirstMatchingProduct(userAgent) : null
    };
  }

  const os = firstMatch(userAgent, OS_RULES);

  return {
    browser: firstMatch(userAgent, BROWSER_RULES_MOST_SPECIFIC_FIRST),
    os,
    device: readDevice(userAgent, os),
    bot: false,
    botName: null
  };
};
