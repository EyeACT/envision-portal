<script setup lang="ts">
import dayjs from "dayjs";
import type { InternalApi } from "nitropack/types";
import { repositorySources } from "#shared/constants/repositorySources";
import { modalities } from "#shared/constants/modalities";

definePageMeta({
  layout: "public",
});

const route = useRoute();
const toast = useToast();


/** Scholardata API response for dataset index by DOI */
interface DatasetIndexResponse {
  datasetId: number;
  totalCitations: number;
  totalMentions: number;
  fujiScore?: {
    score: number;
    evaluationDate: string;
    metricVersion: string;
    softwareVersion: string;
  };
  latestDIndex?: {
    score: number;
    created: string;
  };
}

const datasetIndexSpinner = ref(true);

const datasetIndexData = ref<DatasetIndexResponse | null>(null);

const { datasetid } = route.params as { datasetid: string };

const { data: dataset, error } = await useFetch<
  InternalApi["/api/discover/dataset/:datasetid"]["get"]
>(`/api/discover/dataset/${datasetid}`);

if (error.value) {
  toast.add({
    title: "Error fetching dataset",
    description: "Please try again later",
    icon: "material-symbols:error",
  });

  await navigateTo("/datasets");
}

if (dataset.value) {
  useSeoMeta({
    title: dataset.value.title,
  });
}

const modalityCategories: Record<string, { name: string; color: string }> = {};
const modalityData: number[] = [];
const currentModalities = dataset?.value?.modalities ?? []
currentModalities.sort((a,b) => b.fileCount - a.fileCount)
currentModalities.forEach((element) => {
  const currentModality = modalities.find(
    (item) => item.value === element.modality,
  );
  modalityData.push(element.fileCount);
  modalityCategories[element.modality] = {
    name: currentModality?.shortLabel ?? element.modality,
    color: currentModality?.color ?? "#9CA3AF",
  };
});

const fileTypeData = Object.entries(
  dataset.value?.fileSummary.fileTypeCounts ?? {}
)
.map(([extension, files]) => ({extension, files}))
.sort((a,b) => b.files - a.files)


const fileTypeTotal = fileTypeData.reduce((sum, row) => sum + row.files,  0)
const fileTypeChartData = fileTypeData.map((row) => ({
  ...row,
  percent: fileTypeTotal > 0 ? (row.files / fileTypeTotal) * 100 : 0
}))

const imageCounts = dataset?.value?.fileSummary.imageFileCount ?? 0

const totalModalityFileCount = modalityData.reduce((acc, num) => acc + num, 0) ?? 0

const censusFileCount = dataset?.value?.fileSummary.censusFileCount ?? 0

const totalFiles = dataset?.value?.external == false ? dataset?.value.data.fileCount : censusFileCount || imageCounts



const tabItems = [
  {
    icon: "ri:information-line",
    label: "About",
    slot: "about",
  },
  ...(dataset.value?.external
    ? []
    : [
        {
          icon: "solar:bill-list-bold",
          label: "Study Metadata",
          slot: "study-metadata",
        },
      ]),
  ...(dataset.value?.external
    ? []
    : [
        {
          icon: "solar:bill-list-bold",
          label: "Study Metadata",
          slot: "study-metadata",
        },
      ]),
  {
    icon: "solar:folder-with-files-line-duotone",
    label: "Dataset Metadata",
    slot: "dataset-metadata",
  },
  dataset.value?.external
    ? {
        icon: "solar:lock-keyhole-minimalistic-line-duotone",
        label: "Access Conditions",
        slot: "access-conditions",
      }
    : {
        icon: "solar:history-line-duotone",
        label: "Healthsheet",
        slot: "healthsheet",
      },
  dataset.value?.external
    ? {
        icon: "solar:lock-keyhole-minimalistic-line-duotone",
        label: "Access Conditions",
        slot: "access-conditions",
      }
    : {
        icon: "solar:history-line-duotone",
        label: "Healthsheet",
        slot: "healthsheet",
      },
  {
    icon: "solar:folder-with-files-line-duotone",
    label: "Files",
    slot: "files",
  },
  {
    icon: "solar:history-line-duotone",
    label: "Versions",
    slot: "versions",
  },
  {
    icon: "solar:graph-up-line-duotone",
    label: "Metrics",
    slot: "metrics",
  },
];

const accessType = computed(() => {
  const requiresRequest = dataset.value?.access?.requiresAccessRequest;

  if (requiresRequest === true) {
    return {
      color: "warning" as const,
      description:
        "You need to request access from the hosting platform before downloading this dataset.",
      label: "Access request required",
    };
  }

  if (requiresRequest === false) {
    return {
      color: "success" as const,
      description:
        "This dataset can be downloaded from the hosting platform without an access request.",
      label: "Open access",
    };
  }

  return {
    color: "neutral" as const,
    description:
      "We could not find the access requirements for this dataset. Check the hosting platform for details.",
    label: "Unknown",
  };
});

const embargoActive = computed(() => {
  const embargoUntil = dataset.value?.access?.embargoUntil;

  return embargoUntil ? dayjs(embargoUntil).isAfter(dayjs()) : false;
});


const getDatasetIndex = async () => {
  await $fetch(`/api/discover/dataset/${datasetid}/datasetIndex`)
    .then((data) => {
      datasetIndexData.value = data as DatasetIndexResponse;
    })
    .catch((err: string) => {
      console.error("Error fetching dataset index", err);
    })
    .finally(() => {
      datasetIndexSpinner.value = false;
    });
};

const generateCombinedFullName = (name: string) => {
  const nameArray = name.split(",");

  if (nameArray.length > 1) {
    return `${nameArray[1]} ${nameArray[0]}`;
  } else {
    return name;
  }
};

onMounted(() => {
  getDatasetIndex();
});
</script>

<template>
  <div>
    <UContainer>
      <UBreadcrumb
        class="mb-4 ml-2"
        :items="[
          { label: 'All Datasets', to: '/datasets' },
          { label: dataset?.title, to: `/datasets/${datasetid}` },
        ]"
      />

      <div class="flex flex-col gap-6 pt-4">
        <div class="grid grid-cols-12 gap-6">
          <div class="col-span-9">
            <div class="flex flex-col">
              <h1 class="text-2xl font-bold text-gray-900 dark:text-white">
                {{ dataset?.title }}
              </h1>

              <div
                class="flex flex-row flex-wrap items-center align-middle text-black"
              >
                <div
                  v-for="(creator, index) in dataset?.metadata
                    .datasetDescription.creator"
                  :key="index"
                >
                  <!-- if on the last index create a different span -->
                  <span class="text-sm font-light">{{
                    creator.nameType === "Organizational"
                      ? creator.creatorName
                      : generateCombinedFullName(creator.creatorName)
                  }}</span>

                  <ButtonIdentifierBadge
                    v-if="creator?.nameIdentifier"
                    class="pt-1"
                    :type="creator.nameIdentifier[0] || {}"
                  />

                  <span
                    v-if="
                      dataset?.metadata.datasetDescription.creator &&
                      index !=
                        dataset?.metadata.datasetDescription.creator.length - 1
                    "
                    class="mr-1 text-sm"
                    >,
                  </span>
                </div>
              </div>

              <div class="mb-1 flex items-start gap-2">
                <UBadge
                  v-if="dataset?.access"
                  color="error"
                  variant="subtle"
                  :icon="
                    repositorySources.find(
                      (s) =>
                        s.name == dataset?.access?.datasetSource?.toLowerCase(),
                    )?.icon ?? 'i-lucide-files'
                  "
                  class="mt-2 w-max"
                >
                  {{ dataset.access.datasetSource }}
                </UBadge>

                <UBadge
                  v-else-if="!dataset?.external"
                  color="primary"
                  icon="i-lucide-eye"
                  variant="subtle"
                  class="mt-2 w-max"
                >
                  Envision Portal
                </UBadge>

                <UBadge
                  v-if="
                    dataset?.access?.extractionMethod === 'Manual Registration'
                  "
                  color="info"
                  variant="subtle"
                  icon="i-lucide-user-check"
                  class="mt-2 w-max"
                >
                  Manually registered
                </UBadge>

                <UBadge
                  v-else-if="dataset?.access"
                  color="warning"
                  variant="subtle"
                  icon="i-lucide-orbit"
                  class="mt-2 w-max"
                >
                  Auto-discovered
                </UBadge>

                <UBadge
                  v-if="dataset?.versionTitle"
                  class="mt-2 w-max"
                  color="primary"
                  variant="outline"
                >
                  Version {{ dataset?.versionTitle }}
                </UBadge>
              </div>
            </div>

            <div class="mt-3 flex flex-col gap-2">
              <div
                v-if="
                  dataset?.metadata?.studyDescription?.conditionsModule
                    ?.keywordList &&
                  dataset?.metadata?.studyDescription?.conditionsModule
                    ?.keywordList?.length > 0
                "
              >
                <div
                  class="w-max border-b border-dashed border-slate-300 font-medium"
                  v-if="
                    dataset?.metadata?.studyDescription?.conditionsModule
                      ?.keywordList &&
                    dataset?.metadata?.studyDescription?.conditionsModule
                      ?.keywordList?.length > 0
                  "
                >
                  Keywords
                </div>
                v-if="
                  dataset?.metadata?.studyDescription?.conditionsModule
                    ?.keywordList &&
                  dataset?.metadata?.studyDescription?.conditionsModule
                    ?.keywordList?.length > 0
                "
              >
                <div
                  class="w-max border-b border-dashed border-slate-300 font-medium"
                  v-if="
                    dataset?.metadata?.studyDescription?.conditionsModule
                      ?.keywordList &&
                    dataset?.metadata?.studyDescription?.conditionsModule
                      ?.keywordList?.length > 0
                  "
                >
                  Keywords
                </div>

                <div class="flex flex-wrap gap-2">
                  <UBadge
                    v-for="item in dataset?.metadata?.studyDescription
                      ?.conditionsModule?.keywordList"
                    :key="item.keywordValue"
                    color="primary"
                    size="sm"
                    variant="outline"
                  >
                    {{ item.keywordValue }}
                  </UBadge>
                </div>
              </div>

              <div
                v-else-if="
                  dataset?.metadata?.datasetDescription?.subject &&
                  dataset?.metadata?.datasetDescription?.subject?.length > 0
                "
              >
                <div
                  class="w-max border-b border-dashed border-slate-300 font-medium"
                >
                  Keywords
                </div>

                <div class="flex flex-wrap gap-2">
                  <UBadge
                    v-for="item in dataset?.metadata?.datasetDescription
                      ?.subject"
                    :key="item.subjectValue"
                    color="primary"
                    size="sm"
                    variant="outline"
                  >
                    {{ item.subjectValue }}
                  </UBadge>
                </div>
                <div class="flex flex-wrap gap-2">
                  <UBadge
                    v-for="item in dataset?.metadata?.studyDescription
                      ?.conditionsModule?.keywordList"
                    :key="item.keywordValue"
                    color="primary"
                    size="sm"
                    variant="outline"
                  >
                    {{ item.keywordValue }}
                  </UBadge>
                </div>
              </div>

              <div
                v-else-if="
                  dataset?.metadata?.datasetDescription?.subject &&
                  dataset?.metadata?.datasetDescription?.subject?.length > 0
                "
              >
                <div
                  class="w-max border-b border-dashed border-slate-300 font-medium"
                >
                  Keywords
                </div>

                <div class="flex flex-wrap gap-2">
                  <UBadge
                    v-for="item in dataset?.metadata?.datasetDescription
                      ?.subject"
                    :key="item.subjectValue"
                    color="primary"
                    size="sm"
                    variant="outline"
                  >
                    {{ item.subjectValue }}
                  </UBadge>
                </div>
              </div>

              <div
                class="w-max border-b border-dashed border-slate-300 font-medium"
                v-if="
                  dataset?.metadata?.studyDescription?.conditionsModule
                    ?.conditionList &&
                  dataset?.metadata?.studyDescription?.conditionsModule
                    ?.conditionList?.length > 0
                "
              >
                Conditions
              </div>

              <div class="flex gap-2">
                <UBadge
                  v-for="item in dataset?.metadata?.studyDescription
                    .conditionsModule?.conditionList"
                  :key="item.conditionName"
                  color="primary"
                  size="sm"
                  variant="outline"
                >
                  {{ item.conditionName }}
                </UBadge>
              </div>

              <div
                class="w-max border-b border-dashed border-slate-300 font-medium"
              >
                License
              </div>

              <p class="text-sm text-gray-500">
                {{
                  dataset?.metadata.datasetDescription.rights[0]?.rightsName ||
                  "Unknown"
                }}
              </p>
            </div>
          </div>

          <div class="col-span-3">
            <div class="flex flex-col gap-2">
              <NuxtLink
                v-if="dataset?.external"
                :to="dataset?.externalUrl || '#'"
                target="_blank"
              >
                <UPopover mode="hover" arrow>
                  <UButton
                    label="Access Dataset"
                    icon="mingcute:external-link-fill"
                    size="xl"
                    variant="subtle"
                    color="warning"
                    class="w-full"
                  />

                  <template #content>
                    <p class="max-w-sm p-2 text-sm">
                      This dataset is hosted on an external platform. Visit the
                      link to get the dataset access details.
                    </p>
                  </template>
                </UPopover>
              </NuxtLink>

              <UButton
                v-if="!dataset?.external"
                :label="
                  dataset?.public ? 'Get access to dataset' : 'Request access'
                "
                :icon="
                  dataset?.public
                    ? 'line-md:download-loop'
                    : 'ri:git-repository-private-fill'
                "
                size="xl"
                color="primary"
                :to="`/datasets/${datasetid}/access/${dataset?.public ? 'public' : 'controlled'}`"
              />

              <p
                v-if="!dataset?.external && !dataset?.public"
                class="text-center text-xs text-gray-500"
              >
                Controlled access. The dataset team reviews each request.
              </p>

              <USeparator class="my-1" />

              <div v-if="datasetIndexData">
                <div class="grid grid-cols-2 gap-x-4 gap-y-2.5 text-center">
                  <div class="flex flex-col items-center gap-0.5">
                    <span
                      class="text-[10px] font-medium tracking-wide text-gray-500 uppercase"
                    >
                      Dataset Index
                    </span>

                    <span class="text-base font-semibold text-emerald-700">
                      {{
                        datasetIndexData?.latestDIndex?.score != null
                          ? datasetIndexData?.latestDIndex?.score.toFixed(1)
                          : "—"
                      }}
                    </span>
                  </div>

                  <div class="flex flex-col items-center gap-0.5">
                    <span
                      class="text-[10px] font-medium tracking-wide text-gray-500 uppercase"
                    >
                      FAIR score
                    </span>

                    <span class="text-base font-semibold text-emerald-700">
                      {{
                        datasetIndexData?.fujiScore?.score != null
                          ? `${Math.round(datasetIndexData?.fujiScore?.score)}%`
                          : "—"
                      }}
                    </span>
                  </div>

                  <div class="flex flex-col items-center gap-0.5">
                    <span
                      class="text-[10px] font-medium tracking-wide text-gray-500 uppercase"
                    >
                      Citations
                    </span>

                    <span
                      class="text-base font-semibold text-emerald-700"
                      :class="{
                        'text-emerald-700': datasetIndexData?.totalCitations,
                        'text-gray-500': !datasetIndexData?.totalCitations,
                      }"
                    >
                      {{ datasetIndexData?.totalCitations }}
                    </span>
                  </div>

                  <div class="flex flex-col items-center gap-0.5">
                    <span
                      class="text-[10px] font-medium tracking-wide text-gray-500 uppercase"
                    >
                      Mentions
                    </span>

                    <span
                      class="text-base font-semibold"
                      :class="{
                        'text-emerald-700': datasetIndexData?.totalMentions,
                        'text-gray-500': !datasetIndexData?.totalMentions,
                      }"
                    >
                      {{ datasetIndexData?.totalMentions }}
                    </span>
                  </div>
                </div>

                <USeparator class="my-1" type="dashed" />

                <div
                  v-if="datasetIndexData?.datasetId"
                  class="flex justify-center pt-2"
                >
                  <a
                    :href="`https://scholardata.io/datasets/${datasetIndexData?.datasetId}`"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1 text-xs font-medium text-teal-600 no-underline hover:text-teal-700 hover:underline"
                  >
                    View more details on Scholar Data
                    <UIcon name="i-heroicons-arrow-right" />
                  </a>
                </div>
              </div>

              <div class="flex hidden items-center gap-2 pt-2">
                <Icon name="flowbite:quote-solid" />

                <span class="text-primary font-semibold">64 citations</span>
              </div>

              <div class="flex hidden items-center gap-2">
                <Icon name="solar:eye-bold" />

                <span class="text-primary font-semibold">1.1k views</span>
              </div>
            </div>
          </div>
        </div>

        <USeparator class="my-3" />

        <div>
          <UTabs
            :items="tabItems"
            orientation="horizontal"
            class="w-full gap-4"
            :ui="{ trigger: 'cursor-pointer' }"
          >
            <template #about>
              <MarkdownRenderer
                :content="dataset?.metadata?.readme"
                class="pb-5"
              />
            </template>

            <template #study-metadata>
              <MetadataStudy :metadata="dataset?.metadata?.studyDescription" />
            </template>

            <template #dataset-metadata>
              <MetadataDataset
                :metadata="dataset!.metadata!.datasetDescription"
              />
            </template>

            <template #healthsheet>
              <MetadataHealthSheet
                :metadata="
                  (dataset?.metadata?.healthsheet || {}) as HealthsheetRecords
                "
              />
            </template>

            <template #access-conditions>
              <div class="flex flex-col gap-6 pb-5">
                <div class="flex flex-col gap-2">
                  <h3 class="font-semibold">Access type</h3>

                  <div>
                    <UBadge :color="accessType.color" variant="subtle">
                      {{ accessType.label }}
                    </UBadge>
                  </div>

                  <p class="text-sm text-gray-500">
                    {{ accessType.description }}
                  </p>
                </div>

                <div class="flex flex-col gap-2">
                  <h3 class="font-semibold">Conditions</h3>

                  <p
                    v-if="dataset?.access?.accessConditions"
                    class="text-sm whitespace-pre-line text-gray-600"
                  >
                    {{ dataset.access.accessConditions }}
                  </p>

                  <p v-else class="text-sm text-gray-400 italic">
                    No access conditions were provided for this dataset.
                  </p>
                </div>

                <div
                  v-if="dataset?.access?.embargoUntil"
                  class="flex flex-col gap-2"
                >
                  <h3 class="font-semibold">Embargo</h3>

                  <p class="text-sm text-gray-600">
                    {{ embargoActive ? "Embargoed until" : "Embargo ended on" }}
                    <time
                      :datetime="
                        dayjs(dataset.access.embargoUntil).toISOString()
                      "
                    >
                      {{
                        dayjs(dataset.access.embargoUntil).format(
                          "MMMM D, YYYY",
                        )
                      }}
                    </time>
                  </p>
                </div>

                <div class="flex flex-col gap-2">
                  <h3 class="font-semibold">License</h3>

                  <p class="text-sm text-gray-600">
                    {{
                      dataset?.metadata.datasetDescription.rights[0]
                        ?.rightsName || "Unknown"
                    }}
                  </p>
                </div>

                <div class="flex flex-wrap gap-2">
                  <UButton
                    v-if="dataset?.access?.accessRequestUrl"
                    :to="dataset.access.accessRequestUrl"
                    target="_blank"
                    label="Request access"
                    icon="mingcute:external-link-fill"
                    color="warning"
                  />

                  <UButton
                    v-if="dataset?.externalUrl"
                    :to="dataset.externalUrl"
                    target="_blank"
                    :label="
                      dataset.access?.datasetSource
                        ? `View on ${dataset.access.datasetSource}`
                        : 'View on hosting platform'
                    "
                    icon="mingcute:external-link-fill"
                    variant="outline"
                  />
                </div>
              </div>
            </template>

            <template #files>
              <UTree
                v-if="!dataset?.external"
                multiple
                :items="dataset?.files || []"
              />

              <div
                v-else
                class="my-20 flex justify-center font-semibold text-gray-400 italic"
              >
                This dataset is hosted on an external platform. Click on the
                "Access Dataset" button above to get the dataset files.
              </div>
            </template>

            <template #versions>
              <SideVersionSelector
                :id="dataset?.id || ''"
                :versions="dataset?.versions || []"
              />
            </template>

            <template #metrics>
              <h3 class="text-lg font-semibold mb-4">Dataset at a Glance</h3>
              <div class="grid grid-cols-1 gap-4 md:grid-cols-12">
                <UCard class="md:col-span-4">
                    <figure class="flex flex-col items-center gap-1 py-2 text-center">
                        <data 
                          class="text-3xl font-bold text-[var(--ui-primary)]"
                          :value="totalFiles"
                          >
                          ~ {{ (totalFiles).toLocaleString() }}
                        </data>

                        <figcaption> 
                          <h3 class="text-sm font-medium">Total Files</h3>
                        </figcaption>
                    </figure>
                </UCard>

                <UCard class="md:col-span-4">
                    <figure class="flex flex-col items-center gap-1 py-2 text-center">
                        <data 
                          class="text-3xl font-bold text-[var(--ui-primary)]"
                          :value="imageCounts"
                          >
                          {{ (imageCounts).toLocaleString() }}
                        </data>

                        <figcaption> 
                          <h3 class="text-sm font-medium">Images</h3>
                        </figcaption>
                    </figure>
                </UCard>

                <UCard class="md:col-span-4">
                    <figure class="flex flex-col items-center gap-1 py-2 text-center">
                        <data 
                          class="text-3xl font-bold text-[var(--ui-primary)]"
                          :value="totalModalityFileCount"
                          >
                          {{ (totalModalityFileCount).toLocaleString() }}
                        </data>

                        <figcaption> 
                          <h3 class="text-sm font-medium">Modalities</h3>
                        </figcaption>
                    </figure>
                </UCard>

                <UCard class="min-w-0 md:col-span-6 ">
                  <h2 class="mb-2 text-sm font-semibold text-gray-900 uppercase dark:text-white">Files Per Modality</h2>
                  <div 
                    class="flex flex-col gap-4 items-start justify-start lg:flex-row lg:items-center" 
                    v-if="modalityData.length">
                    
                    <div class="min-w-0 lg:w-[250px] lg:shrink-0 mr-8">
                      <DonutChart
                        :data="modalityData"
                        :categories="modalityCategories"
                        :height="200"
                        :arc-width="20"
                        :hide-legend="true"
                        :hide-tooltip="true"
                      >
                      <div class="flex flex-col justify-center text-center"> 
                        <span 
                          class="tabular-nums" 
                          :style="{color: 'var(--ui-text)', fontSize: '1rem'}">
                          {{ totalModalityFileCount.toLocaleString() }} 
                        </span>
                        <span :style="{color: 'var(--ui-text)', fontSize: '1rem'}"> Files</span>
                        </div>
                      </DonutChart>
                    </div>

                    <table 
                      class="w-fit table-auto text-sm"
                      style="border-collapse: separate; border-spacing: 0.25rem 0.25rem"  
                    >
                      <caption class="sr-only">Files per imaging modality</caption>
                      <thead class="sr-only">
                        <tr>
                          <th scope="col">Modality</th>
                          <th scope="col">Files</th>
                          <th scope="col">Percent</th>
                        </tr>
                      </thead>
                      <tbody> 
                        <tr  
                          v-for="{modality, fileCount} in currentModalities"
                          :key="modality"
                          >
                          <th scope="row" class="text-left font-normal px-0.5 py-0.5">
                            <span 
                              aria-hideen="true"
                              :style="{backgroundColor: modalityCategories[modality]?.color ?? 'gray'}"  
                              class="rounded-full size-2 shrink-0 inline-block"
                            />
                            {{  modalityCategories[modality]?.name ?? modality }}
                          </th>
                          <td class="text-right tabular-nums px-0.2 py-0.5 pl-4">{{ fileCount.toLocaleString() }}</td>
                          <td class="text-right tabular-nums px-0.2 py-0.5 pl-2">{{ ((fileCount / totalModalityFileCount) * 100).toFixed(1)}}%</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <UEmpty
                    v-else
                    title="No confirmed modality data"
                    variant="subtle"
                  />
                </UCard>

                <UCard class="min-w-0 md:col-span-6 ">
                  <h2 class="mb-2 text-sm font-semibold text-gray-900 uppercase dark:text-white">File Formats</h2>
                  <table v-if="modalityData.length" class="w-full table-fixed">
                    <caption class="sr-only">File counts and percentages by file format</caption>
                    <colgroup>
                      <col style="width: 2rem"/>
                      <col />
                      <col style="width: 5rem" />
                      <col style="width: 5rem" />
                    </colgroup>
                    <thead class="sr-only">
                      <tr>
                        <th scope="col" class="text-left">Format</th>
                        <th scope="col" class="text-left">Distribution</th>
                        <th scope="col" class="text-left">Files</th>
                        <th scope="col" class="text-left">Percent</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr
                        v-for="row in fileTypeChartData"
                        :key="row.extension"
                      >
                        <th class="text-left break-words text-sm font-light" scope="row">.{{ row.extension }}</th>

                        <td class="pl-2"> 
                          <div 
                            aria-hidden="true"
                            class="h-3 overflow-hidden rounded bg-gray-100 dark:bg-gray-800">
                            <div 
                              class="h-full rounded bg-[var(--ui-primary)]"
                              :style="{width: `${row.percent}%`}"
                            />
                          </div>
                        </td>

                        <td class="tabular-nums text-right">  
                          {{ row.files.toLocaleString() }}  
                        </td>

                        <td class="tabular-nums text-right">
                          {{ row.percent.toFixed(1) }} %
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <UEmpty v-else
                    title="No confirmed extension data"
                    variant="subtle"
                  />
                </UCard>
              </div>
            </template>
          </UTabs>
        </div>
      </div>
    </UContainer>
  </div>
</template>
