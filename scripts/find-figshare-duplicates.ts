/**
 * Group the external datasets that point to the same Figshare item into one
 * dataset with versions.
 *
 * Figshare gives every item a DOI without a version (always the latest version)
 * and one DOI per version, e.g. 10.6084/m9.figshare.25346203 and
 * 10.6084/m9.figshare.25346203.v1. Discovery can register several of them,
 * which shows up as the same dataset listed several times on the portal.
 *
 * Rows are grouped by Figshare article id, read from the DOI or the externalUrl
 * (institutional portals like *.figshare.com included). In each group:
 *   - every version (v1, v2, ...) shares one canonicalId, so the portal shows them
 *     as versions of one dataset, and versionTitle is set to the version number
 *   - the row without a version is the latest version again, so it is marked as a
 *     duplicate of the latest version (or takes its place if only it has image counts)
 *   - a version registered twice keeps one row and marks the rest as duplicates
 * A group with no versioned rows keeps one row and marks the rest as duplicates.
 *
 * versionTitle is also reset on every Figshare dataset, including ones registered
 * once: the version from the DOI or URL (.v2 -> "2"). With no version there, the
 * old default "1" that older imports set on everything is cleared to "", and any
 * other value (e.g. a publisher's "002") is kept.
 * A row marked as a duplicate of a dataset outside its group (set by hand) is left
 * as it is and kept out of the group.
 *
 * Usage:
 *   npm run scripts:find:figshare-duplicates            # report only
 *   npm run scripts:find:figshare-duplicates -- --apply # write the changes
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

// The version from the DOI or URL; without one, only the old default "1" is cleared
const resetVersion = (version: number | null, current: string) =>
  version !== null ? String(version) : current === "1" ? "" : current;

type Plan = {
  duplicateOfId: number | null;
  canonicalId: string | null;
  versionTitle: string;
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
      canonicalId: true,
      versionTitle: true,
      duplicateOfId: true,
      PublishedDatasetModality: { select: { fileCount: true } },
    },
    orderBy: { id: "asc" },
  });

  type Entry = (typeof datasets)[number] & FigshareRef & { images: number };
  const groups = new Map<string, Entry[]>();

  for (const ds of datasets) {
    const doiRef = fromDoi(ds.doi);
    const urlRef = fromUrl(ds.externalUrl);
    const ref = doiRef ?? urlRef;
    if (!ref) continue;

    // The DOI decides the article id; the URL fills in a version the DOI lacks
    const version = doiRef ? doiRef.version : (urlRef?.version ?? null);
    const images = ds.PublishedDatasetModality.reduce(
      (n, m) => n + (m.fileCount ?? 0),
      0,
    );
    const entry: Entry = { ...ds, articleId: ref.articleId, version, images };

    if (!groups.has(ref.articleId)) groups.set(ref.articleId, []);
    groups.get(ref.articleId)!.push(entry);
  }

  const multiGroups = [...groups.values()].filter((g) => g.length > 1);
  const singles = [...groups.values()].filter((g) => g.length === 1).flat();

  console.log(
    `Checked ${datasets.length} external dataset(s), ${groups.size} Figshare item(s).\n`,
  );

  // Most image counts first, so counts only on one copy stay on the portal, then a
  // versioned row (it carries the version number), then the lowest id
  const best = (rows: Entry[]) =>
    [...rows].sort(
      (a, b) =>
        b.images - a.images ||
        Number(a.version === null) - Number(b.version === null) ||
        a.id - b.id,
    )[0]!;

  const planGroup = (group: Entry[]): Map<number, Plan> => {
    const plan = new Map<number, Plan>();
    const versioned = group.filter((e) => e.version !== null);

    if (versioned.length === 0) {
      const keeper = best(group);
      for (const e of group) {
        plan.set(e.id, {
          duplicateOfId: e.id === keeper.id ? null : keeper.id,
          canonicalId: e.canonicalId,
          versionTitle:
            e.id === keeper.id
              ? resetVersion(null, e.versionTitle)
              : e.versionTitle,
        });
      }
      return plan;
    }

    // Stable across runs: the group's lowest id never changes
    const canonicalId = `external-${Math.min(...group.map((e) => e.id))}`;
    const latest = Math.max(...versioned.map((e) => e.version!));

    const byVersion = new Map<number, Entry[]>();
    for (const e of versioned) {
      if (!byVersion.has(e.version!)) byVersion.set(e.version!, []);
      byVersion.get(e.version!)!.push(e);
    }
    // The row without a version is the latest version too
    const unversioned = group.filter((e) => e.version === null);
    byVersion.get(latest)!.push(...unversioned);

    for (const [version, rows] of byVersion) {
      const keeper = best(rows);
      for (const e of rows) {
        plan.set(
          e.id,
          e.id === keeper.id
            ? {
                duplicateOfId: null,
                canonicalId,
                versionTitle: String(version),
              }
            : {
                duplicateOfId: keeper.id,
                canonicalId: e.canonicalId,
                versionTitle: e.versionTitle,
              },
        );
      }
    }
    return plan;
  };

  const updates: { id: number; data: Partial<Plan> }[] = [];

  // Figshare items registered once only need their version reset
  const versionResets: Record<string, number> = {};
  for (const e of singles) {
    const versionTitle = resetVersion(e.version, e.versionTitle);
    if (e.versionTitle === versionTitle) continue;
    updates.push({ id: e.id, data: { versionTitle } });
    const change = `${JSON.stringify(e.versionTitle)} -> ${JSON.stringify(versionTitle)}`;
    versionResets[change] = (versionResets[change] ?? 0) + 1;
  }
  const singleUpdates = updates.length;
  let unchanged = 0;
  let conflicting = 0;
  let duplicates = 0;
  let versionGroups = 0;

  for (const all of multiGroups) {
    // Marks inside the group came from this script and are redone; a mark pointing elsewhere was set by hand
    const ids = new Set(all.map((e) => e.id));
    const markedElsewhere = all.filter(
      (e) => e.duplicateOfId !== null && !ids.has(e.duplicateOfId),
    );
    const group = all.filter((e) => !markedElsewhere.includes(e));
    const plan = group.length > 0 ? planGroup(group) : new Map<number, Plan>();
    const kept = [...plan.values()].filter((p) => p.duplicateOfId === null);
    if (kept.length > 1) versionGroups++;

    console.log(`Figshare item ${all[0]!.articleId}: "${all[0]!.title}"`);

    for (const e of markedElsewhere) {
      console.log(
        `  ID ${String(e.id).padEnd(6)} ${(e.version === null ? "latest" : `v${e.version}`).padEnd(7)} ${(e.doi ?? "(no DOI)").padEnd(40)} ${String(e.images).padStart(7)} images  marked as duplicate of ${e.duplicateOfId} (left as is)`,
      );
      conflicting++;
    }

    const sorted = [...group].sort(
      (a, b) =>
        (a.version ?? Infinity) - (b.version ?? Infinity) || a.id - b.id,
    );
    for (const e of sorted) {
      const p = plan.get(e.id)!;
      const label = e.version === null ? "latest" : `v${e.version}`;
      const data: Partial<Plan> = {};
      if (e.duplicateOfId !== p.duplicateOfId)
        data.duplicateOfId = p.duplicateOfId;
      if (e.canonicalId !== p.canonicalId) data.canonicalId = p.canonicalId;
      if (e.versionTitle !== p.versionTitle) data.versionTitle = p.versionTitle;

      let status =
        p.duplicateOfId === null
          ? `keep as version ${p.versionTitle || "(none)"}`
          : `duplicate of ${p.duplicateOfId}`;
      if (p.duplicateOfId !== null) duplicates++;

      if (Object.keys(data).length > 0) {
        updates.push({ id: e.id, data });
        const changes = Object.entries(data)
          .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
          .join(", ");
        status += `  [${changes}]`;
      } else {
        status += "  [unchanged]";
        unchanged++;
      }

      console.log(
        `  ID ${String(e.id).padEnd(6)} ${label.padEnd(7)} ${(e.doi ?? "(no DOI)").padEnd(40)} ${String(e.images).padStart(7)} images  ${status}`,
      );
    }
    console.log();
  }

  console.log(
    `Figshare items registered once: ${singles.length}, ${singleUpdates} with a version to reset` +
      (singleUpdates
        ? ` (${Object.entries(versionResets)
            .sort((a, b) => b[1] - a[1])
            .map(([change, n]) => `${change}: ${n}`)
            .join(", ")})`
        : "") +
      ".",
  );
  console.log(
    `Found ${multiGroups.length} Figshare item(s) registered more than once: ` +
      `${versionGroups} with several versions, ${duplicates} row(s) to hide as duplicates. ` +
      `${updates.length - singleUpdates} row(s) to update, ${unchanged} already up to date` +
      (conflicting ? `, ${conflicting} marked differently (left as is)` : "") +
      ".",
  );

  if (updates.length === 0) return;

  if (!apply) {
    console.log("\nRun with --apply to write the changes.");
    return;
  }

  // One updateMany per distinct change, so thousands of version resets are a few statements
  const batches = new Map<string, { data: Partial<Plan>; ids: number[] }>();
  for (const u of updates) {
    const key = JSON.stringify(u.data);
    if (!batches.has(key)) batches.set(key, { data: u.data, ids: [] });
    batches.get(key)!.ids.push(u.id);
  }
  console.log(`\nWriting ${batches.size} statement(s)...`);
  await prisma.$transaction(
    async (tx) => {
      for (const b of batches.values()) {
        await tx.publishedDataset.updateMany({
          where: { id: { in: b.ids } },
          data: b.data,
        });
      }
    },
    { maxWait: 30_000, timeout: 10 * 60_000 },
  );
  console.log(`\nUpdated ${updates.length} dataset(s).`);
};

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
