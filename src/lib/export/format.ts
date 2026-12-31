/**
 * The version of the file with a user's data. Raise it when a change could break
 * a program that reads the file, and teach src/lib/import/read-file.ts to read
 * the new version as well as the old ones.
 */
export const FORMAT_VERSION = 1;
