const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

/** Check IDs from URLs with this first: PostgreSQL fails on any other text. */
export function isUuid(value: string): boolean {
  return UUID.test(value);
}
