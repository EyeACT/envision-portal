/**
 * Headline numbers and a few example datasets for the homepage.
 * The full catalog query takes over a second, so its result is kept for an
 * hour and refreshed in the background.
 */
export default defineCachedEventHandler(
  async () => {
    const catalog = await $fetch("/api/discover/dataset", {
      query: { limit: 3, sortBy: "relevance" },
    });

    return {
      examples: catalog.data.map((dataset) => ({
        id: dataset.id,
        title: dataset.title,
        datasetSource: dataset.datasetSource,
        imageFileCount: dataset.imageFileCount,
        modalities: dataset.modalities,
        modalityFileCount: dataset.modalityFileCount,
      })),
      imagesByModality: catalog.modalityToTotalMap ?? {},
      totalDatasets: catalog.total,
      totalImages: catalog.totalImageFiles ?? 0,
      datasetsBySource: catalog.repositoryToTotalMap ?? {},
    };
  },
  { maxAge: 60 * 60, name: "discover-summary", getKey: () => "all" },
);
