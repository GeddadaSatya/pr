/**
 * RFC-4180 compliant CSV serialization and safe browser Blob download utilities.
 * Mitigates spreadsheet formula injection and prevents `#` fragment truncation from data URLs.
 */

const FORMULA_TRIGGER_RE = /^[\t\r ]*[=+\-@]/;

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }

  let str = String(value);
  // Neutralize formula-injection payloads in untrusted text while keeping normal display clear
  if (FORMULA_TRIGGER_RE.test(str)) {
    str = `'${str}`;
  }

  // Always quote string fields cleanly and escape embedded double quotes
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildCsvContent(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(',');
  const bodyLines = rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(','));
  // Prepend UTF-8 BOM so Excel renders INR symbols (₹) and Telugu scripts accurately
  return `\uFEFF${[headerLine, ...bodyLines].join('\r\n')}`;
}

export function downloadCsvFile(filename: string, headers: string[], rows: unknown[][]): void {
  const csv = buildCsvContent(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
