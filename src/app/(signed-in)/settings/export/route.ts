import { requireUser } from "@/lib/auth/session";
import { exportWorkspace } from "@/lib/export/export-workspace";

/** Downloads the signed-in user's data as a JSON file. */
export async function GET() {
  const user = await requireUser();
  const data = await exportWorkspace(user.id);
  const day = data.exportedAt.toISOString().slice(0, 10);

  // Indented, so that people can read it too.
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="jat-data-${day}.json"`,
      // Personal data must not stay in a cache.
      "cache-control": "private, no-store",
    },
  });
}
