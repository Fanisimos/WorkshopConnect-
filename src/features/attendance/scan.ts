const CHECK_IN_PATH = /^\/check-in\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i;

/**
 * What the in-app scanner may do with a QR code's text: only follow one of
 * OUR check-in links, as a path on this site. Anything else (another website,
 * a different page, plain text) returns null, so a scanned code can never
 * send the student somewhere else.
 */
export function checkInPathFromScan(text: string, allowedHosts: string[]): string | null {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!allowedHosts.map((h) => h.toLowerCase()).includes(url.host.toLowerCase())) return null;
  const match = url.pathname.match(CHECK_IN_PATH);
  return match ? `/check-in/${match[1].toLowerCase()}` : null;
}
