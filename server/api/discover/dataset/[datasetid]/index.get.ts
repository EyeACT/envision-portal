export default defineEventHandler(async (event) => {
  const { datasetid } = event.context.params as { datasetid: string };

  const datasetId = parseInt(datasetid);

  const publishedDataset = await prisma.publishedDataset.findUnique({
    where: {
      id: datasetId,
    },
    include: {
      PublishedDatasetRegistrationDetails: true,
      PublishedDatasetModality: true,
      PublishedDatasetFileSummary: true,
    },
  });

  if (!publishedDataset) {
    throw createError({
      message: `Dataset ${datasetid} not found`,
      statusCode: 404,
    });
  }

  const datasetMetadata = publishedDataset.publishedMetadata as any;
  const datasetFiles = publishedDataset.files as any;
  const additionalData = publishedDataset.data as any;
  const datasetAdditionalData = additionalData;

  // get all the versions for this dataset
  const relatedDatasets = await prisma.publishedDataset.findMany({
    orderBy: {
      created: "desc",
    },
    where: {
      canonicalId: publishedDataset.canonicalId,
      duplicateOfId: null,
    },
  });

  const versions: VersionArray = relatedDatasets.map((relatedDataset) => {
    return {
      id: Number(relatedDataset.id).toString(),
      title: relatedDataset.versionTitle,
      createdAt: Number(BigInt(relatedDataset.created.getTime())),
      doi: relatedDataset.doi,
    };
  });

  const registrationDetails =
    publishedDataset.PublishedDatasetRegistrationDetails;

  const dataset: Dataset = {
    id: datasetid,
    access: publishedDataset.external
      ? {
          requiresAccessRequest:
            registrationDetails?.requiresAccessRequest ?? null,
          accessRequestUrl: registrationDetails?.accessRequestUrl ?? null,
          accessConditions: registrationDetails?.accessConditions ?? null,
          embargoUntil: registrationDetails?.embargoUntil ?? null,
          datasetSource: registrationDetails?.datasetSource ?? null,
          extractionMethod: registrationDetails?.extractionMethod ?? null,
        }
      : null,
    title: publishedDataset.title,
    created: publishedDataset.created,
    data: datasetAdditionalData,
    description: publishedDataset.description,
    doi: publishedDataset.doi,
    external: publishedDataset.external,
    externalUrl: publishedDataset.externalUrl,
    public: publishedDataset.public,
    files:
      typeof datasetFiles === "string"
        ? JSON.parse(datasetFiles)
        : datasetFiles,
    labelingMethod: additionalData.labelingMethod,
    license: "Unknown",
    metadata: {
      contributors: datasetMetadata.contributors,
      datasetDescription: datasetMetadata.datasetDescription,
      datasetStructureDescription: datasetMetadata.datasetStructureDescription,
      healthsheet: datasetMetadata.healthsheet,
      keywords: datasetMetadata.keywords,
      readme: datasetMetadata.readme,
      studyDescription: datasetMetadata.studyDescription,
    },
    validationInfo: additionalData?.validationInfo,
    versions,
    versionTitle: publishedDataset.versionTitle,
    modalities: publishedDataset.PublishedDatasetModality.map(modalityRecord => {
      return  {
        modality: modalityRecord.modality,
        fileCount: modalityRecord.fileCount ?? 0
      }
    }),
    fileSummary: {
      imageFileCount: publishedDataset?.PublishedDatasetFileSummary?.imageFileCount ?? 0,
      fileTypeCounts: isFileTypeCounts(publishedDataset?.PublishedDatasetFileSummary?.fileTypeCounts) ? publishedDataset?.PublishedDatasetFileSummary?.fileTypeCounts ?? {} : {},
      censusFileCount: publishedDataset?.PublishedDatasetFileSummary?.censusFileCount ?? 0
    }
  };

  return dataset;
});

function isFileTypeCounts (value: unknown) : value is Record<string, number> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((count) => typeof count === "number")
  )
}