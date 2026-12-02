/**
 * Short public form of a name for screens others can see (e.g. a projected
 * check-in counter): first name and last initial. "Olivia Organiser" → "Olivia O."
 */
export function shortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Someone";
  const first = parts[0];
  if (parts.length === 1) return first;
  const last = parts[parts.length - 1];
  return `${first} ${last.charAt(0).toUpperCase()}.`;
}
