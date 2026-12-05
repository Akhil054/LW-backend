import { sql } from 'drizzle-orm';
import { check } from 'drizzle-orm/pg-core';
import { FIELD_LIMITS } from '../constants/validation.constants.js';
const quoted = (column) => `"${column.name}"`;
export const inList = (values) => values.map((value) => `'${value}'`).join(', ');
export const inListCheck = (name, column, values) => check(name, sql.raw(`${quoted(column)} in (${inList(values)})`));
export const maxLengthCheck = (name, column, max) => check(name, sql.raw(`char_length(${quoted(column)}) <= ${max}`));
export const lengthBetweenCheck = (name, column, min, max) => check(name, sql.raw(`char_length(${quoted(column)}) between ${min} and ${max}`));
/** Digits only (the API stores the national number without spaces or the country code). */
export const digitsCheck = (name, column, min, max) => check(name, sql.raw(`${quoted(column)} ~ '^[0-9]{${min},${max}}$'`));
/** Name, email and phone checks every submission table has (migration 0003). */
export const personChecks = (table, columns) => [
    lengthBetweenCheck(`${table}_full_name_length_check`, columns.fullName, FIELD_LIMITS.NAME_MIN, FIELD_LIMITS.NAME_MAX),
    maxLengthCheck(`${table}_email_length_check`, columns.email, FIELD_LIMITS.EMAIL_MAX),
    digitsCheck(`${table}_phone_number_digits_check`, columns.phoneNumber, FIELD_LIMITS.PHONE_INTL_MIN, FIELD_LIMITS.PHONE_INTL_MAX),
];
export const companyLengthCheck = (table, column) => lengthBetweenCheck(`${table}_company_name_length_check`, column, FIELD_LIMITS.COMPANY_MIN, FIELD_LIMITS.COMPANY_MAX);
/** Country code and number are stored together or not at all. */
export const phonePairCheck = (table, countryCode, phoneNumber) => check(`${table}_phone_pair_check`, sql `(${countryCode} is null) = (${phoneNumber} is null)`);
//# sourceMappingURL=checks.js.map