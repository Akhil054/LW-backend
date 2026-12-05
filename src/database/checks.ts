import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { FIELD_LIMITS } from '../constants/validation.constants.js';

/**
 * CHECK constraints shared by the submission tables: a safety net under the API's validation,
 * for rows written by anything other than the API (a script, a manual fix, a future bug).
 * Limits come from the API's own constants so the two never drift apart. PostgreSQL's
 * char_length counts code points, exactly like Zod's string min/max, so both agree on emoji.
 * A NULL value passes every check, so optional columns are only checked when filled in.
 */

type Column = { name: string };

const quoted = (column: Column) => `"${column.name}"`;

export const inList = (values: readonly string[]) => values.map((value) => `'${value}'`).join(', ');

export const inListCheck = (name: string, column: Column, values: readonly string[]) =>
  check(name, sql.raw(`${quoted(column)} in (${inList(values)})`));

export const maxLengthCheck = (name: string, column: Column, max: number) =>
  check(name, sql.raw(`char_length(${quoted(column)}) <= ${max}`));

export const lengthBetweenCheck = (name: string, column: Column, min: number, max: number) =>
  check(name, sql.raw(`char_length(${quoted(column)}) between ${min} and ${max}`));

export const digitsCheck = (name: string, column: Column, min: number, max: number) =>
  check(name, sql.raw(`${quoted(column)} ~ '^[0-9]{${min},${max}}$'`));

/** Name, email and phone checks every submission table has (migration 0003). */
export const personChecks = (
  table: string,
  columns: { fullName: Column; email: Column; phoneNumber: Column }
) => [
  lengthBetweenCheck(
    `${table}_full_name_length_check`,
    columns.fullName,
    FIELD_LIMITS.NAME_MIN,
    FIELD_LIMITS.NAME_MAX
  ),
  maxLengthCheck(`${table}_email_length_check`, columns.email, FIELD_LIMITS.EMAIL_MAX),
  digitsCheck(
    `${table}_phone_number_digits_check`,
    columns.phoneNumber,
    FIELD_LIMITS.PHONE_INTL_MIN,
    FIELD_LIMITS.PHONE_INTL_MAX
  ),
];

export const companyLengthCheck = (table: string, column: Column) =>
  lengthBetweenCheck(
    `${table}_company_name_length_check`,
    column,
    FIELD_LIMITS.COMPANY_MIN,
    FIELD_LIMITS.COMPANY_MAX
  );

export const phonePairCheck = (table: string, countryCode: AnyPgColumn, phoneNumber: AnyPgColumn) =>
  check(`${table}_phone_pair_check`, sql`(${countryCode} is null) = (${phoneNumber} is null)`);
