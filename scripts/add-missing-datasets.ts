/**
 * Add the survey records that are not on the portal yet as manually registered
 * external datasets, built only from the survey CSV columns (no repository API calls).
 *
 * Each CSV row is a Zenodo or Figshare record with per-modality eye image counts from
 * the image CNN. Rows already on the portal (by DOI, URL or repository record id) are
 * skipped. For the rest it creates:
 *   - a PublishedDataset (external, automated: false)
 *   - PublishedDatasetRegistrationDetails with extractionMethod "Manual Registration"
 *   - one PublishedDatasetModality row per modality with images
 *   - one PublishedDatasetFileSummary row
 *
 * The CSV has no description, authors or dates, so those are left empty and `created`
 * is the time of the import.
 *
 * Usage:
 *   pnpm scripts:add:missing-datasets [csv ...] [-apply] [--skip=id,id]
 * Without -apply it is a dry run that only prints what would be created.
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { PrismaClient } from "../shared/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";

const DEFAULT_CSV =
  ".dev.local/missing-datasets/envision_survey_records_not_on_portal.csv";
const DETECTION_METHOD = "envision-survey-cnn";
// Discovery overwrites datasets with this registration when it posts the same DOI (server/api/discover/dataset/external.post.ts)
const EXTRACTION_METHOD = "Manual Registration";
const EXTRACTION_VERSION = "envision-survey-951";

// Survey CSV column suffix -> modality stored on PublishedDatasetModality (same values as import-image-analysis)
const MODALITIES = {
  CFP: {
    modality: "color_fundus_photography",
    label: "Color Fundus Photography",
  },
  IR: { modality: "infrared_reflectance", label: "Infrared Reflectance (IR)" },
  UWF_PC: {
    modality: "pseudo_color_fundus",
    label: "Pseudo-color Fundus (UWF)",
  },
  FAF: {
    modality: "fundus_autofluorescence",
    label: "Fundus Autofluorescence (FAF)",
  },
  OCT: { modality: "oct", label: "Optical Coherence Tomography (OCT)" },
  OCTA: { modality: "octa", label: "OCT Angiography (OCTA)" },
} as const;

const SOURCES: Record<string, string> = {
  zenodo: "Zenodo",
  figshare: "Figshare",
};

type Row = Record<string, string>;

const parseCsv = (text: string): Row[] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (c !== "\r") {
      field += c;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }

  const [header, ...body] = rows;
  if (!header) return [];
  return body
    .filter((r) => r.some((v) => v !== ""))
    .map((r) => Object.fromEntries(header.map((k, i) => [k, r[i] ?? ""])));
};

const int = (v: string | undefined) => {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isNaN(n) ? 0 : n;
};

// Keys that identify a record across DOI versions, URL forms and repository ids
const matchKeys = (doi?: string | null, url?: string | null): string[] => {
  const keys = new Set<string>();

  if (doi) {
    const d = doi
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\/(dx\.)?doi\.org\//, "");
    keys.add(`doi:${d}`);
    const zenodo = d.match(/^10\.5281\/zenodo\.(\d+)$/);
    if (zenodo) keys.add(`zenodo:${zenodo[1]}`);
    // Figshare DOIs carry a version suffix (.v1), so they also match on the article id
    const figshare = d.match(/^10\.6084\/m9\.figshare\.(\d+)/);
    if (figshare) keys.add(`figshare:${figshare[1]}`);
  }

  if (url) {
    const u = url.trim().toLowerCase();
    const zenodo = u.match(/zenodo\.org\/records?\/(\d+)/);
    if (zenodo) keys.add(`zenodo:${zenodo[1]}`);
    const figshare = u.match(
      /figshare\.[^/]+\/articles\/(?:[^/]+\/)*?(\d+)(?:\/\d+)?\/?$/,
    );
    if (figshare) keys.add(`figshare:${figshare[1]}`);
  }

  return [...keys];
};

const buildDataset = (row: Row) => {
  const publisher = SOURCES[row.repository]!;
  const doi = row.doi.trim() || null;
  const title = row.title.trim();
  // Never assume version 1: only a version suffix on the DOI says which version it is
  const version = doi?.match(/\.v(\d+)$/i)?.[1] ?? "";

  const modalities = (Object.keys(MODALITIES) as (keyof typeof MODALITIES)[])
    .map((cls) => ({ cls, count: int(row[`eye_images_${cls}`]) }))
    .filter(({ count }) => count > 0)
    .map(({ cls, count }) => ({
      ...MODALITIES[cls],
      fileCount: count,
      // Counts were scaled up from a sample unless every image was classified
      fileCountComplete:
        int(row.images_sampled) >= int(row.image_files_incl_archives),
      fileExtensions: [] as string[],
      detectionMethod: DETECTION_METHOD,
    }));

  return {
    dataset: {
      title,
      description: "",
      doi,
      versionTitle: version,
      studyTitle: "",
      automated: false,
      external: true,
      externalUrl: row.url.trim().toLowerCase(),
      files: [],
      data: {
        size: 0,
        fileCount: int(row.image_files_listed),
        viewCount: 0,
        labelingMethod: "",
        validationInfo: "",
      },
      publishedMetadata: {
        studyDescription: {},
        readme: "",
        datasetDescription: {
          schema:
            "https://schema.envisionportal.io/v0.2.0/study_description.json",
          identifier: { identifierValue: doi ?? "", identifierType: "DOI" },
          title: [{ titleValue: title }],
          version,
          creator: [],
          publicationYear: "",
          date: [],
          resourceType: {
            resourceTypeValue: "Dataset",
            resourceTypeGeneral: "Dataset",
          },
          datasetDeIdentLevel: {
            deIdentType: "NoDeIdentification",
            deIdentDirect: false,
            deIdentHIPAA: false,
            deIdentDates: false,
            deIdentNonarr: false,
            deIdentKAnon: false,
            deIdentDetails: "No de-identification details available",
          },
          datasetConsent: {
            consentType: "ConsentSpecifiedNotElsewhereCategorised",
            consentNoncommercial: false,
            consentGeogRestrict: false,
            consentResearchType: false,
            consentGeneticOnly: false,
            consentNoMethods: false,
            consentsDetails: "",
          },
          description: [{ descriptionValue: "", descriptionType: "Abstract" }],
          language: "en",
          relatedIdentifier: [],
          subject: [],
          managingOrganization: { name: "" },
          accessType: "PublicOnScreenAccessAndDownload",
          accessDetails: { description: "" },
          rights: [{ rightsName: row.license.trim() || "No license available" }],
          publisher: { publisherName: publisher },
          size: [],
          fundingReference: [],
          format: [],
        },
        datasetStructureDescription: {
          schema:
            "https://schema.aireadi.org/v0.1.1/dataset_structure_description.json",
          directoryList: [],
          metadataFileList: [],
        },
        healthsheet: {},
      },
    },
    registration: {
      datasetSource: publisher,
      extractionMethod: EXTRACTION_METHOD,
      extractionVersion: EXTRACTION_VERSION,
    },
    modalities,
    summary: {
      itemType: row.figshare_item_type || null,
      imageFileCount: int(row.image_files_incl_archives),
      fileTypeCounts: {},
      maskFileCount: 0,
    },
  };
};

const main = async () => {
  const args = process.argv.slice(2);
  const apply = args.includes("-apply");
  const skip = new Set(
    (args.find((a) => a.startsWith("--skip="))?.slice(7) ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
  const csvFiles = args.filter((a) => !a.startsWith("-"));
  if (csvFiles.length === 0) csvFiles.push(DEFAULT_CSV);

  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });

  try {
    // Index what is already on the portal, so reruns and overlapping CSVs don't create copies
    const existing = await prisma.publishedDataset.findMany({
      where: { external: true },
      select: { id: true, doi: true, externalUrl: true },
    });
    const index = new Map<string, number>();
    for (const ds of existing) {
      for (const key of matchKeys(ds.doi, ds.externalUrl)) {
        index.set(key, ds.id);
      }
    }

    const seen = new Set<string>();
    const planned: ReturnType<typeof buildDataset>[] = [];
    const skipped: string[] = [];

    for (const csv of csvFiles) {
      const rows = parseCsv(readFileSync(csv, "utf8").replace(/^﻿/, ""));

      for (const row of rows) {
        const id = row.record_id.replace(/^figshare-/, "");
        const recordKey = `${row.repository}:${id}`;
        const label = `${row.repository} ${row.record_id} (${int(row.eye_images_total).toLocaleString()} images) ${row.title.slice(0, 70)}`;

        if (row.on_portal === "yes" || seen.has(recordKey)) continue;
        seen.add(recordKey);

        if (!SOURCES[row.repository]) {
          skipped.push(`${label}: unknown repository`);
        } else if (skip.has(row.record_id) || skip.has(id)) {
          skipped.push(`${label}: --skip`);
        } else if (!row.title.trim() || !row.url.trim()) {
          skipped.push(`${label}: no title or URL`);
        } else if (int(row.eye_images_total) <= 0) {
          skipped.push(`${label}: no eye images`);
        } else {
          const onPortal = [...matchKeys(row.doi, row.url), recordKey]
            .map((k) => index.get(k))
            .find((v) => v !== undefined);
          if (onPortal !== undefined) {
            skipped.push(`${label}: already on the portal as dataset ${onPortal}`);
            continue;
          }

          const built = buildDataset(row);
          planned.push(built);
          console.log(
            `+ ${label}\n    ${built.dataset.doi ?? "(no DOI)"}  ${built.dataset.externalUrl}\n    ` +
              built.modalities.map((m) => `${m.modality}: ${m.fileCount}`).join(", "),
          );
        }
      }
    }

    const images = planned.reduce(
      (n, p) => n + p.modalities.reduce((m, x) => m + x.fileCount, 0),
      0,
    );

    console.log(
      `\nDatasets to add: ${planned.length} (${images.toLocaleString()} eye images)`,
    );
    console.log(`Skipped: ${skipped.length}`);
    for (const s of skipped) console.log(`  ${s}`);

    if (!apply) {
      console.log("\nDry run. Pass -apply to write to the database.");
      return;
    }

    let done = 0;
    for (const p of planned) {
      await prisma.$transaction(async (tx) => {
        const created = await tx.publishedDataset.create({
          data: {
            ...p.dataset,
            PublishedDatasetRegistrationDetails: { create: p.registration },
            PublishedDatasetModality: { create: p.modalities },
            PublishedDatasetFileSummary: { create: p.summary },
          },
        });
        // Same canonical id format as datasets posted by the discovery pipeline
        await tx.publishedDataset.update({
          where: { id: created.id },
          data: {
            canonicalId: `external-${created.id}`,
            datasetId: `external-${created.id}`,
          },
        });
      });

      done++;
      if (done % 25 === 0 || done === planned.length) {
        console.log(`Added ${done}/${planned.length}`);
      }
    }
  } finally {
    await prisma.$disconnect();
  }
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
