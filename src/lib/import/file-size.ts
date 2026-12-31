/**
 * The largest data file JAT reads, in bytes. next.config.ts must allow a little
 * more. The server reads the whole file into memory.
 */
export const MAX_FILE_SIZE = 4_000_000;

export const FILE_SIZE_MESSAGE =
  "This file is too large. JAT can load files of up to 4 MB.";
