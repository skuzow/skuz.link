import { z } from 'zod';

import { CLICK_RANGE_DEFAULT, CLICK_RANGES } from './click.constant';
import { decodeClickCursor } from './click.cursor';

export const ClickRangeSchema = z.enum(CLICK_RANGES);

export const ClickCountrySchema = z.string().regex(/^[A-Z]{2}$/);

const ClickCursorFromServerSchema = z
  .string()
  .refine((value) => decodeClickCursor(value) !== null);

const PositiveClickIdSchema = z
  .string()
  .regex(/^[1-9]\d{0,14}$/)
  .transform(Number);

export const ClicksQuerySchema = z.object({
  range: ClickRangeSchema.default(CLICK_RANGE_DEFAULT),
  bots: z.stringbool({ truthy: ['true'], falsy: ['false'] }).default(false),
  country: ClickCountrySchema.optional(),
  cursor: ClickCursorFromServerSchema.optional(),
  after: PositiveClickIdSchema.optional()
});
