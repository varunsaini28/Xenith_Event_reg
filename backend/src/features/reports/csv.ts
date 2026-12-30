// Stops spreadsheet formula injection from user-typed fields.
export const csvSafe = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);
export const csvCell = (s: string) => (/[",\r\n]|^\s/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
export const time = (d: Date | null) => (d ? d.toISOString().replace(/\.\d{3}Z$/, 'Z') : '');
