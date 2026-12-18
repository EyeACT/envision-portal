/**
 * Set a published dataset's verification status by hand, e.g. after checking its files yourself.
 *
 * A status set here is marked manual: later discovery pipeline runs and scripts/import-image-analysis.ts
 * leave it alone. Pass "auto" instead of a status to hand the dataset back to the pipeline
 * (it keeps the current status until the next run checks it).
 *
 * Usage:
 *   pnpm scripts:set:verification-status <publishedDatasetId> <status|auto> [note]
 * Status: confirmed | no_eye_images | not_verifiable | pending | not_checked
 */
import "dotenv/config";
import { PrismaClient } from "../shared/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  verificationStatusValues,
  type VerificationStatus,
} from "../shared/constants/verification";

const usage = () => {
  console.error(
    `Usage: pnpm scripts:set:verification-status <publishedDatasetId> <${verificationStatusValues.join("|")}|auto> [note]`,
  );
  process.exit(1);
};

const main = async () => {
  const [idArg, statusArg, ...noteParts] = process.argv.slice(2);
  const id = Number.parseInt(idArg ?? "", 10);
  if (Number.isNaN(id) || !statusArg) usage();

  const auto = statusArg === "auto";
  if (
    !auto &&
    !verificationStatusValues.includes(statusArg as VerificationStatus)
  ) {
    usage();
  }
  const note = noteParts.join(" ").trim() || null;

  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });

  try {
    const dataset = await prisma.publishedDataset.findUnique({
      where: { id },
      select: {
        title: true,
        verificationStatus: true,
        verificationManual: true,
      },
    });
    if (!dataset) {
      console.error(`No published dataset with id ${id}`);
      process.exit(1);
    }

    // Raw SQL so "updated" (the source repository's modified date) is not bumped by @updatedAt
    if (auto) {
      await prisma.$executeRaw`
        UPDATE "PublishedDataset" SET "verificationManual" = false WHERE id = ${id}`;
    } else {
      await prisma.$executeRaw`
        UPDATE "PublishedDataset"
        SET "verificationStatus" = ${statusArg}, "verificationDetail" = ${note}, "verificationManual" = true
        WHERE id = ${id}`;
    }

    console.log(`Dataset ${id}: ${dataset.title}`);
    console.log(
      `  was: ${dataset.verificationStatus}${dataset.verificationManual ? " (manual)" : ""}`,
    );
    console.log(
      auto
        ? `  now: ${dataset.verificationStatus}, handed back to the pipeline`
        : `  now: ${statusArg} (manual)${note ? `, note: ${note}` : ""}`,
    );
  } finally {
    await prisma.$disconnect();
  }
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
