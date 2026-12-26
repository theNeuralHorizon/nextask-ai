/** The due date a task's text asks for, or null when it names none. */
export function parseDue(text: string, now = new Date()): Date | null {
  const endOfDay = /\b(eod|tonight)\b/i.test(text);
  const due = new Date(now);
  if (/\btomorrow\b/i.test(text)) {
    due.setDate(due.getDate() + 1);
    due.setHours(endOfDay ? 18 : 9, 0, 0, 0);
  } else if (/\bnext week\b/i.test(text)) {
    due.setDate(due.getDate() + ((8 - due.getDay()) % 7 || 7));
    due.setHours(9, 0, 0, 0);
  } else if (endOfDay) {
    due.setHours(now.getHours() < 18 ? 18 : 23, 59, 0, 0);
    if (now.getHours() < 18) due.setMinutes(0);
  } else {
    return null;
  }
  return due;
}

export function formatDue(due: Date): string {
  return due.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}
