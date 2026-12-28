/**
 * Google Sheets A1 range utilities.
 *
 * Sheet titles are preserved exactly as provided.
 * This is important because some existing ASTD spreadsheet tabs
 * intentionally contain leading whitespace.
 */

export function toA1Range(sheetName: string, range: string): string {
  if (typeof sheetName !== "string" || !sheetName.trim()) {
    throw new Error("Google Sheets sheet name cannot be empty.");
  }

  const normalizedRange = range.trim();

  if (!normalizedRange) {
    throw new Error("Google Sheets A1 range cannot be empty.");
  }

  // Escape apostrophes according to Google Sheets A1 notation.
  // Do not trim sheetName: " A Tier" is an intentional tab title.
  const escapedSheetName = sheetName.replace(/'/g, "''");

  return `'${escapedSheetName}'!${normalizedRange}`;
}