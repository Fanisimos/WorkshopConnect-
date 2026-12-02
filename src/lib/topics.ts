/**
 * Topics are short free text ("SQL JOINs"). To group them, compare a
 * normalised key: lower-case, single spaces, trimmed. "SQL  joins " and
 * "sql JOINs" count as the same topic.
 */
export function topicKey(topic: string): string {
  return topic.replace(/\s+/g, " ").trim().toLowerCase();
}

/** Tidy whitespace for storage/display; empty → null. */
export function cleanTopic(topic: string | null | undefined): string | null {
  const t = (topic ?? "").replace(/\s+/g, " ").trim();
  return t.length ? t : null;
}

/**
 * The topic a student picked: the "Other" text box wins over a selected chip,
 * so typing something always counts.
 */
export function chosenTopic(selected: string | undefined, other: string | undefined): string | null {
  return cleanTopic(other) ?? cleanTopic(selected === "__other" ? "" : selected);
}

/**
 * Topic from a "?topic=" link (Plan follow-up). Untrusted: tidied, commas
 * removed (the focus-topics field is comma-separated) and capped at 80 chars.
 */
export function topicFromQuery(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return cleanTopic(value.replace(/[,\n\r]/g, " ").slice(0, 80));
}

/** Focus topics of a workshop that match any of the given topic keys, in the workshop's spelling. */
export function matchingTopics(focusTopics: string[], wanted: Set<string>): string[] {
  return focusTopics.filter((t) => wanted.has(topicKey(t)));
}
