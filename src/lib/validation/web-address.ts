/**
 * Returns a full web address, or null. Addresses are shown as links, so only
 * http and https are allowed: a javascript: link would run code.
 */
export function parseWebAddress(value: string): string | null {
  const address = /^[a-z][a-z\d+.-]*:\/\//i.test(value)
    ? value
    : `https://${value}`;
  if (!URL.canParse(address)) return null;

  const url = new URL(address);
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password || !url.hostname.includes(".")) return null;
  return url.href;
}
