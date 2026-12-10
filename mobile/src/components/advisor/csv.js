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

/** The roster's CSV columns, as the website's Download CSV writes them (RosterTable.jsx). */
export const ROSTER_COLUMNS = [
  { header: "Name", value: (row) => row.name },
  { header: "Email", value: (row) => row.email },
  { header: "Class year", value: (row) => row.classYear ?? "" },
  { header: "Profiles", value: (row) => row.submissions },
  { header: "Applications", value: (row) => row.applications },
  { header: "Offers", value: (row) => row.offers },
  { header: "Sessions", value: (row) => row.appointments },
  { header: "Conversations", value: (row) => row.conversations },
  { header: "Resume", value: (row) => (row.resume ? "Yes" : "No") },
];
