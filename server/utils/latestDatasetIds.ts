import type { PrismaClient } from "../../shared/generated/client";

/**
 * Ids of the latest version of each published dataset. The catalog and the
 * metrics both count from this list, so their totals always agree.
 *
 * Latest means newest created, then highest id. Not just the highest id, since
 * external versions (e.g. Figshare v1, v2, v3) aren't registered in order.
 */
export const getLatestDatasetIds = async (
  client: PrismaClient,
): Promise<number[]> => {
  const rows = await client.$queryRaw<{ id: number }[]>`
    SELECT DISTINCT ON ("canonicalId") id
    FROM "PublishedDataset"
    WHERE "duplicateOfId" IS NULL
    ORDER BY "canonicalId", created DESC, id DESC
  `;

  return rows.map((row) => row.id);
};
