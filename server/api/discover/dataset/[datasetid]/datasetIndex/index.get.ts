export default defineEventHandler(async (event) => {
  const { datasetid } = event.context.params as { datasetid: string };

  const publishedDataset = await prisma.publishedDataset.findUnique({
    where: {
      id: parseInt(datasetid),
    },
  });

  if (!publishedDataset?.doi) {
    throw createError({
      message: `Dataset ${datasetid} not found or has no DOI`,
      statusCode: 404,
    });
  }

  const doi = encodeURIComponent(publishedDataset.doi);
  const url = `https://scholardata.io/api/v1/datasets/by-doi?doi=${doi}`;

  const response = await fetch(url, { method: "GET" });

  if (!response.ok) {
    throw createError({
      message: `Scholardata API error: ${response.statusText}`,
      statusCode: response.status,
    });
  }

  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw createError({
      message: `Scholardata API returned non-JSON response from ${url}`,
      statusCode: 502,
    });
  }

  return response.json();
});
