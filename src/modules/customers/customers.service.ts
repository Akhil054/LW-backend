import {
  CUSTOMER_DISPLAY_ORDER_STEP,
  CUSTOMER_LIMITS,
  CUSTOMER_SLUG_BASE_MAX,
  type CustomerStatus,
} from '../../constants/customer.constants.js';
import type { Database } from '../../database/client.js';
import { nextFreeSlug } from '../job-openings/job-openings.service.js';
import { createCustomerRepository, type CustomerContent } from './customers.repository.js';
import type {
  CreateCustomerInput,
  CustomerContentInput,
  CustomerLogoFile,
} from './customers.validator.js';

export type CustomerResult =
  { outcome: 'ok'; id: number } | { outcome: 'not_found' | 'unchanged' | 'published' };

/** "urban-nest" from "Urban Nest"; never empty. */
export const slugFromName = (name: string): string => {
  const base = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, CUSTOMER_SLUG_BASE_MAX)
    .replace(/^-+|-+$/g, '');
  return base || 'customer';
};

/**
 * Changes whenever the row changes, so the website's logo URL (?v=) changes when a logo is
 * replaced. Null when there is no logo (the website shows a placeholder tile).
 */
const logoVersionOf = (row: { logoMimeType: string | null; updatedAt: Date }) =>
  row.logoMimeType ? String(row.updatedAt.getTime()) : null;

const contentOf = (input: CustomerContentInput): Omit<CustomerContent, 'displayOrder'> => ({
  name: input.name,
  industry: input.industry,
  productSlug: input.productSlug,
  outcome: input.outcome,
  summary: input.summary,
  challenge: input.challenge,
  delivered: input.delivered,
  results: input.results,
});

/** Customers and their case studies: managed in the admin panel, listed on the website. */
export const createCustomerService = (db: Database) => {
  const customers = createCustomerRepository(db);

  return {
    /** For the website's /customers pages: published customers in display order. */
    async listPublished() {
      return (await customers.listPublished()).map(({ logoMimeType, updatedAt, ...rest }) => ({
        ...rest,
        logoVersion: logoVersionOf({ logoMimeType, updatedAt }),
      }));
    },

    /** A published customer's logo, or undefined (unknown, not published or no logo). */
    async publishedLogo(slug: string) {
      const logo = await customers.findPublishedLogoBySlug(slug);
      return logo?.data && logo.mimeType ? { data: logo.data, mimeType: logo.mimeType } : undefined;
    },

    async listAll() {
      return (await customers.listAll()).map((row) => ({
        ...row,
        logoVersion: logoVersionOf(row),
      }));
    },

    async detail(id: number) {
      const row = await customers.findById(id);
      return row ? { ...row, logoVersion: logoVersionOf(row) } : undefined;
    },

    /** Any customer's logo (drafts included), for the admin panel's preview. */
    async logo(id: number) {
      const logo = await customers.findLogoById(id);
      return logo?.data && logo.mimeType ? { data: logo.data, mimeType: logo.mimeType } : undefined;
    },

    create: (input: CreateCustomerInput, adminId: number): Promise<CustomerResult> =>
      db.transaction(async (tx) => {
        const repository = createCustomerRepository(tx);
        await repository.lockForCreate();
        const base = slugFromName(input.name);
        const last = await repository.lastDisplayOrder();
        const displayOrder =
          input.displayOrder ??
          (last === null
            ? 0
            : Math.min(last + CUSTOMER_DISPLAY_ORDER_STEP, CUSTOMER_LIMITS.DISPLAY_ORDER_MAX));
        const id = await repository.insert({
          ...contentOf(input),
          displayOrder,
          slug: nextFreeSlug(base, await repository.slugsLike(base)),
          status: input.status,
          publishedAt: input.status === 'draft' ? null : new Date(),
          createdBy: adminId,
          updatedBy: adminId,
        });
        return { outcome: 'ok', id };
      }),

    /** Replaces the content; the slug, status and logo stay as they are. */
    update: (id: number, input: CustomerContentInput, adminId: number): Promise<CustomerResult> =>
      db.transaction(async (tx) => {
        const repository = createCustomerRepository(tx);
        if (!(await repository.lockById(id))) return { outcome: 'not_found' };
        await repository.update(id, {
          ...contentOf(input),
          ...(input.displayOrder === undefined ? {} : { displayOrder: input.displayOrder }),
          updatedBy: adminId,
        });
        return { outcome: 'ok', id };
      }),

    /** Publish, hide or move back to draft. The first publish time is kept. */
    changeStatus: (id: number, status: CustomerStatus, adminId: number): Promise<CustomerResult> =>
      db.transaction(async (tx) => {
        const repository = createCustomerRepository(tx);
        const current = await repository.lockById(id);
        if (!current) return { outcome: 'not_found' };
        if (current.status === status) return { outcome: 'unchanged' };
        await repository.update(id, {
          status,
          publishedAt: current.publishedAt ?? (status === 'draft' ? null : new Date()),
          updatedBy: adminId,
        });
        return { outcome: 'ok', id };
      }),

    /** Adds or replaces the logo. */
    uploadLogo: (id: number, logo: CustomerLogoFile, adminId: number): Promise<CustomerResult> =>
      db.transaction(async (tx) => {
        const repository = createCustomerRepository(tx);
        if (!(await repository.lockById(id))) return { outcome: 'not_found' };
        await repository.update(id, {
          logoData: logo.data,
          logoMimeType: logo.mimeType,
          logoSizeBytes: logo.sizeBytes,
          updatedBy: adminId,
        });
        return { outcome: 'ok', id };
      }),

    /** Removes the logo; the website then shows a placeholder tile. */
    removeLogo: (id: number, adminId: number): Promise<CustomerResult> =>
      db.transaction(async (tx) => {
        const repository = createCustomerRepository(tx);
        if (!(await repository.lockById(id))) return { outcome: 'not_found' };
        await repository.update(id, {
          logoData: null,
          logoMimeType: null,
          logoSizeBytes: null,
          updatedBy: adminId,
        });
        return { outcome: 'ok', id };
      }),

    /** A customer on the website must be hidden first, so nothing disappears by accident. */
    remove: (id: number): Promise<CustomerResult> =>
      db.transaction(async (tx) => {
        const repository = createCustomerRepository(tx);
        const current = await repository.lockById(id);
        if (!current) return { outcome: 'not_found' };
        if (current.status === 'published') return { outcome: 'published' };
        await repository.delete(id);
        return { outcome: 'ok', id };
      }),
  };
};

export type CustomerService = ReturnType<typeof createCustomerService>;
