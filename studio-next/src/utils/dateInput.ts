// On screen a date is always day/month/year. The API keeps YYYY-MM-DD.

const ISO = /^(\d{4})-(\d{2})-(\d{2})/;

export const toDateText = (value: string) => {
  const [, year, month, day] = ISO.exec(value) ?? [];
  return year ? `${day}/${month}/${year}` : "";
};

/** YYYY-MM-DD, or empty when the date is incomplete or does not exist. */
export function parseDateText(text: string): string {
  const [, day, month, year] =
    /^(\d{1,2})\/(\d{1,2})\/((?:19|2\d)\d{2})$/.exec(toDateText(text) || text) ?? [];
  if (!year) return "";
  const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const date = new Date(`${iso}T00:00:00Z`);
  // JavaScript reads 31 February as a day in March, so compare it back.
  const isReal = !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso);
  return isReal ? iso : "";
}

/** Slashes are added as you type, so digits are enough. */
export function completeDate(typed: string, before: string): string {
  if (toDateText(typed)) return toDateText(typed);
  const text = typed.replace(/[-. ]/g, "/").replace(/[^\d/]/g, "").replace(/\/{2,}/g, "/").slice(0, 10);
  if (/^\d{8}$/.test(text)) return `${text.slice(0, 2)}/${text.slice(2, 4)}/${text.slice(4)}`;
  const isAdding = text.length > before.length;
  return isAdding && /^(\d{2}|\d{1,2}\/\d{2})$/.test(text) ? `${text}/` : text;
}
