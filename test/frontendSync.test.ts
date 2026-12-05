import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CUSTOMER_LIMITS, CUSTOMER_RESULT_ICONS } from '../src/constants/customer.constants.js';
import { COUNTRY_CODE_VALUES, ENQUIRY_TYPE_VALUES } from '../src/constants/enquiry.constants.js';
import {
  PRODUCT_NOT_SURE,
  PRODUCT_SLUGS,
  SERVICE_SLUGS,
} from '../src/constants/product.constants.js';
import { FIELD_LIMITS } from '../src/constants/validation.constants.js';
import { CUSTOMER_MESSAGES, VALIDATION_MESSAGES } from '../src/constants/messages.constants.js';

/**
 * Guards the API contract against drift: the website and the API must agree on which
 * products/services can be requested, the enquiry types, country codes, limits and messages,
 * and the icons a customer result may use. The admin panel must offer the same customer icons
 * and products and check the same customer limits with the same wording.
 * (Job openings and customers themselves are not compared: they live in the database.)
 * Each block is skipped when that project is not checked out next to this one.
 */
const WEB_ROOT = path.resolve(import.meta.dirname, '../../leadwisdom-website-web');
const hasWebsite = existsSync(path.join(WEB_ROOT, 'src/data/records'));
const ADMIN_ROOT = path.resolve(import.meta.dirname, '../../leadwisdom-admin-web');
const hasAdmin = existsSync(path.join(ADMIN_ROOT, 'src/constants/adminConstants.ts'));

const slugsIn = (folder: string): string[] =>
  readdirSync(path.join(WEB_ROOT, 'src/data/records', folder))
    .filter((file) => file.endsWith('.ts') && file !== 'index.ts')
    .flatMap((file) =>
      [
        ...readFileSync(path.join(WEB_ROOT, 'src/data/records', folder, file), 'utf8').matchAll(
          /^\s{2}urlId: '([a-z0-9-]+)',$/gm
        ),
      ].map((match) => match[1] ?? '')
    );

const importModule = async <T>(root: string, relativePath: string): Promise<T> =>
  (await import(pathToFileURL(path.join(root, relativePath)).href)) as T;
const importWebModule = <T>(relativePath: string) => importModule<T>(WEB_ROOT, relativePath);

describe.skipIf(!hasWebsite)('in sync with leadwisdom-website-web', () => {
  it('accepts exactly the products the website offers', () => {
    expect(slugsIn('products').sort()).toEqual([...PRODUCT_SLUGS].sort());
  });

  it('accepts exactly the services the website offers', () => {
    expect(slugsIn('services').sort()).toEqual([...SERVICE_SLUGS].sort());
  });

  it('uses the same "not sure" value, enquiry types and country codes', async () => {
    const web = await importWebModule<{
      PRODUCT_NOT_SURE: { value: string };
      ENQUIRY_TYPE_VALUES: string[];
      COUNTRY_CODE_VALUES: string[];
    }>('src/constants/enquiryConstants.ts');
    expect(web.PRODUCT_NOT_SURE.value).toBe(PRODUCT_NOT_SURE);
    expect(web.ENQUIRY_TYPE_VALUES).toEqual([...ENQUIRY_TYPE_VALUES]);
    expect(web.COUNTRY_CODE_VALUES).toEqual([...COUNTRY_CODE_VALUES]);
  });

  it('uses the same field limits and error messages', async () => {
    const web = await importWebModule<{
      FIELD_LIMITS: Record<string, number>;
      VALIDATION_MESSAGES: Record<string, string>;
    }>('src/constants/validationConstants.ts');
    for (const [key, value] of Object.entries(web.FIELD_LIMITS)) {
      if (key === 'COUNTER_WARNING_RATIO') continue; // UI-only
      expect(FIELD_LIMITS[key as keyof typeof FIELD_LIMITS], key).toBe(value);
    }
    for (const [key, message] of Object.entries(web.VALIDATION_MESSAGES)) {
      expect(VALIDATION_MESSAGES[key as keyof typeof VALIDATION_MESSAGES], key).toBe(message);
    }
  });

  it('knows the same customer result icons', async () => {
    const web = await importWebModule<{ CUSTOMER_RESULT_ICONS: string[] }>(
      'src/constants/apiConstants.ts'
    );
    expect(web.CUSTOMER_RESULT_ICONS).toEqual([...CUSTOMER_RESULT_ICONS]);
  });
});

describe.skipIf(!hasAdmin)('in sync with leadwisdom-admin-web', () => {
  const loadAdminConstants = () =>
    importModule<{
      RESULT_ICON_OPTIONS: { value: string }[];
      PRODUCT_OPTIONS: { value: string }[];
      CUSTOMER_LIMITS: Record<string, number>;
      CUSTOMER_MESSAGES: Record<string, string>;
    }>(ADMIN_ROOT, 'src/constants/adminConstants.ts');

  it('offers the same customer result icons and products', async () => {
    const admin = await loadAdminConstants();
    expect(admin.RESULT_ICON_OPTIONS.map((option) => option.value)).toEqual([
      ...CUSTOMER_RESULT_ICONS,
    ]);
    expect(admin.PRODUCT_OPTIONS.map((option) => option.value)).toEqual([...PRODUCT_SLUGS]);
  });

  it('checks the same customer limits with the same wording', async () => {
    const admin = await loadAdminConstants();
    for (const [key, value] of Object.entries(admin.CUSTOMER_LIMITS)) {
      expect(CUSTOMER_LIMITS[key as keyof typeof CUSTOMER_LIMITS], key).toBe(value);
    }
    // Field errors the admin form shows before sending must read exactly like the API's.
    // (Success toasts are worded for the admin panel and may differ.)
    const FIELD_ERRORS = [
      'NAME_LENGTH',
      'INDUSTRY_LENGTH',
      'PRODUCT_INVALID',
      'OUTCOME_LENGTH',
      'SUMMARY_LENGTH',
      'CHALLENGE_COUNT',
      'CHALLENGE_ITEM_LENGTH',
      'DELIVERED_COUNT',
      'DELIVERED_ITEM_LENGTH',
      'RESULTS_COUNT',
      'RESULT_TITLE_LENGTH',
      'RESULT_DESCRIPTION_LENGTH',
      'RESULT_ICON_INVALID',
      'DISPLAY_ORDER_INVALID',
      'LOGO_TYPE',
      'LOGO_TOO_LARGE',
    ] as const;
    for (const key of FIELD_ERRORS) {
      expect(admin.CUSTOMER_MESSAGES[key], key).toBe(CUSTOMER_MESSAGES[key]);
    }
  });
});
