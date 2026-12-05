/** Cells starting with these are run as formulas by Excel / Sheets (CSV formula injection). */
const FORMULA_START = /^[=+\-@\t\r]/;
/** Quotes every cell, doubles inner quotes, and defuses formulas with a leading apostrophe. */
export const csvCell = (value) => {
    const text = value instanceof Date ? value.toISOString() : value == null ? '' : String(value);
    const safe = FORMULA_START.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
};
/** UTF-8 with a byte-order mark so Excel shows non-English names correctly. */
export const toCsv = (header, rows) => `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
//# sourceMappingURL=csv.helper.js.map