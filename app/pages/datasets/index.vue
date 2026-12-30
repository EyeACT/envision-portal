<script setup lang="ts">
import dayjs from "dayjs";
import { DateFormatter, getLocalTimeZone } from "@internationalized/date";
import type { AccordionItem } from "@nuxt/ui";
import type { DiscoveryDatasetList } from "#shared/types/dataset";
import { repositorySources } from "#shared/constants/repositorySources";
import { modalities } from "#shared/constants/modalities";
import {
  verificationStatuses,
  type VerificationStatus,
} from "#shared/constants/verification";
definePageMeta({ layout: "public" });

useSeoMeta({
  title: "All Datasets",
});

const toast = useToast();

type ImageRange = "any" | "under100" | "100to999" | "1000to9999" | "10000plus";
const ITEMS_PER_PAGE = 5;
const page = ref(1);

// Links from other pages can open the catalog with a search or modality applied
const route = useRoute();
const searchFromLink = () =>
  typeof route.query.search === "string" ? route.query.search.trim() : "";
const modalitiesFromLink = () =>
  modalities
    .map((modality) => modality.value)
    .filter((value) => [route.query.modality].flat().includes(value));

const selectedKeywords = ref<string[]>([]);
const searchQuery = ref<string>(searchFromLink());
type ExternalFilter = "all" | "external" | "non-external";
const externalFilter = ref<ExternalFilter>("all");
type VerificationFilter = "all" | VerificationStatus;
const verificationFilter = ref<VerificationFilter>("all");
const selectedModalities = ref<string[]>(modalitiesFromLink());
const selectedImageRange = ref<ImageRange>("any");
type DatasetSort = "relevance" | "newest" | "oldest" | "images" | "title";
const sortBy = ref<DatasetSort>("relevance");

const df = new DateFormatter("en-US", {
  dateStyle: "medium",
});

const UNKNOWN_MODALITY_COLOR = "#9CA3AF";
const getModality = (value: string) =>
  modalities.find((m) => m.value === value.toLowerCase());
const dateRange = shallowRef();

const expandedKeywords = ref(new Set<number>());

const toggleKeywords = (datasetId: number) => {
  const next = new Set(expandedKeywords.value);

  if (next.has(datasetId)) {
    next.delete(datasetId);
  } else {
    next.add(datasetId);
  }

  expandedKeywords.value = next;
};

const overflowingKeywords = ref(new Set<number>());

const keywordRowObserver = import.meta.client
  ? new ResizeObserver((entries) => {
      const next = new Set(overflowingKeywords.value);
      for (const { target } of entries) {
        const el = target as HTMLElement;
        const id = Number(el.dataset.datasetId);
        if (el.scrollWidth > el.clientWidth) next.add(id);
        else next.delete(id);
      }
      overflowingKeywords.value = next;
    })
  : null;

const observeKeywordRow = (el: unknown) => {
  if (el instanceof HTMLElement) keywordRowObserver?.observe(el);
};

onBeforeUnmount(() => keywordRowObserver?.disconnect());

// Applied search term (sent to API when user submits search)
const appliedSearch = ref<string>(searchFromLink());

// The page stays open when only the link's filters change, such as when going
// back or choosing "Find data" in the header
watch(
  () => [route.query.search, route.query.modality],
  () => {
    searchQuery.value = searchFromLink();
    appliedSearch.value = searchFromLink();
    selectedModalities.value = modalitiesFromLink();
  },
);

// Build query params for API (reactive so we refetch when filters or page change)
const queryParams = computed(() => {
  const params: Record<string, string | number | string[]> = {
    page: page.value,
    limit: ITEMS_PER_PAGE,
  };

  if (appliedSearch.value) {
    params.search = appliedSearch.value;
  }

  if (selectedKeywords.value.length > 0) {
    params.keyword = selectedKeywords.value;
  }

  if (selectedModalities.value.length > 0) {
    params.modality = selectedModalities.value;
  }

  if (dateRange.value?.start) {
    params.dateFrom = dateRange.value.start
      .toDate(getLocalTimeZone())
      .toISOString();
  }
  if (dateRange.value?.end) {
    params.dateTo = dateRange.value.end
      .toDate(getLocalTimeZone())
      .toISOString();
  }
  if (externalFilter.value === "external") {
    params.external = "true";
  } else if (externalFilter.value === "non-external") {
    params.external = "false";
  }

  if (verificationFilter.value !== "all") {
    params.verification = verificationFilter.value;
  }

  if (selectedImageRange.value !== "any") {
    const bounds = imageRangeBounds[selectedImageRange.value];
    if (bounds.min !== undefined) params.imageCountMin = bounds.min;
    if (bounds.max !== undefined) params.imageCountMax = bounds.max;
  }

  params.sortBy = sortBy.value;

  return params;
});

const {
  data: response,
  error,
  pending,
} = await useFetch<{
  data: DiscoveryDatasetList[];
  total: number;
  modalityToTotalMap: Record<string, number>;
  sourceToTotalMap: Record<string, number>;
  verificationToTotalMap: Record<string, number>;
  repositoryToTotalMap: Record<string, number>;
  totalImageFiles: number;
}>("/api/discover/dataset", {
  query: queryParams,
  watch: [queryParams],
});

if (error.value) {
  toast.add({
    title: "Error fetching datasets",
    description: "Please try again later",
    icon: "material-symbols:error",
  });
}

const datasets = computed(() => response.value?.data ?? []);
const totalDatasets = computed(() => response.value?.total ?? 0);
const totalModalityFiles = computed(
  () => response.value?.modalityToTotalMap ?? {},
);
const totalSources = computed(() => response.value?.sourceToTotalMap ?? {});
const totalVerification = computed(
  () => response.value?.verificationToTotalMap ?? {},
);
const totalrepositorySources = computed(
  () => response.value?.repositoryToTotalMap,
);
const totalImageFiles = computed(() => response.value?.totalImageFiles);
const totalPages = computed(() =>
  Math.max(1, Math.ceil(totalDatasets.value / ITEMS_PER_PAGE)),
);

const getDaysAgo = (date: string | Date): string => {
  const daysAgo = dayjs(date).diff(dayjs(), "day");

  return daysAgo === 0
    ? "Today"
    : `${Math.abs(daysAgo)} day${Math.abs(daysAgo) > 1 ? "s" : ""} ago`;
};

const formatFileCount = (fileCount: number) => {
  if (fileCount >= 1000000) {
    const millions = (Math.round(fileCount / 100000) / 10).toFixed(1);
    return `${millions.replace(/\.0$/, "")}M`;
  }

  if (fileCount >= 1000) {
    const roundedThousands = Math.round(fileCount / 100) / 10;

    if (roundedThousands >= 1000) {
      return `1M`;
    }

    return `${roundedThousands.toFixed(1).replace(/\.0$/, "")}k+`;
  }

  return fileCount.toString();
};

const items = ref<AccordionItem[]>([
  { content: "", label: "Imaging Data Verification" },
  { content: "", label: "Imaging Modality" },
  { content: "", label: "Data Repository" },
  { content: "", label: "Publication Year" },
  { content: "", label: "Number of Images" },
  { content: "", label: "Keywords" },
]);

const searchDatasets = () => {
  appliedSearch.value = searchQuery.value.trim();
  page.value = 1;
};

const resetFilters = () => {
  selectedKeywords.value = [];
  dateRange.value = undefined;
  externalFilter.value = "all";
  verificationFilter.value = "all";
  appliedSearch.value = "";
  searchQuery.value = "";
  page.value = 1;
  selectedModalities.value = [];
  selectedImageRange.value = "any";
  sortBy.value = "relevance";
};

const hasActiveFilters = computed(() => {
  return (
    selectedKeywords.value.length ||
    dateRange.value !== undefined ||
    externalFilter.value !== "all" ||
    verificationFilter.value !== "all" ||
    appliedSearch.value !== "" ||
    selectedModalities.value.length
  );
});

const sourceItems = [
  { label: "All sources", value: "all" },
  { label: "Deposited on Envision Portal", value: "non-external" },
  { label: "Registered from external repository", value: "external" },
];

const verificationItems = [
  { label: "All datasets", value: "all", description: "" },
  ...verificationStatuses,
];

const numberOfImages = [
  { label: "Any number", value: "any" }, // no filter
  { label: "Fewer Than 100", value: "under100" },
  { label: "100 - 999", value: "100to999" },
  { label: "1000 - 9,999", value: "1000to9999" },
  { label: "10,000 or more", value: "10000plus" },
];

const imageRangeBounds = {
  under100: { min: 0, max: 99 },
  "100to999": { min: 100, max: 999 },
  "1000to9999": { min: 1000, max: 9999 },
  "10000plus": { min: 10000 },
} as const;

const sortOptions = [
  { label: "Most relevant", value: "relevance" },
  { label: "Newest", value: "newest" },
  { label: "Oldest", value: "oldest" },
  { label: "Most images", value: "images" },
  { label: "Title (A–Z)", value: "title" },
];

const getSourceValue = (value: string) =>
  (totalSources.value[value] ?? 0).toLocaleString();

const getVerificationValue = (value: string) =>
  (totalVerification.value[value] ?? 0).toLocaleString();

// When filters change, go back to page 1
watch(
  [
    selectedKeywords,
    dateRange,
    externalFilter,
    verificationFilter,
    appliedSearch,
    selectedModalities,
    sortBy,
    selectedImageRange,
  ],
  () => {
    page.value = 1;
  },
);
</script>

<template>
  <div>
    <UContainer>
      <div class="border-b border-gray-200 pt-10 pb-8">
        <h1 class="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
          Discover ophthalmic imaging datasets
        </h1>
        <p class="mt-3 max-w-3xl text-base leading-relaxed text-gray-600">
          Search datasets deposited on the Envision Portal and registered from
          Zenodo and Figshare. Imaging modalities are detected automatically by
          analyzing the image files in each dataset.
        </p>

        <!-- search bar -->
        <div class="mt-6 flex max-w-3xl items-center gap-3">
          <UInput
            v-model="searchQuery"
            type="text"
            size="xl"
            icon="i-lucide-search"
            placeholder="Search titles, descriptions, and keywords"
            class="flex-1"
            @keyup.enter="searchDatasets"
          />

          <UButton
            color="primary"
            variant="solid"
            size="xl"
            label="Search"
            class="px-6"
            @click="searchDatasets"
          />
        </div>

        <dl class="mt-8 flex flex-wrap gap-x-14 gap-y-4">
          <div class="flex flex-col gap-1">
            <dt class="text-sm text-gray-600">Datasets</dt>
            <dd class="text-2xl font-bold text-gray-900 tabular-nums">
              {{ totalDatasets.toLocaleString() }}
            </dd>
          </div>

          <div class="flex flex-col gap-1">
            <dt class="text-sm text-gray-600">Eye images classified</dt>
            <dd class="text-2xl font-bold text-gray-900 tabular-nums">
              {{ formatFileCount(totalImageFiles ?? 0) }}
            </dd>
          </div>

          <div class="flex flex-col gap-1">
            <dt class="text-sm text-gray-600">Imaging modalities</dt>
            <dd class="text-2xl font-bold text-gray-900 tabular-nums">
              {{ Object.keys(totalModalityFiles ?? {}).length }}
            </dd>
          </div>

          <div class="flex flex-col gap-1">
            <dt class="text-sm text-gray-600">Sources</dt>
            <dd class="text-2xl font-bold text-gray-900 tabular-nums">
              {{ Object.keys(totalrepositorySources ?? {}).length || 6 }}
            </dd>
          </div>
        </dl>
      </div>

      <div class="mt-8 flex flex-col gap-8 md:flex-row">
        <div class="flex flex-col">
          <h2 class="mb-2 text-sm font-semibold text-gray-900">Filters</h2>
          <div class="w-full md:w-[22rem] md:shrink-0">
            <UAccordion
              type="multiple"
              :ui="{ trigger: 'py-4' }"
              :items="items"
              :default-value="items.map((_ZodString, index) => String(index))"
            >
              <template #content="{ item }">
                <div v-if="item.label === 'Keywords'" class="px-2 pt-1 pb-6">
                  <UInputTags
                    v-model="selectedKeywords"
                    type="text"
                    placeholder="Filter by keyword..."
                    size="sm"
                    icon="i-lucide-search"
                  />
                </div>

                <div
                  v-else-if="item.label === 'Publication Year'"
                  class="px-2 pt-1 pb-6"
                >
                  <UPopover :popper="{ placement: 'bottom-start' }">
                    <UButton
                      color="neutral"
                      variant="soft"
                      icon="i-lucide-calendar"
                      class="hover:border-primary-300 hover:bg-primary-50 w-full justify-start gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-left text-sm transition-all"
                      :ui="{
                        base: 'text-gray-700 hover:text-primary-600',
                      }"
                    >
                      <template v-if="dateRange?.start">
                        <template v-if="dateRange?.end">
                          <span class="font-medium">
                            {{
                              df.format(
                                dateRange.start.toDate(getLocalTimeZone()),
                              )
                            }}
                          </span>
                          <span class="text-gray-400">-</span>
                          <span class="font-medium">
                            {{
                              df.format(
                                dateRange.end.toDate(getLocalTimeZone()),
                              )
                            }}
                          </span>
                        </template>
                        <template v-else>
                          <span class="font-medium">
                            {{
                              df.format(
                                dateRange.start.toDate(getLocalTimeZone()),
                              )
                            }}
                          </span>
                        </template>
                      </template>
                      <template v-else>
                        <span class="text-gray-400">Pick a date</span>
                      </template>
                    </UButton>

                    <template #content>
                      <UCalendar
                        v-model="dateRange"
                        class="rounded-lg border border-gray-200 bg-white p-3 shadow-lg"
                        :number-of-months="2"
                        range
                      />
                    </template>
                  </UPopover>
                </div>

                <div
                  v-else-if="item.label === 'Imaging Modality'"
                  class="space-y-4 px-2 pt-1 pb-6"
                >
                  <p class="pb-1 text-left text-xs leading-relaxed">
                    Detected automatically from the image files.
                  </p>
                  <div
                    v-for="modality in modalities"
                    class="flex w-full items-center"
                  >
                    <label
                      :key="modality.value"
                      class="flex min-w-0 flex-1 items-center gap-2"
                    >
                      <input
                        v-model="selectedModalities"
                        type="checkbox"
                        :value="modality.value"
                        class="shrink-0"
                      />
                      <span
                        aria-hidden="true"
                        :class="['size-2 shrink-0 rounded-full']"
                        :style="{ backgroundColor: `${modality.color}` }"
                      ></span>
                      <span class="flex flex-col leading-5">
                        <span class="text-sm font-semibold">{{
                          modality.shortLabel
                        }}</span>
                        <span class="text-xs whitespace-nowrap">{{
                          modality.longLabel
                        }}</span>
                      </span>
                    </label>
                    <span
                      class="w-14 shrink-0 text-left text-xs tabular-nums"
                      >{{
                        formatFileCount(totalModalityFiles[modality.value] ?? 0)
                      }}</span
                    >
                  </div>
                </div>

                <div
                  v-else-if="item.label === 'Data Repository'"
                  class="space-y-3 px-2 pt-1 pb-6"
                >
                  <div
                    v-for="source in sourceItems"
                    :key="source.value"
                    class="flex w-full items-center"
                  >
                    <label class="flex min-w-0 flex-1 items-center gap-2">
                      <input
                        v-model="externalFilter"
                        type="radio"
                        :value="source.value"
                        class="shrink-0"
                      />
                      <span class="text-sm whitespace-nowrap">{{
                        source.label
                      }}</span>
                    </label>
                    <span class="w-14 shrink-0 text-left text-xs tabular-nums">
                      {{ getSourceValue(source.value) }}
                    </span>
                  </div>

                  <div class="flex min-w-0 flex-wrap items-center gap-2 pt-3">
                    <UBadge
                      v-for="[rs, total] in Object.entries(
                        totalrepositorySources ?? {},
                      ).filter(([rs]) => rs !== '')"
                      color="neutral"
                      variant="subtle"
                      :key="rs"
                    >
                      <span>{{ rs }}</span>
                      <span>{{ total }}</span>
                    </UBadge>
                  </div>
                </div>

                <div
                  v-else-if="item.label === 'Imaging Data Verification'"
                  class="space-y-3 px-2 pt-1 pb-6"
                >
                  <p class="pb-1 text-left text-xs leading-relaxed">
                    Whether eye images were found in the dataset's files.
                  </p>
                  <div
                    v-for="option in verificationItems"
                    :key="option.value"
                    class="flex w-full items-start"
                  >
                    <label
                      class="flex min-w-0 flex-1 items-start gap-2"
                      :title="option.description || undefined"
                    >
                      <input
                        v-model="verificationFilter"
                        type="radio"
                        :value="option.value"
                        class="mt-1 shrink-0"
                      />
                      <span class="text-sm">{{ option.label }}</span>
                    </label>
                    <span class="w-14 shrink-0 text-left text-xs tabular-nums">
                      {{ getVerificationValue(option.value) }}
                    </span>
                  </div>
                </div>

                <div
                  v-else-if="item.label === 'Number of Images'"
                  class="px-2 pt-1 pb-6"
                >
                  <URadioGroup
                    v-model="selectedImageRange"
                    :items="numberOfImages"
                    :ui="{ fieldset: 'gap-y-3' }"
                  />
                </div>
              </template>
            </UAccordion>
          </div>
        </div>

        <div class="flex w-full min-w-0 flex-col gap-4 md:flex-1">
          <!-- Dataset counts and reset button -->
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div v-if="hasActiveFilters">
              <UButton
                color="neutral"
                variant="soft"
                icon="i-lucide-x"
                size="sm"
                class="transition-all hover:bg-red-50 hover:text-red-600"
                @click="resetFilters"
              >
                Reset filters
              </UButton>
            </div>
            <div v-else class="flex-1"></div>

            <div class="flex gap-4 text-sm text-gray-600">
              <span>
                Showing
                <strong v-if="totalDatasets" class="text-gray-900"
                  >{{ page * ITEMS_PER_PAGE - (ITEMS_PER_PAGE - 1) }} -
                  {{ Math.min(page * ITEMS_PER_PAGE, totalDatasets) }}</strong
                >
                <strong v-else class="text-gray-900">0</strong>
                of
                <strong class="text-gray-900">{{
                  totalDatasets.toLocaleString()
                }}</strong>
                {{ totalDatasets === 1 ? "dataset" : "datasets" }}
              </span>

              <span v-if="hasActiveFilters" class="text-gray-400">
                (filtered)
              </span>
            </div>

            <div class="flex gap-4 text-sm text-gray-600">
              <USelect
                v-model="sortBy"
                :items="sortOptions"
                aria-label="Sort datasets"
                class="w-48"
                icon="i-lucide-arrow-down-up"
              />
            </div>
          </div>

          <!-- Data List Wrapper with Loading Overlay -->
          <OverlayLoader :loading="pending" overlay>
            <NuxtLink
              v-for="dataset in datasets"
              :key="dataset.id"
              :to="`/datasets/${dataset.id}`"
            >
              <UCard
                class="my-4 rounded-lg border border-gray-200 bg-white p-2 transition-all hover:shadow-lg"
              >
                <template #header>
                  <div class="flex flex-col">
                    <div class="flex items-start justify-between gap-2">
                      <div class="mb-1 flex items-start gap-2">
                        <UTooltip
                          :text="
                            dataset.registrationSource === 'Manual Registration'
                              ? 'This dataset was registered manually by our review team.'
                              : dataset.registrationSource ===
                                  'Automatic Registration'
                                ? 'This dataset was found via our automated discovery process.'
                                : 'This dataset was published on the Envision Portal.'
                          "
                        >
                          <UBadge
                            :icon="
                              repositorySources.find(
                                (rs) =>
                                  rs.name.toLowerCase() ===
                                  dataset.datasetSource.toLowerCase(),
                              )?.icon ?? 'i-lucide-files'
                            "
                            :color="
                              dataset.datasetSource !== '' ? 'error' : 'primary'
                            "
                            variant="subtle"
                          >
                            {{ dataset.datasetSource || "Envision Portal" }}
                          </UBadge>
                          <UBadge
                            v-if="
                              dataset.registrationSource ===
                              'Manual Registration'
                            "
                            color="info"
                            variant="subtle"
                            icon="i-lucide-user-check"
                          >
                            Manually registered
                          </UBadge>
                          <UBadge
                            v-else-if="dataset.external"
                            color="warning"
                            variant="subtle"
                            icon="i-lucide-orbit"
                          >
                            Auto-discovered
                          </UBadge>
                        </UTooltip>

                        <UBadge
                          v-if="dataset.versionTitle"
                          color="neutral"
                          variant="outline"
                        >
                          Version {{ dataset.versionTitle }}
                        </UBadge>
                      </div>

                      <div class="flex shrink-0 items-center gap-2">
                        <UBadge
                          v-if="dataset.maskFileCount"
                          color="neutral"
                          variant="subtle"
                          icon="i-lucide-files"
                          class="tabular-nums"
                        >
                          {{ formatFileCount(dataset.maskFileCount) }} masks
                        </UBadge>
                        <UBadge
                          color="neutral"
                          variant="subtle"
                          icon="i-lucide-image"
                          class="tabular-nums"
                        >
                          {{ formatFileCount(dataset.imageFileCount ?? 0) }}
                          images
                        </UBadge>
                      </div>
                    </div>

                    <h2 class="text-xl font-semibold text-blue-400">
                      {{ dataset.title }}
                    </h2>
                  </div>

                  <p class="mt-1 text-xs text-gray-500">
                    {{
                      dataset.registrationSource === "Manual Registration" ||
                      dataset.registrationSource === "Automatic Registration"
                        ? "Registered"
                        : "Published"
                    }}
                    on
                    <time :datetime="dayjs(dataset.created).toISOString()">
                      {{ dayjs(dataset.created).format("MMMM D, YYYY") }}
                    </time>

                    ({{ getDaysAgo(dataset.created) }})
                  </p>
                </template>

                <div
                  :class="[
                    'space-y-4',
                    dataset.keywords?.length
                      ? 'mb-3 border-b border-gray-200 pb-4'
                      : '',
                  ]"
                >
                  <p class="line-clamp-3 text-sm text-gray-500">
                    {{ dataset.description || "No description available." }}
                  </p>

                  <div
                    class="flex h-3 w-full overflow-hidden rounded-full bg-gray-100"
                    role="img"
                    aria-label="Modality breakdown"
                  >
                    <div
                      v-for="modalityRecord in dataset.modalities.filter(
                        (m) => m.fileCount !== 0,
                      )"
                      :class="['h-full shrink-0']"
                      :style="{
                        width: `${(modalityRecord.fileCount / dataset.modalityFileCount) * 100}%`,
                        backgroundColor:
                          getModality(modalityRecord.modality.toLowerCase())
                            ?.color ?? UNKNOWN_MODALITY_COLOR,
                      }"
                    ></div>
                  </div>

                  <div class="flex flex-wrap gap-2">
                    <div
                      v-for="modalityRecord in dataset.modalities.filter(
                        (m) => m.fileCount !== 0,
                      )"
                      :class="[
                        'inline-flex items-center gap-2 rounded-lg border px-3 py-0.5',
                      ]"
                      ,
                      :style="{
                        backgroundColor:
                          getModality(modalityRecord.modality)?.badgeColor ??
                          UNKNOWN_MODALITY_COLOR,
                        borderColor:
                          getModality(modalityRecord.modality)?.borderColor ??
                          UNKNOWN_MODALITY_COLOR,
                      }"
                    >
                      <span
                        aria-hidden="true"
                        :class="['size-2 shrink-0 rounded-full']"
                        :style="{
                          backgroundColor:
                            getModality(modalityRecord.modality)?.color ??
                            UNKNOWN_MODALITY_COLOR,
                        }"
                      ></span>
                      <span class="flex items-baseline gap-1">
                        <span class="text-sm font-medium">{{
                          getModality(modalityRecord.modality)?.shortLabel ??
                          modalityRecord.modality.toLowerCase()
                        }}</span>
                        <span class="text-xs text-gray-500 tabular-nums">{{
                          formatFileCount(modalityRecord.fileCount)
                        }}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  v-if="dataset.keywords && dataset.keywords.length > 0"
                  class="flex min-w-0 items-start gap-2"
                >
                  <Icon
                    name="i-lucide-tag"
                    size="16"
                    class="mt-0.5 shrink-0 text-gray-500"
                    aria-hidden="true"
                  />

                  <div
                    :ref="observeKeywordRow"
                    :data-dataset-id="dataset.id"
                    :class="[
                      'flex min-w-0 flex-1 items-center gap-1.5',
                      expandedKeywords.has(dataset.id)
                        ? 'flex-wrap'
                        : 'overflow-hidden mask-r-from-85%',
                    ]"
                  >
                    <UBadge
                      v-for="keyword in dataset.keywords"
                      :key="keyword"
                      variant="subtle"
                      color="neutral"
                      class="max-w-60 shrink-0 border-0 text-xs capitalize"
                      :title="keyword"
                    >
                      <span class="truncate">{{ keyword }}</span>
                    </UBadge>
                  </div>

                  <UButton
                    v-if="
                      expandedKeywords.has(dataset.id) ||
                      overflowingKeywords.has(dataset.id)
                    "
                    size="xs"
                    variant="link"
                    class="shrink-0 px-1 whitespace-nowrap"
                    @click.prevent.stop="toggleKeywords(dataset.id)"
                  >
                    {{
                      expandedKeywords.has(dataset.id)
                        ? "Show less"
                        : `Show all ${dataset.keywords.length}`
                    }}
                  </UButton>
                </div>
              </UCard>
            </NuxtLink>

            <div
              v-if="totalDatasets < 1"
              class="flex min-h-64 items-center justify-center"
            >
              <p class="text-center text-gray-800">No results found</p>
            </div>
          </OverlayLoader>

          <div v-if="totalPages > 1" class="mt-6 flex justify-center">
            <UPagination
              v-model:page="page"
              :items-per-page="ITEMS_PER_PAGE"
              :total="totalDatasets"
            />
          </div>
        </div>
      </div>
    </UContainer>
  </div>
</template>
