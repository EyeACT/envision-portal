<script setup lang="ts">
import { modalities } from "#shared/constants/modalities";

useSeoMeta({
  title: "Home",
  description:
    "Search public repositories for eye imaging data in one place. Invited teams can also prepare and share their own datasets.",
});

definePageMeta({
  layout: "public",
});

const { data: summary } = await useFetch("/api/discover/summary");

const hasCatalog = computed(() => (summary.value?.totalDatasets ?? 0) > 0);

const searchTerm = ref("");
const exampleSearches = [
  "Glaucoma",
  "Diabetic retinopathy",
  "Macular degeneration",
];

const searchCatalog = () => {
  const search = searchTerm.value.trim();

  return navigateTo({ path: "/datasets", query: search ? { search } : {} });
};

const REPOSITORY_NAMES: Record<string, string> = {
  datacite: "DataCite",
  osf: "OSF",
};

const repositoryName = (source: string) =>
  REPOSITORY_NAMES[source.toLowerCase()] ?? (source || "Envision Portal");

const repositories = computed(() => {
  const entries = Object.entries(summary.value?.datasetsBySource ?? {}).sort(
    ([, a], [, b]) => b - a,
  );
  const largest = entries[0]?.[1] ?? 1;

  return entries.map(([source, count]) => ({
    name: repositoryName(source),
    count,
    share: (count / largest) * 100,
  }));
});

const getModality = (value: string) =>
  modalities.find((modality) => modality.value === value.toLowerCase());

const shareSteps = [
  {
    title: "Describe the study and the data",
    text: "Guided forms cover the study, the dataset, and a healthsheet that records how the data were collected and what they should be used for.",
  },
  {
    title: "Upload files and check the structure",
    text: "The validator compares your folders with the clinical dataset structure and lists what is missing or misnamed.",
  },
  {
    title: "Choose who can use it",
    text: "Make the dataset public, or review each request yourself and exchange a signed data use agreement.",
  },
  {
    title: "Publish a version",
    text: "Files are frozen for the release. When the data change, publish a new version and earlier ones stay in place.",
  },
];

const datasetTree: {
  name: string;
  folder?: boolean;
  generated?: boolean;
  nested?: boolean;
}[] = [
  { name: "retinal_oct", folder: true },
  { name: "manifest.tsv", nested: true },
  { name: "retinal_octa", folder: true },
  { name: "retinal_photography", folder: true },
  { name: "clinical_data", folder: true },
  { name: "participants.tsv" },
  { name: "dataset_description.json", generated: true },
  { name: "study_description.json", generated: true },
  { name: "healthsheet.md", generated: true },
  { name: "README.md", generated: true },
  { name: "CHANGELOG.md", generated: true },
  { name: "LICENSE.txt", generated: true },
];

const safeguards = [
  {
    title: "You control access",
    text: "Controlled datasets are only released after the owner approves the request.",
  },
  {
    title: "Your team has roles",
    text: "Invite colleagues as viewers, editors, or admins, so people only change what they should.",
  },
  {
    title: "The code is open",
    text: "Anyone can read the source, report an issue, or suggest a change on GitHub.",
  },
];

// Project years start in September. Development began in September 2024.
const now = new Date();
const currentYearIndex =
  now.getFullYear() - 2024 - (now.getMonth() < 8 ? 1 : 0);

const timelineItems = [
  {
    title:
      "Platform foundation: architecture, standards, and first build (2024/2025)",
    list: [
      "Agree on the technical architecture and end-to-end user workflow so everyone is aligned on the big decisions",
      "Identify data standards to make datasets FAIR and AI-ready (CMDS structure, DICOM for imaging, OMOP for clinical tables)",
      "Create initial wireframes and start building the core platform code",
      "Set up an open-source development approach (public GitHub, contributor-friendly structure)",
    ],
  },
  {
    title: "First dataset and public launch (2025/2026)",
    list: [
      "Standardize the first new dataset and publish it through the platform",
      "Build the essentials for sharing: storage, DOI minting, dataset landing pages, and an access workflow",
      "Index ~10 external eye imaging datasets from other repositories into the Envision Portal database",
      "Launch Envision Portal so users can access the new dataset and discover indexed external datasets",
      "Publish user and developer documentation, and set up a process for ongoing updates",
      "Begin community outreach through conferences and webinars",
    ],
  },
  {
    title: "Upload experience and early automation (2026/2027)",
    list: [
      "Build user-facing workflows to upload, manage, standardize, and share datasets in Envision Portal",
      "Kick off automation for data standardization and preparation",
      "Implement PHI detection/removal tooling, plus validation checks",
      "Add dataset versioning workflows",
      "Develop an automated pipeline to detect and index eye imaging datasets from other repositories",
      "Define a federated learning approach with the Alzheimer's Disease Data Initiative (ADDI)",
      "If needed, build a desktop upload/download app to improve the experience for large transfers",
    ],
  },
  {
    title: "Controlled access, better discovery, and reuse (2027/2028)",
    list: [
      "Continue improving data standardization tooling and automation",
      "Implement advanced data access features, including controlled access request workflows",
      "Add stronger dataset discovery features, including improved search and filtering",
      "Deliver a robust API for integration with AI/ML pipelines",
      "Add in-portal preview and visualization for common formats (CSV, XLSX, DICOM, BMP, and other common image formats) before download",
      "Build initial federated learning capabilities",
      "Support more datasets shared by external groups and expand the external index",
    ],
  },
  {
    title:
      "Scale, security validation, and long-term sustainability (2028/2029)",
    list: [
      "Complete federated learning capabilities",
      "Conduct full security validation to prepare for large-scale independent submissions and sharing",
      "Establish contribution guidelines and support community-driven extensions of the platform",
      "Pursue outreach for wide adoption and formal recognition as a trusted domain repository",
      "Execute the sustainability plan to support development and operations beyond current funding",
    ],
  },
];
</script>

<template>
  <div>
    <UContainer class="pt-8 pb-20 lg:pt-14 lg:pb-28">
      <div
        class="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:gap-14"
      >
        <div>
          <h1
            class="font-display text-highlighted text-5xl leading-[1.04] font-bold tracking-tight text-balance sm:text-6xl"
          >
            Find, share, and reuse eye imaging data
          </h1>

          <p class="text-toned mt-6 max-w-xl text-lg leading-relaxed">
            Envision Portal is an open-source platform for vision researchers
            and AI developers. Search public repositories in one place, and see
            what kinds of scans each dataset holds before you open it.
          </p>

          <form
            class="mt-8 flex max-w-xl flex-col gap-3 sm:flex-row"
            role="search"
            @submit.prevent="searchCatalog"
          >
            <UInput
              v-model="searchTerm"
              size="xl"
              icon="i-lucide-search"
              placeholder="Condition, modality, or keyword"
              aria-label="Search datasets"
              class="flex-1"
            />
            <UButton type="submit" size="xl" class="justify-center px-6">
              Search datasets
            </UButton>
          </form>

          <p class="text-muted mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span>Try</span>
            <NuxtLink
              v-for="example in exampleSearches"
              :key="example"
              :to="{ path: '/datasets', query: { search: example } }"
              class="text-toned hover:text-primary underline underline-offset-4"
            >
              {{ example }}
            </NuxtLink>
          </p>

          <p class="text-toned mt-10">
            Have data to share? The portal is invite-only for now.
            <NuxtLink
              to="/contact"
              class="text-primary font-semibold underline underline-offset-4"
            >
              Ask for an invitation
            </NuxtLink>
          </p>
        </div>

        <HomeRetinaViewer :image-counts="summary?.imagesByModality" />
      </div>
    </UContainer>

    <section v-if="hasCatalog && summary" class="bg-muted py-20 lg:py-28">
      <UContainer>
        <h2
          class="font-display text-highlighted max-w-3xl text-3xl font-bold tracking-tight text-balance sm:text-4xl"
        >
          Look for eye imaging data across
          {{ summary.totalDatasets.toLocaleString("en-US") }} public records
        </h2>
        <p class="text-toned mt-4 max-w-2xl text-lg leading-relaxed">
          Eye imaging data are scattered across general-purpose repositories. We
          gather records that may contain them and, where we can read the image
          files, label the kinds of scans inside. So far that covers
          {{ formatCompactCount(summary.totalImages) }} images. Most records are
          found automatically, so a few will be off topic.
        </p>

        <div
          class="mt-12 grid gap-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-20"
        >
          <div>
            <h3 class="text-highlighted font-semibold">
              Where the records come from
            </h3>
            <dl class="mt-5 space-y-4">
              <div v-for="repository in repositories" :key="repository.name">
                <div class="flex justify-between text-sm">
                  <dt class="text-toned">{{ repository.name }}</dt>
                  <dd class="text-highlighted font-medium tabular-nums">
                    {{ repository.count.toLocaleString("en-US") }}
                  </dd>
                </div>
                <div class="bg-accented mt-1.5 h-1.5" aria-hidden="true">
                  <div
                    class="bg-primary h-full min-w-0.5"
                    :style="{ width: `${repository.share}%` }"
                  />
                </div>
              </div>
            </dl>
          </div>

          <div>
            <h3 class="text-highlighted font-semibold">
              Datasets with several kinds of scans
            </h3>
            <ul class="divide-accented border-accented mt-3 divide-y border-b">
              <li v-for="dataset in summary.examples" :key="dataset.id">
                <NuxtLink
                  :to="`/datasets/${dataset.id}`"
                  class="group block py-5"
                >
                  <p
                    class="text-highlighted group-hover:text-primary line-clamp-2 font-medium group-hover:underline"
                  >
                    {{ dataset.title }}
                  </p>
                  <div
                    v-if="dataset.modalityFileCount"
                    class="mt-3 flex h-2 gap-0.5"
                    aria-hidden="true"
                  >
                    <div
                      v-for="record in dataset.modalities.filter(
                        (m) => m.fileCount,
                      )"
                      :key="record.modality"
                      class="min-w-1"
                      :style="{
                        backgroundColor: getModality(record.modality)?.color,
                        flexGrow: record.fileCount,
                      }"
                    />
                  </div>
                  <div
                    class="text-muted mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm"
                  >
                    <span
                      v-for="record in dataset.modalities.filter(
                        (m) => m.fileCount,
                      )"
                      :key="record.modality"
                      class="flex items-center gap-1.5"
                    >
                      <span
                        class="size-2 rounded-full"
                        :style="{
                          backgroundColor: getModality(record.modality)?.color,
                        }"
                        aria-hidden="true"
                      />
                      {{
                        getModality(record.modality)?.shortLabel ??
                        record.modality
                      }}
                      <span class="tabular-nums">{{ record.fileCount }}</span>
                    </span>
                    <span class="sm:ml-auto">
                      {{ repositoryName(dataset.datasetSource) }}
                    </span>
                  </div>
                </NuxtLink>
              </li>
            </ul>
            <UButton to="/datasets" variant="outline" size="lg" class="mt-6">
              Browse all datasets
            </UButton>
          </div>
        </div>
      </UContainer>
    </section>

    <section id="share" class="py-20 lg:py-28">
      <UContainer>
        <div
          class="grid gap-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-20"
        >
          <div>
            <h2
              class="font-display text-highlighted text-3xl font-bold tracking-tight text-balance sm:text-4xl"
            >
              Turn a folder of scans into a dataset people can reuse
            </h2>
            <p class="text-toned mt-4 max-w-lg text-lg leading-relaxed">
              Sharing on the portal is by invitation for now. This is how it
              works for invited teams.
            </p>
            <ol class="mt-10 space-y-8">
              <li
                v-for="(step, index) in shareSteps"
                :key="step.title"
                class="grid grid-cols-[2.5rem_1fr]"
              >
                <span
                  class="font-display text-primary text-2xl leading-7 font-bold"
                  aria-hidden="true"
                >
                  {{ index + 1 }}
                </span>
                <div>
                  <h3 class="text-highlighted text-lg font-semibold">
                    {{ step.title }}
                  </h3>
                  <p class="text-toned mt-1.5 max-w-lg leading-relaxed">
                    {{ step.text }}
                  </p>
                </div>
              </li>
            </ol>
            <div class="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
              <UButton to="/contact" size="xl">Ask for an invitation</UButton>
              <NuxtLink
                to="/share-dataset"
                class="text-primary font-medium underline underline-offset-4"
              >
                Already published elsewhere? Register it without an account
              </NuxtLink>
            </div>
          </div>

          <div class="self-center">
            <div class="border-accented rounded-xl border p-6 sm:p-8">
              <h3 class="text-highlighted font-semibold">
                What a release contains
              </h3>
              <ul class="mt-4">
                <li
                  v-for="entry in datasetTree"
                  :key="entry.name"
                  class="flex items-center gap-2.5 py-1.5 text-sm sm:text-base"
                  :class="{ 'pl-7': entry.nested }"
                >
                  <Icon
                    :name="entry.folder ? 'i-lucide-folder' : 'i-lucide-file'"
                    size="18"
                    class="shrink-0"
                    :class="entry.generated ? 'text-primary' : 'text-dimmed'"
                  />
                  <span class="text-highlighted">{{ entry.name }}</span>
                  <span
                    v-if="entry.generated"
                    class="text-primary ml-auto text-sm"
                  >
                    written for you
                  </span>
                </li>
              </ul>
            </div>
            <p class="text-muted mt-3 text-sm">
              Example contents. Folders depend on the data you collect.
            </p>
          </div>
        </div>

        <dl
          class="border-accented mt-20 grid gap-8 border-t pt-10 md:grid-cols-3 lg:gap-14"
        >
          <div v-for="safeguard in safeguards" :key="safeguard.title">
            <dt class="text-highlighted text-lg font-semibold">
              {{ safeguard.title }}
            </dt>
            <dd class="text-toned mt-1.5 leading-relaxed">
              {{ safeguard.text }}
            </dd>
          </div>
        </dl>
        <p class="mt-8">
          <NuxtLink
            to="/trust"
            class="text-primary font-medium underline underline-offset-4"
          >
            How we look after data
          </NuxtLink>
        </p>
      </UContainer>
    </section>

    <section
      id="roadmap"
      class="to-muted bg-linear-to-b from-transparent to-60% pt-8 pb-20 lg:pt-12 lg:pb-28"
    >
      <UContainer>
        <div class="max-w-2xl">
          <h2
            class="font-display text-highlighted text-3xl font-bold tracking-tight sm:text-4xl"
          >
            Roadmap
          </h2>
          <p class="text-toned mt-4 text-lg leading-relaxed">
            Envision Portal is a five-year project. These are the goals for each
            year, and where we are now.
          </p>
        </div>

        <UiTimeline
          class="mt-6"
          :items="
            timelineItems.map((_, index) => ({
              id: `year-${index}`,
              label: `Year ${index + 1}`,
            }))
          "
        >
          <template
            v-for="(item, index) in timelineItems"
            :key="index"
            #[`year-${index}`]
          >
            <div class="min-w-0 flex-1 pl-18 md:pl-0">
              <p class="text-primary mb-1 text-lg font-bold md:hidden">
                Year {{ index + 1 }}
              </p>
              <UBadge
                v-if="index === currentYearIndex"
                size="lg"
                variant="subtle"
                class="mb-3"
              >
                We are here
              </UBadge>
              <h3 class="text-highlighted mb-4 text-xl font-semibold">
                {{ item.title }}
              </h3>
              <ul class="text-toned list-disc space-y-2 pl-5 leading-relaxed">
                <li v-for="task in item.list" :key="task">{{ task }}</li>
              </ul>
            </div>
          </template>
        </UiTimeline>
      </UContainer>
    </section>

    <section class="bg-teal-950 py-20 text-white lg:py-24">
      <UContainer
        class="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between"
      >
        <div class="max-w-2xl">
          <h2
            class="font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl"
          >
            Have eye imaging data to share?
          </h2>
          <p class="mt-4 text-lg text-teal-100">
            Ask us for an invitation to prepare it on the portal. If it is
            already published somewhere else, you can register it here without
            an account.
          </p>
        </div>
        <div class="flex shrink-0 flex-wrap gap-3">
          <UButton
            to="/contact"
            size="xl"
            class="bg-white text-teal-950 hover:bg-teal-100"
          >
            Ask for an invitation
          </UButton>
          <UButton
            to="/share-dataset"
            size="xl"
            variant="outline"
            class="bg-transparent text-white ring-white/50 hover:bg-white/10"
          >
            Register a dataset
          </UButton>
        </div>
      </UContainer>
    </section>
  </div>
</template>
