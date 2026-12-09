<script setup lang="ts">
import {modalities} from "#shared/constants/modalities"
const ogImage = `https://kalai.fairdataihub.org/api/generate?title=${encodeURIComponent("Metrics - Envision Portal")}&description=${encodeURIComponent("Usage and growth metrics for the Envision Portal platform")}&app=envision-portal&org=eye-act`;

useSeoMeta({
  title: "Metrics - Envision Portal",
  description: "Usage and growth metrics for the Envision Portal platform.",
  ogTitle: "Metrics - Envision Portal",
  ogDescription: "Usage and growth metrics for the Envision Portal platform.",
  ogImage,
});

definePageMeta({
  layout: "public",
});

const { data } = await useFetch("/api/discover/metrics");




const totalDatasets = data.value?.totalDatasets || 0
const datasetsWithDois = data.value?.reach.dois || 0

const manualDatasets = data.value?.manual || 0
const autoIndexedDatasets = data.value?.autoIndex || 0

const publishedDatasetsPerYearData = data.value?.datasetsPublicationYearData ?? []
const publishedDatasetsPerYearCategories = computed(() => ({
  datasets: {
    name: "datasets",
    color: "var(--ui-primary)"
  }
}))

const xFormatter = (i:number): string => `${publishedDatasetsPerYearData[i]?.year}`
const yFormatter = (tick: number) => tick.toString()


const licenseData = data.value?.reach.licenseData ?? []

const donutData : number[] = []
const licenseCategories: Record<string, {name: string, color: string}> = {}
const licenseColors = ["#D55E00", "#0072B2", "#E69F00", "#CC79A7", "#56B4E9", "#009E73"]

licenseData.sort((a,b) => b.datasets - a.datasets)
licenseData.forEach((ld, idx) => {
  donutData.push(ld.datasets)
  licenseCategories[ld.name] = {
    name: ld.name,
    color: licenseColors[idx] ?? 'gray'
  }
}) 


const totalLicenseFiles: number = donutData.reduce((acc, num) => acc + num, 0) || 0

const publishersData = data.value?.reach.publishers ?? []
const publishersCategories = computed(() => ({
  datasets: {
    name: "datasets",
    color: "var(--ui-primary)"
  }
}))
const totalPublisherData = publishersData.reduce((sum, row) => sum + row.datasets, 0)
const publishersChartData = publishersData.map((pd) => ({
  ...pd,
  percent: ((pd.datasets / totalPublisherData) * 100).toFixed(1)
}))

const modalityData = data.value?.modalityData || []
modalityData.sort((a,b) => b.datasets - a.datasets)
const totalModalityFileCount = modalityData.reduce((sum, row) => sum + row.datasets, 0)
const modalityChartData = modalityData.map(row => ({
  ...row,
  percent: ((row.datasets / totalModalityFileCount) * 100).toFixed(1)
}))


const totalConditions = 0



</script>

<template>
  <div class="mx-auto flex w-full max-w-screen-xl flex-col gap-10 px-6 pb-10">
    <UPageCTA
      title="Metrics"
      description="Analytics & Insights about Envision Portal"
      variant="naked"
    />

    <section class="flex flex-col gap-4 lg:-mt-16">
      <h2 class="text-lg font-semibold">How Datasets Have Been Added to the Repository</h2>
      <div class="grid grid-cols-2 gap-4">
        <UCard>
          <figure class="flex flex-col items-center gap-1 py-2 text-center">
              <data 
                class="text-3xl font-bold text-[var(--ui-primary)]"
                :value="manualDatasets"
                >
                {{ (manualDatasets).toLocaleString() }}
              </data>

              <figcaption> 
                <h3 class="text-sm font-medium">Manually Shared</h3>
                <p class="text-muted text-xs">Uploaded directly by researchers</p>
              </figcaption>
          </figure>
        </UCard>

        <UCard
          aria-label="Automatically indexed datasets"
          aria-description="Datasets added to the Envision Portal platform via automatic indexing third party sources."
        >
          <figure class="flex flex-col items-center gap-1 py-2 text-center">
            <data 
              class="text-3xl font-bold text-[var(--ui-primary)]"
              :value="autoIndexedDatasets"
            >
              {{ (autoIndexedDatasets).toLocaleString() }}
            </data>


            <figcaption> 
              <h3 class="text-sm font-medium">Auto-Indexed</h3>
              <p class="text-muted text-xs">
                Discovered and indexed from repositories
              </p>
            </figcaption>
          </figure>
        </UCard>
      </div>
    </section>

    <section class="flex flex-col gap-4">
      <h2 class="text-lg font-semibold">Research at a Glance</h2>
      <UCard>
        <h3 class="mb-2 text-sm font-semibold text-gray-900 uppercase dark:text-white">Datasets by Publication Year</h3>
        <div v-if="publishedDatasetsPerYearData.length">    
          <BarChart
            :data="publishedDatasetsPerYearData"
            :height="300"
            :categories="publishedDatasetsPerYearCategories"
            :y-axis="['datasets']"
            :x-num-ticks="publishedDatasetsPerYearData.length"
            :radius="4"
            :y-grid-line="true"
            :x-formatter="xFormatter"
            :y-formatter="yFormatter"
            :legend-position="LegendPosition.TopRight"
            :hide-legend="true"
            aria-label="Datasets by publication year"
            aria-description="Number of datasets grouped by publication year."
          />
        </div>

        <p v-else>
          No data available.
        </p>
      </UCard>

      <UCard>
        <h3 class="mb-2 text-sm font-semibold text-gray-900 uppercase dark:text-white">Datasets by Modality</h3>
        <table 
          v-if="modalityData.length" 
          class="w-full table-fixed"
          style="border-collapse: separate; border-spacing: 0 0.9rem"  
        >
          <caption class="sr-only">Number of datasets and percentages by modality</caption>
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
              <th scope="col" class="text-left">Datasets</th>
              <th scope="col" class="text-left">Percent</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in modalityChartData"
              :key="row.modality"
            >
              <th class="text-left text-sm font-light" scope="row">{{ row.modality }}</th>

              <td class="pl-3"> 
                <div 
                  aria-hidden="true"
                  class="h-6 overflow-hidden rounded bg-gray-100 dark:bg-gray-800">
                  <div 
                    class="h-full rounded bg-[var(--ui-primary)]"
                    :style="{width: `${row.percent}%`}"
                  />
                </div>
              </td>

              <td class="tabular-nums text-right">  
                {{ row.datasets.toLocaleString() }}  
              </td>

              <td class="tabular-nums text-right">
                {{ row.percent }} %
              </td>
            </tr>
          </tbody>
        </table>

        <p v-else>
          No data available.
        </p>

      </UCard>


      <UCard v-if="totalConditions">
        <figure class="flex flex-col items-center gap-1 py-2 text-center">
          <div class="text-3xl font-bold text-[var(--ui-primary)]">
            {{ totalConditions }}
          </div>

          <figcaption>
            <h3 class="mb-2 text-sm font-semibold text-gray-900 uppercase dark:text-white">Total Conditions</h3>
            <p class="text-muted text-xs">Focused on across all datasets</p>
          </figcaption>

        </figure>
      </UCard>

      <UCard v-else>
        <h3 class="mb-2 text-sm font-semibold text-gray-900 uppercase dark:text-white">Total Conditions</h3>
        <UEmpty
          title="No conditions data available at this time."
          variant="subtle"
          role="status"
        />
      </UCard>


    </section>

    <section>
      <h2 class="mb-2 text-sm font-semibold text-gray-900 uppercase dark:text-white">Open Science and Reach</h2>
      <div 
        class="grid grid-cols-2 gap-4" 
      >
        <UCard 
          v-if="totalDatasets"
          class="flex flex-col"
          :ui="{body: 'flex flex-1 flex-col justify-center'}"
          >
          <figure 
            class="flex flex-1 flex-col justify-center items-center">
            <data
              class="text-3xl font-bold text-[var(--ui-primary)]"
              :data="Math.floor((datasetsWithDois / totalDatasets) * 100)"
              >
              {{ Math.floor((datasetsWithDois / totalDatasets) * 100)}} %
            </data>


            <figcaption>
              <h3 class="text-sm font-medium">Datasets with a DOI</h3>
              <p class="text-xs font-medium">{{ datasetsWithDois }} of {{ totalDatasets}} datasets</p>
            </figcaption>
          </figure>
        </UCard>

        <UCard v-else>
        <h3 class="text-sm font-medium">Datasets with a DOI</h3>
          <UEmpty
            title="No DOI data available at this time."
            variant="subtle"
            role="status"
          />
        </UCard>


        <UCard class="min-w-0">
          <h3 class="mb-2 text-sm font-semibold text-gray-900 uppercase dark:text-white">License Distribution</h3>
          <div 
            class="flex flex-col gap-4 items-start justify-start lg:flex-row lg:items-center" 
            v-if="totalLicenseFiles"
          >
            <div class="min-w-0 lg:w-[250px] lg:shrink-0 mr-8">
              <DonutChart
                  :data="donutData"
                  :categories="licenseCategories"
                  :height="200"
                  :arc-width="20"
                  aria-label="Datasets by license"
                  aria-description="Number of datasets grouped by the license they use."
                  :hide-legend="true"
                  :hide-tooltup="true"
                >
                  <div class="flex flex-col justify-center text-center"> 
                    <span 
                      class="tabular-nums" 
                      :style="{color: 'var(--ui-text)', fontSize: '1rem'}">
                      {{ totalLicenseFiles.toLocaleString() }} 
                    </span>
                    <span :style="{color: 'var(--ui-text)', fontSize: '1rem'}">Licenses</span>
                  </div>
              </DonutChart>
            </div>



            <table 
                class="w-fit table-auto text-sm"
                style="border-collapse: separate; border-spacing: 0.25rem 0.25rem"  
              >
                <caption class="sr-only">Datasets per license type</caption>
                <thead class="sr-only">
                  <tr>
                    <th scope="col">License</th>
                    <th scope="col">Datasets</th>
                    <th scope="col">Percent</th>
                  </tr>
                </thead>
                <tbody> 
                  <tr  
                    v-for="{name, datasets} in licenseData"
                    :key="name"
                    >
                    <th scope="row" class="text-left font-normal px-0.5 py-0.5">
                      <span 
                        aria-hideen="true"
                        :style="{backgroundColor: licenseCategories[name]?.color ?? 'gray'}"  
                        class="rounded-full size-2 shrink-0 inline-block"
                      />
                      <span class="pl-1">{{  name }}</span>
                    </th>
                    <td class="text-right tabular-nums px-0.2 py-0.5 pl-4">{{ datasets.toLocaleString() }}</td>
                    <td class="text-right tabular-nums px-0.2 py-0.5 pl-2">{{ ((datasets / totalLicenseFiles) * 100).toFixed(1)}}%</td>
                  </tr>
                </tbody>
              </table>
          </div>

          <UEmpty
            v-else
            title="No license data available at this time."
            variant="subtle"
            role="status"
          />
        </UCard>

        <UCard>
          <h3 class="mb-2 text-sm font-semibold text-gray-900 uppercase dark:text-white">Top Publishers and Repositories</h3>

          <table 
              v-if="publishersData.length" 
              class="w-full table-fixed"
              style="border-collapse: separate; border-spacing: 0 0.9rem"  
            >
            <caption class="sr-only">Top Publishers and Repositories</caption>
            <colgroup>
              <col style="width: 2rem"/>
              <col />
              <col style="width: 5rem" />
              <col style="width: 5rem" />
            </colgroup>
            <thead class="sr-only">
              <tr>
                <th scope="col" class="text-left">Repository</th>
                <th scope="col" class="text-left">Distribution</th>
                <th scope="col" class="text-left">Datasets</th>
                <th scope="col" class="text-left">Percent</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in publishersChartData"
                :key="row.publisher"
              >
                <th class="text-left text-sm font-light" scope="row">{{ row.publisher }}</th>

                <td class="pl-8"> 
                  <div 
                    aria-hidden="true"
                    class="h-6 overflow-hidden rounded bg-gray-100 dark:bg-gray-800">
                    <div 
                      class="h-full rounded bg-[var(--ui-primary)]"
                      :style="{width: `${row.percent}%`}"
                    />
                  </div>
                </td>

                <td class="tabular-nums text-right">  
                  {{ row.datasets.toLocaleString() }}  
                </td>

                <td class="tabular-nums text-right">
                  {{ row.percent }} %
                </td>
              </tr>
            </tbody>
          </table>

          <p v-else>
            No data available.
          </p>

        </UCard>
      </div>
    </section>
  </div>
</template>
