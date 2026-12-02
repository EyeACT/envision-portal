/**
 * Find external datasets that point to the same Figshare item.
 *
 * Figshare gives every item a DOI without a version (always the latest version)
 * and one DOI per version, e.g. 10.6084/m9.figshare.25346203 and
 * 10.6084/m9.figshare.25346203.v1. Discovery can register several of them,
 * which shows up as duplicate datasets on the portal.
 *
 * Rows are grouped by Figshare article id, read from the DOI or the externalUrl
 * (institutional portals like *.figshare.com included). In each group the row to
 * keep is the one without a version, else the highest version, else the lowest id.
 *
 * Usage:
 *   npm run scripts:find:figshare-duplicates            # report only
 *   npm run scripts:find:figshare-duplicates -- --apply # also set duplicateOfId
 */
import "dotenv/config";
import { PrismaClient } from "../shared/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const apply = process.argv.includes("--apply");

type FigshareRef = { articleId: string; version: number | null };

// 10.6084/m9.figshare.25346203 or 10.6084/m9.figshare.25346203.v1
const FIGSHARE_DOI = /^10\.6084\/m9\.figshare\.(\d+)(?:\.v(\d+))?$/i;

const fromDoi = (doi: string | null): FigshareRef | null => {
  if (!doi) return null;
  const match = doi
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
    .match(FIGSHARE_DOI);
  if (!match) return null;
  return { articleId: match[1]!, version: match[2] ? Number(match[2]) : null };
};

// https://figshare.com/articles/dataset/<slug>/25346203[/1]
// https://<institution>.figshare.com/articles/<type>/<slug>/25346203[/1]
const fromUrl = (url: string | null): FigshareRef | null => {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== "figshare.com" && !host.endsWith(".figshare.com")) return null;

  const segments = parsed.pathname.split("/").filter(Boolean);
  if (segments[0] !== "articles") return null;

  const last = segments.at(-1);
  const previous = segments.at(-2);
  const isNumber = (s?: string) => !!s && /^\d+$/.test(s);

  if (isNumber(last) && isNumber(previous)) {
    return { articleId: previous!, version: Number(last) };
  }
  if (isNumber(last)) {
    return { articleId: last!, version: null };
  }
  return null;
};

const main = async () => {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }

  const datasets = await prisma.publishedDataset.findMany({
    where: { external: true },
    select: {
      id: true,
      title: true,
      doi: true,
      externalUrl: true,
      duplicateOfId: true,
    },
    orderBy: { id: "asc" },
  });

  type Entry = (typeof datasets)[number] & FigshareRef;
  const groups = new Map<string, Entry[]>();

  for (const ds of datasets) {
    const doiRef = fromDoi(ds.doi);
    const urlRef = fromUrl(ds.externalUrl);
    const ref = doiRef ?? urlRef;
    if (!ref) continue;

    // The DOI decides the article id; the URL fills in a version the DOI lacks
    const version = doiRef ? doiRef.version : (urlRef?.version ?? null);
    const entry: Entry = { ...ds, articleId: ref.articleId, version };

    if (!groups.has(ref.articleId)) groups.set(ref.articleId, []);
    groups.get(ref.articleId)!.push(entry);
  }

  const duplicateGroups = [...groups.values()].filter((g) => g.length > 1);

  console.log(
    `Checked ${datasets.length} external dataset(s), ${groups.size} Figshare item(s).\n`,
  );

  if (duplicateGroups.length === 0) {
    console.log("No Figshare duplicates found.");
    return;
  }

  const pickKeeper = (group: Entry[]) =>
    [...group].sort((a, b) => {
      // No version first, then highest version, then lowest id
      if (a.version === null && b.version !== null) return -1;
      if (b.version === null && a.version !== null) return 1;
      if (a.version !== b.version) return (b.version ?? 0) - (a.version ?? 0);
      return a.id - b.id;
    })[0]!;

  const updates: { id: number; duplicateOfId: number }[] = [];
  let alreadyMarked = 0;
  let conflicting = 0;

  for (const group of duplicateGroups) {
    const keeper = pickKeeper(group);
    console.log(`Figshare item ${group[0]!.articleId}: "${keeper.title}"`);

    for (const ds of group) {
      const label = ds.version === null ? "latest" : `v${ds.version}`;
      let status: string;

      if (ds.id === keeper.id) {
        status = "keep";
      } else if (ds.duplicateOfId === keeper.id) {
        status = "already marked";
        alreadyMarked++;
      } else if (ds.duplicateOfId !== null) {
        status = `marked as duplicate of ${ds.duplicateOfId}, expected ${keeper.id}`;
        conflicting++;
      } else {
        status = `duplicate of ${keeper.id}`;
        updates.push({ id: ds.id, duplicateOfId: keeper.id });
      }

      console.log(
        `  ID ${String(ds.id).padEnd(6)} ${label.padEnd(7)} ${(ds.doi ?? "(no DOI)").padEnd(40)} ${status}`,
      );
    }
    console.log();
  }

  console.log(
    `Found ${duplicateGroups.length} Figshare item(s) with duplicates: ` +
      `${updates.length} to mark, ${alreadyMarked} already marked` +
      (conflicting ? `, ${conflicting} marked differently (left as is)` : "") +
      ".",
  );

  if (updates.length === 0) return;

  if (!apply) {
    console.log("\nRun with --apply to set duplicateOfId on the rows to mark.");
    return;
  }

  await prisma.$transaction(
    updates.map((u) =>
      prisma.publishedDataset.update({
        where: { id: u.id },
        data: { duplicateOfId: u.duplicateOfId },
      }),
    ),
  );
  console.log(`\nMarked ${updates.length} dataset(s) as duplicates.`);
};

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
