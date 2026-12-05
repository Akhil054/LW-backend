import { z } from 'zod';
import {
  CUSTOMER_LIMITS as LIMITS,
  CUSTOMER_RESULT_ICONS,
  CUSTOMER_STATUSES,
  type CustomerLogoType,
} from '../../constants/customer.constants.js';
import { CUSTOMER_MESSAGES as MESSAGES } from '../../constants/messages.constants.js';
import { PRODUCT_SLUGS } from '../../constants/product.constants.js';
import { PATTERNS } from '../../constants/validation.constants.js';
import { detectLogoType } from '../../common/helpers/file-signature.helper.js';

const text = (min: number, max: number, message: string) =>
  z.string({ error: message }).trim().min(min, message).max(max, message);

/** A list of paragraphs or points: each trimmed, blank rows dropped (an empty row left in the form). */
const textList = (
  limits: { min: number; max: number; itemMax: number },
  messages: { count: string; itemLength: string }
) =>
  z
    .array(z.string({ error: messages.itemLength }), { error: messages.count })
    .transform((items) => items.map((item) => item.trim()).filter((item) => item !== ''))
    .pipe(
      z
        .array(z.string().max(limits.itemMax, messages.itemLength))
        .min(limits.min, messages.count)
        .max(limits.max, messages.count)
    );

const resultSchema = z.object({
  title: text(1, LIMITS.RESULT_TITLE_MAX, MESSAGES.RESULT_TITLE_LENGTH),
  description: text(1, LIMITS.RESULT_DESCRIPTION_MAX, MESSAGES.RESULT_DESCRIPTION_LENGTH),
  icon: z.enum(CUSTOMER_RESULT_ICONS, { error: MESSAGES.RESULT_ICON_INVALID }),
});

/**
 * Everything an admin fills in on the customer form. The slug is made from the name on create
 * and never changes; the logo is uploaded on its own (customerLogoSchema). A missing display
 * order means "after the last customer" on create and "unchanged" on update.
 */
export const customerContentSchema = z.object({
  name: text(LIMITS.NAME_MIN, LIMITS.NAME_MAX, MESSAGES.NAME_LENGTH),
  industry: text(LIMITS.INDUSTRY_MIN, LIMITS.INDUSTRY_MAX, MESSAGES.INDUSTRY_LENGTH),
  productSlug: z.enum(PRODUCT_SLUGS, { error: MESSAGES.PRODUCT_INVALID }),
  outcome: text(LIMITS.OUTCOME_MIN, LIMITS.OUTCOME_MAX, MESSAGES.OUTCOME_LENGTH),
  summary: text(LIMITS.SUMMARY_MIN, LIMITS.SUMMARY_MAX, MESSAGES.SUMMARY_LENGTH),
  challenge: textList(
    {
      min: LIMITS.CHALLENGE_ITEMS_MIN,
      max: LIMITS.CHALLENGE_ITEMS_MAX,
      itemMax: LIMITS.CHALLENGE_ITEM_MAX,
    },
    { count: MESSAGES.CHALLENGE_COUNT, itemLength: MESSAGES.CHALLENGE_ITEM_LENGTH }
  ),
  delivered: textList(
    {
      min: LIMITS.DELIVERED_ITEMS_MIN,
      max: LIMITS.DELIVERED_ITEMS_MAX,
      itemMax: LIMITS.DELIVERED_ITEM_MAX,
    },
    { count: MESSAGES.DELIVERED_COUNT, itemLength: MESSAGES.DELIVERED_ITEM_LENGTH }
  ),
  results: z
    .array(resultSchema, { error: MESSAGES.RESULTS_COUNT })
    .min(LIMITS.RESULTS_MIN, MESSAGES.RESULTS_COUNT)
    .max(LIMITS.RESULTS_MAX, MESSAGES.RESULTS_COUNT),
  displayOrder: z
    .number({ error: MESSAGES.DISPLAY_ORDER_INVALID })
    .int(MESSAGES.DISPLAY_ORDER_INVALID)
    .min(0, MESSAGES.DISPLAY_ORDER_INVALID)
    .max(LIMITS.DISPLAY_ORDER_MAX, MESSAGES.DISPLAY_ORDER_INVALID)
    .optional(),
});

const statusSchema = z.enum(CUSTOMER_STATUSES, { error: MESSAGES.STATUS_INVALID });

/** Create: the content plus the starting status (a draft unless published straight away). */
export const createCustomerSchema = customerContentSchema.extend({
  status: statusSchema.default('draft'),
});

export const customerStatusSchema = z.object({ status: statusSchema });

export interface CustomerLogoFile {
  mimeType: CustomerLogoType;
  sizeBytes: number;
  data: Buffer;
}

/**
 * The logo travels inside the JSON body as Base64. It is decoded once, then checked for size
 * and for real PNG, JPEG or WebP content (magic bytes); its type is taken from that content.
 */
export const customerLogoSchema = z
  .object(
    { contentBase64: z.string({ error: MESSAGES.LOGO_REQUIRED }) },
    { error: MESSAGES.LOGO_REQUIRED }
  )
  .transform((logo, ctx): CustomerLogoFile => {
    const encoded = logo.contentBase64.trim();
    if (encoded === '' || !PATTERNS.BASE64.test(encoded)) {
      ctx.addIssue({ code: 'custom', message: MESSAGES.LOGO_REQUIRED, path: ['contentBase64'] });
      return z.NEVER;
    }
    const data = Buffer.from(encoded, 'base64');
    if (data.length > LIMITS.LOGO_MAX_BYTES) {
      ctx.addIssue({ code: 'custom', message: MESSAGES.LOGO_TOO_LARGE, path: ['contentBase64'] });
      return z.NEVER;
    }
    const mimeType = detectLogoType(data);
    if (!mimeType) {
      ctx.addIssue({ code: 'custom', message: MESSAGES.LOGO_TYPE, path: ['contentBase64'] });
      return z.NEVER;
    }
    return { mimeType, sizeBytes: data.length, data };
  });

export type CustomerContentInput = z.infer<typeof customerContentSchema>;
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
