import { Prisma } from "@/generated/prisma/client";

/**
 * Whether the database refused a change because of a link between records: the
 * linked record does not exist, or a record to delete is still in use.
 */
export function isForeignKeyError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2003"
  );
}

/** Whether the database refused a record because it exists already. */
export function isUniqueError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}
