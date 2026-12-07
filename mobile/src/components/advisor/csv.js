/* CSV text built on the phone, as frontend/src/lib/csv.js builds it in the browser. */

function cell(value) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * CSV for `rows`, one line per row. `columns` is [{ header, value: (row) => any }],
 * and every cell is quoted when it holds a comma, a quote or a line break.
 */
export function toCsv(columns, rows) {
  const lines = [columns.map((column) => cell(column.header)).join(",")];
  for (const row of rows) {
    lines.push(columns.map((column) => cell(column.value(row))).join(","));
  }
  return `${lines.join("\r\n")}\r\n`;
}
