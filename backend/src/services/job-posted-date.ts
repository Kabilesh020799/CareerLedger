/** When a posting went live, as a `YYYY-MM-DD` day. */
export type PostedDate = {
  day: string;
  /** True when the day was worked out from wording such as "2 days ago". */
  approximate: boolean;
};

const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const monthName = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
const isoDate = /^(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/;
const numericMonthFirst = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\b/;
const monthFirst = new RegExp(`^${monthName}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, "i");
const dayFirst = new RegExp(`^(\\d{1,2})(?:st|nd|rd|th)?\\s+${monthName},?\\s+(\\d{4})\\b`, "i");
const relativeAge = /^(?:~|about\s+)?\s*(\d{1,3})\s*(minute|min|hour|hr|day|week)s?\s+ago\b(?:\s*\(([^)]*)\))?/i;
/** "Posted Dec 21, 2026" or "posted on: 2 days ago"; reposts are not the original posting date. */
const postedMention = /(?<!re-)\bposted(?:\s+on)?:?\s+/gi;

/** Formats a calendar day, or returns null for impossible dates such as February 30. */
function calendarDay(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date.toISOString().slice(0, 10) : null;
}

function absoluteDay(value: string) {
  const iso = isoDate.exec(value);
  if (iso) return calendarDay(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const numeric = numericMonthFirst.exec(value);
  if (numeric) return calendarDay(Number(numeric[3]), Number(numeric[1]), Number(numeric[2]));
  const named = monthFirst.exec(value);
  if (named) return calendarDay(Number(named[3]), months.indexOf(named[1].toLowerCase()) + 1, Number(named[2]));
  const reversed = dayFirst.exec(value);
  if (reversed) return calendarDay(Number(reversed[3]), months.indexOf(reversed[2].toLowerCase()) + 1, Number(reversed[1]));
  return null;
}

/**
 * Reads a posting date from the start of `value`. Ages such as "2 days ago" are
 * counted back from the day the job was found, so they need `dateFound`; ages
 * under a day count as the day found because the sheet has no time of day.
 */
export function parsePostedDate(value: string, dateFound: string | null): PostedDate | null {
  const text = value.trim();
  const day = absoluteDay(text);
  if (day) return { day, approximate: false };

  const age = relativeAge.exec(text);
  if (!age) return null;
  const stated = age[3] ? absoluteDay(age[3].trim()) : null;
  if (stated) return { day: stated, approximate: false };
  const found = dateFound ? absoluteDay(dateFound) : null;
  if (!found) return null;
  const unit = age[2].toLowerCase();
  const days = unit === "week" ? Number(age[1]) * 7 : unit === "day" ? Number(age[1]) : 0;
  const posted = new Date(`${found}T00:00:00Z`);
  posted.setUTCDate(posted.getUTCDate() - days);
  return { day: posted.toISOString().slice(0, 10), approximate: true };
}

/** Finds the first "posted …" mention in a job description that states a date. */
export function findPostedDate(description: string, dateFound: string | null): PostedDate | null {
  for (const mention of description.matchAll(postedMention)) {
    const posted = parsePostedDate(description.slice(mention.index + mention[0].length), dateFound);
    if (posted) return posted;
  }
  return null;
}
