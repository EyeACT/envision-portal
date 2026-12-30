<script setup lang="ts">
useSeoMeta({
  title: "About",
  description:
    "Why Envision Portal exists, who it is for, what works today, and who builds it.",
});

definePageMeta({
  layout: "public",
});

const toast = useToast();

// Compliance rates from Gim et al. (2025), Experimental Eye Research
const fairPrinciples = [
  {
    name: "Findable",
    compliance: 5,
    response:
      "Records from public repositories sit in one catalog, searchable by condition, keyword, and type of scan.",
  },
  {
    name: "Accessible",
    compliance: 82,
    response:
      "Each record links to its source and shows the access details we have for it.",
  },
  {
    name: "Interoperable",
    compliance: 73,
    response:
      "Datasets prepared here follow a shared folder structure designed around DICOM images and OMOP clinical tables.",
  },
  {
    name: "Reusable",
    compliance: 0,
    response:
      "A license, a README, and a healthsheet on how the data were collected are part of every release.",
  },
];

const audiences = [
  {
    title: "Vision researchers",
    text: "Find existing data before collecting more, and see which scan types a dataset holds before you open it.",
    link: "Search the catalog",
    to: "/datasets",
  },
  {
    title: "AI and machine learning developers",
    text: "Filter by scan type and number of images to find training and test data, and check the license where one is listed.",
    link: "Browse OCT datasets",
    to: "/datasets?modality=oct",
  },
  {
    title: "Data stewards",
    text: "Invited teams can manage who edits a dataset, review access requests, and keep signed data use agreements in one place.",
    link: "Read the documentation",
    to: "/docs",
  },
];

const flow = [
  {
    title: "Data come in",
    icon: "i-lucide-database",
    items: [
      "Records indexed from public repositories",
      "Datasets registered by their authors",
      "New datasets uploaded by invited teams",
    ],
  },
  {
    title: "The portal adds structure",
    icon: "i-lucide-folder-check",
    items: [
      "Image files are classified by scan type",
      "Folders are checked against a standard",
      "Documentation is written from guided forms",
    ],
  },
  {
    title: "Researchers put them to use",
    icon: "i-lucide-microscope",
    items: [
      "Search and compare datasets",
      "Check the license and access terms",
      "Follow the link to the data at its source",
    ],
  },
];

const availableNow = [
  "Search for eye imaging data across public repositories",
  "Guided forms for study and dataset metadata",
  "Dataset structure validator",
  "Team roles and invitations",
  "Public and controlled access, with data use agreements",
  "Versioned releases",
];

const comingNext = [
  "Automated checks for protected health information",
  "Image and table previews in the browser",
  "An API for AI and machine learning pipelines",
  "Federated learning with the Alzheimer's Disease Data Initiative",
];

const organizations = [
  {
    name: "FAIR Data Innovations Hub",
    role: "Designs and builds the portal. A division of the California Medical Innovations Institute in San Diego.",
    to: "https://fairdataihub.org",
  },
  {
    name: "University of Washington",
    role: "Eye ACT study partner.",
    to: "https://www.washington.edu",
  },
  {
    name: "Kaiser Permanente Washington",
    role: "Eye ACT study partner. Study participants enrolled through its health system.",
    to: "https://www.kpwashingtonresearch.org",
  },
];

const citation =
  "Soundarajan, S., Portillo, D., ONeill, J., Zeinali, N., Wue, Y., Lee, C., & Patel, B. (2026). White Paper - Envision Portal (1.0.0). Zenodo. https://doi.org/10.5281/zenodo.18177260";

const copyCitation = async () => {
  try {
    await navigator.clipboard.writeText(citation);
    toast.add({ title: "Citation copied", color: "success" });
  } catch {
    toast.add({
      title: "Couldn't copy the citation",
      description: "Select the text and copy it instead.",
      color: "error",
    });
  }
};
</script>

<template>
  <div>
    <UContainer class="pt-10 pb-20 lg:pt-16 lg:pb-24">
      <h1
        class="font-display text-highlighted max-w-4xl text-4xl leading-[1.08] font-bold tracking-tight text-balance sm:text-6xl"
      >
        Eye scans can teach us more when researchers can share them
      </h1>
      <div
        class="text-toned mt-8 grid max-w-5xl gap-6 text-lg leading-relaxed md:grid-cols-2 md:gap-12"
      >
        <p>
          Images of the retina help researchers study eye disease, and may offer
          early clues to conditions elsewhere in the body, including Alzheimer's
          disease. AI makes those images more useful, but only when there are
          enough well-described examples to learn from.
        </p>
        <p>
          Envision Portal is a cloud-based, open-source platform for that data.
          It brings records from public repositories into one catalog, and helps
          invited research teams prepare, document, and share new datasets.
        </p>
      </div>
    </UContainer>

    <section class="bg-teal-950 py-20 text-white lg:py-28">
      <UContainer>
        <h2
          class="font-display max-w-3xl text-3xl font-bold tracking-tight text-balance sm:text-4xl"
        >
          Most shared eye imaging data are hard to find and harder to reuse
        </h2>
        <p class="mt-4 max-w-2xl text-lg leading-relaxed text-teal-100">
          A 2025 study checked public OCT datasets for age-related macular
          degeneration against the FAIR principles: findable, accessible,
          interoperable, and reusable. None met all four.
        </p>

        <div class="mt-12">
          <div
            class="hidden grid-cols-[11rem_minmax(0,1fr)_minmax(0,1fr)] gap-10 pb-3 text-sm text-teal-200 md:grid"
            aria-hidden="true"
          >
            <span>Principle</span>
            <span>Compliance found in the study</span>
            <span>What the portal does about it</span>
          </div>
          <dl class="divide-y divide-white/15 border-y border-white/15">
            <div
              v-for="principle in fairPrinciples"
              :key="principle.name"
              class="grid gap-3 py-6 md:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1fr)] md:items-center md:gap-10"
            >
              <dt class="font-display text-xl font-bold">
                {{ principle.name }}
              </dt>
              <dd class="flex items-center gap-4">
                <div class="h-3 flex-1 bg-white/15" aria-hidden="true">
                  <div
                    class="h-full bg-teal-300"
                    :style="{ width: `${principle.compliance}%` }"
                  />
                </div>
                <span
                  class="w-14 text-right text-xl font-semibold tabular-nums"
                >
                  {{ principle.compliance }}%
                </span>
              </dd>
              <dd class="leading-relaxed text-teal-50">
                {{ principle.response }}
              </dd>
            </div>
          </dl>
          <p class="mt-5 max-w-3xl text-sm leading-relaxed text-teal-200">
            Source:
            <a
              href="https://doi.org/10.1016/j.exer.2025.110342"
              target="_blank"
              rel="noopener noreferrer"
              class="underline underline-offset-4 hover:text-white"
              >Gim et al., Experimental Eye Research, 2025</a
            >. Members of our team are among the authors. An
            <a
              href="https://doi.org/10.1016/S2589-7500(20)30240-5"
              target="_blank"
              rel="noopener noreferrer"
              class="underline underline-offset-4 hover:text-white"
              >earlier review of 94 public datasets</a
            >
            also found that basic details such as age, sex, and ethnicity were
            poorly reported.
          </p>
        </div>
      </UContainer>
    </section>

    <section class="py-20 lg:py-28">
      <UContainer>
        <h2
          class="font-display text-highlighted text-3xl font-bold tracking-tight sm:text-4xl"
        >
          How it fits together
        </h2>
        <ol class="mt-10 grid gap-4 lg:grid-cols-3 lg:gap-0">
          <li
            v-for="(stage, index) in flow"
            :key="stage.title"
            class="border-accented relative border p-7 max-lg:rounded-xl lg:border-r-0 lg:first:rounded-l-xl lg:last:rounded-r-xl lg:last:border-r"
            :class="{ 'bg-primary/10': index === 1 }"
          >
            <Icon :name="stage.icon" size="28" class="text-primary" />
            <h3 class="text-highlighted mt-4 text-lg font-semibold">
              {{ stage.title }}
            </h3>
            <ul class="text-toned mt-3 space-y-2">
              <li v-for="item in stage.items" :key="item">{{ item }}</li>
            </ul>
            <span
              v-if="index < flow.length - 1"
              class="border-accented bg-default text-primary absolute z-10 flex size-9 items-center justify-center rounded-full border max-lg:-bottom-6.5 max-lg:left-1/2 max-lg:-translate-x-1/2 lg:top-1/2 lg:-right-4.5 lg:-translate-y-1/2"
              aria-hidden="true"
            >
              <Icon
                name="i-lucide-chevron-right"
                size="20"
                class="max-lg:rotate-90"
              />
            </span>
          </li>
        </ol>

        <h2
          class="font-display text-highlighted mt-24 text-3xl font-bold tracking-tight sm:text-4xl"
        >
          Who it is for
        </h2>
        <div class="mt-10 grid gap-10 md:grid-cols-3 lg:gap-14">
          <div v-for="audience in audiences" :key="audience.title">
            <h3 class="text-highlighted text-lg font-semibold">
              {{ audience.title }}
            </h3>
            <p class="text-toned mt-2 leading-relaxed">{{ audience.text }}</p>
            <NuxtLink
              :to="audience.to"
              :external="audience.to === '/docs'"
              class="text-primary mt-3 inline-block font-medium underline underline-offset-4"
            >
              {{ audience.link }}
            </NuxtLink>
          </div>
        </div>
      </UContainer>
    </section>

    <section class="bg-muted py-20 lg:py-28">
      <UContainer>
        <div class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div>
            <h2
              class="font-display text-highlighted text-3xl font-bold tracking-tight sm:text-4xl"
            >
              Where the project stands
            </h2>
            <p class="text-toned mt-4 leading-relaxed">
              Anyone can search the catalog. Sharing data on the portal is by
              invitation while it is in active development. The
              <NuxtLink
                to="/#roadmap"
                class="text-primary font-medium underline underline-offset-4"
                >roadmap</NuxtLink
              >
              runs through 2029.
            </p>
          </div>

          <div class="grid gap-10 sm:grid-cols-2">
            <div>
              <h3 class="text-highlighted text-lg font-semibold">
                Works today
              </h3>
              <ul class="mt-4 space-y-3">
                <li
                  v-for="item in availableNow"
                  :key="item"
                  class="text-toned flex gap-3"
                >
                  <Icon
                    name="i-lucide-check"
                    size="20"
                    class="text-primary mt-0.5 shrink-0"
                  />
                  {{ item }}
                </li>
              </ul>
            </div>
            <div>
              <h3 class="text-highlighted text-lg font-semibold">
                Planned next
              </h3>
              <ul class="mt-4 space-y-3">
                <li
                  v-for="item in comingNext"
                  :key="item"
                  class="text-toned flex gap-3"
                >
                  <Icon
                    name="i-lucide-circle-dashed"
                    size="20"
                    class="text-dimmed mt-0.5 shrink-0"
                  />
                  {{ item }}
                </li>
              </ul>
            </div>
          </div>
        </div>
      </UContainer>
    </section>

    <section class="py-20 lg:py-28">
      <UContainer>
        <div
          class="grid gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-20"
        >
          <div>
            <h2
              class="font-display text-highlighted text-3xl font-bold tracking-tight sm:text-4xl"
            >
              Who is behind it
            </h2>
            <p class="text-toned mt-5 text-lg leading-relaxed">
              Envision Portal is developed as part of the Eye ACT study, which
              looks at how conditions of the eye relate to cognitive decline in
              older adults.
            </p>
            <p class="text-toned mt-4 leading-relaxed">
              Our contribution to Eye ACT is funded through a subaward from the
              National Institute on Aging (NIA) grant R01AG060942.
            </p>
            <p class="mt-6">
              <NuxtLink
                to="https://eyeactstudy.org/team"
                target="_blank"
                class="text-primary font-medium underline underline-offset-4"
              >
                Meet the Eye ACT team
              </NuxtLink>
            </p>
          </div>

          <ul class="divide-accented border-accented divide-y border-y">
            <li
              v-for="organization in organizations"
              :key="organization.name"
              class="py-6"
            >
              <NuxtLink
                :to="organization.to"
                target="_blank"
                class="text-highlighted hover:text-primary text-lg font-semibold hover:underline"
              >
                {{ organization.name }}
              </NuxtLink>
              <p class="text-toned mt-1 leading-relaxed">
                {{ organization.role }}
              </p>
            </li>
          </ul>
        </div>

        <div
          class="border-accented mt-20 grid gap-12 border-t pt-12 lg:grid-cols-2 lg:gap-20"
        >
          <div>
            <h2 class="text-highlighted text-xl font-semibold">
              Cite Envision Portal
            </h2>
            <p class="text-toned mt-3 leading-relaxed break-words">
              {{ citation }}
            </p>
            <div class="mt-5 flex flex-wrap gap-3">
              <UButton icon="i-lucide-copy" @click="copyCitation">
                Copy citation
              </UButton>
              <UButton
                to="https://doi.org/10.5281/zenodo.18177260"
                target="_blank"
                variant="outline"
              >
                Read the white paper
              </UButton>
            </div>
          </div>
          <div>
            <h2 class="text-highlighted text-xl font-semibold">
              Built in the open
            </h2>
            <p class="text-toned mt-3 leading-relaxed">
              The portal runs on Nuxt, Vue, TypeScript, and PostgreSQL, with
              files stored in Azure Data Lake. You can read the source, report a
              problem, or suggest a change.
            </p>
            <div class="mt-5 flex flex-wrap gap-3">
              <UButton
                to="https://github.com/EyeACT/envision-portal"
                target="_blank"
                icon="i-simple-icons-github"
                variant="outline"
              >
                View on GitHub
              </UButton>
              <UButton to="/contact" variant="outline">Contact us</UButton>
            </div>
          </div>
        </div>
      </UContainer>
    </section>
  </div>
</template>
