<script setup lang="ts">
import { modalities } from "#shared/constants/modalities";

const props = defineProps<{
  imageCounts?: Record<string, number>;
}>();

const DESCRIPTIONS: Record<string, string> = {
  color_fundus_photography:
    "A color photograph of the back of the eye, often used to screen for diabetic retinopathy.",
  fundus_autofluorescence:
    "Shows the natural glow of the retina, which changes as its support cells age or fail.",
  infrared_reflectance:
    "A near-infrared view, often captured with OCT to show where each scan was taken.",
  oct: "Uses light to image the layers of the retina in cross-section, like the strip below.",
  octa: "Maps blood flow through the smallest vessels of the retina without injecting dye.",
  pseudo_color_fundus:
    "Combines separate laser colors into one image instead of using white light.",
};

const FOVEA_POSITION = 0.5;

const options = [
  "color_fundus_photography",
  "oct",
  "octa",
  "infrared_reflectance",
  "fundus_autofluorescence",
  "pseudo_color_fundus",
].flatMap((value) => modalities.find((m) => m.value === value) ?? []);

const selectedValue = ref(options[0]!.value);
const scanPosition = ref(FOVEA_POSITION);
const dragging = ref(false);

const selected = computed(() =>
  options.find((option) => option.value === selectedValue.value)!,
);

const fundusCanvas = useTemplateRef<HTMLCanvasElement>("fundusCanvas");
const scanCanvas = useTemplateRef<HTMLCanvasElement>("scanCanvas");

let maps: RetinaMaps | null = null;
let sweepFrame = 0;

const paintFundus = () => {
  const context = fundusCanvas.value?.getContext("2d");
  if (context && maps) drawFundus(context, maps, selectedValue.value);
};

const paintCrossSection = () => {
  const context = scanCanvas.value?.getContext("2d");
  if (context && maps) drawCrossSection(context, maps, scanPosition.value);
};

const stopSweep = () => cancelAnimationFrame(sweepFrame);

// One pass from the top to the fovea on load, to show that the line moves
const startSweep = () => {
  const from = 0.12;
  const duration = 1800;
  let startedAt: number | null = null;
  scanPosition.value = from;

  const step = (now: number) => {
    startedAt ??= now;
    const progress = Math.min(1, (now - startedAt) / duration);
    const eased = 1 - (1 - progress) ** 3;
    scanPosition.value = from + (FOVEA_POSITION - from) * eased;
    if (progress < 1) sweepFrame = requestAnimationFrame(step);
  };
  sweepFrame = requestAnimationFrame(step);
};

const moveScan = (event: PointerEvent) => {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const position = (event.clientY - box.top) / box.height;
  scanPosition.value = Math.min(0.97, Math.max(0.03, position));
};

const onPointerDown = (event: PointerEvent) => {
  // On touch screens only the handle drags, so swiping anywhere else over the
  // image still scrolls the page
  const onHandle = (event.target as HTMLElement).closest("[data-scan-handle]");
  if (event.pointerType === "touch" && !onHandle) return;

  stopSweep();
  dragging.value = true;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  moveScan(event);
};

const onPointerMove = (event: PointerEvent) => {
  if (dragging.value) moveScan(event);
};

watch(selectedValue, paintFundus);
watch(scanPosition, paintCrossSection);

onMounted(() => {
  maps = createRetinaMaps();
  paintFundus();
  paintCrossSection();

  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    startSweep();
  }
});

onBeforeUnmount(stopSweep);
</script>

<template>
  <figure>
    <div class="overflow-hidden rounded-xl bg-black text-white">
      <div class="grid sm:grid-cols-[minmax(0,1fr)_13.5rem]">
        <div
          class="relative aspect-square cursor-ns-resize select-none"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="dragging = false"
          @pointercancel="dragging = false"
        >
          <canvas
            ref="fundusCanvas"
            :width="FUNDUS_SIZE"
            :height="FUNDUS_SIZE"
            class="size-full"
            role="img"
            :aria-label="`Drawing of a retina as seen with ${selected.longLabel}`"
          />

          <div
            class="pointer-events-none absolute inset-x-0 flex h-12 -translate-y-1/2 items-center"
            :style="{ top: `${scanPosition * 100}%` }"
          >
            <span class="h-0.5 w-full bg-teal-300" />
            <span
              data-scan-handle
              class="pointer-events-auto absolute right-0 flex size-12 touch-none items-center justify-center"
            >
              <span
                class="flex h-6 w-8 items-center justify-center rounded-md bg-teal-300 text-black"
              >
                <Icon name="i-lucide-chevrons-up-down" size="16" />
              </span>
            </span>
          </div>
        </div>

        <fieldset class="flex flex-col p-3 sm:py-4">
          <legend class="sr-only">Imaging modality</legend>

          <div class="grid grid-cols-2 gap-1 sm:grid-cols-1">
            <label
              v-for="option in options"
              :key="option.value"
              class="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-neutral-300 hover:bg-white/10 has-checked:bg-white/15 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-teal-300"
              :title="option.longLabel"
            >
              <input
                v-model="selectedValue"
                type="radio"
                name="retina-modality"
                :value="option.value"
                class="sr-only"
              />
              <span
                class="size-2.5 shrink-0 rounded-full"
                :style="{ backgroundColor: option.color }"
                aria-hidden="true"
              />
              <span class="font-medium">
                <span aria-hidden="true">{{ option.shortLabel }}</span>
                <span class="sr-only">{{ option.longLabel }}</span>
              </span>
              <span
                v-if="props.imageCounts?.[option.value]"
                class="ml-auto text-neutral-400 tabular-nums"
              >
                {{ formatCompactCount(props.imageCounts[option.value]!) }}
                <span class="sr-only">images</span>
              </span>
            </label>
          </div>

          <div
            class="mt-3 border-t border-white/15 px-2.5 pt-3 sm:mt-auto"
            aria-live="polite"
          >
            <!-- Every description shares one grid cell, so the panel is always
                 as tall as the longest one and never resizes on selection -->
            <div class="grid">
              <div
                v-for="option in options"
                :key="option.value"
                class="col-start-1 row-start-1"
                :class="{ invisible: option.value !== selectedValue }"
              >
                <p class="text-sm font-semibold">{{ option.longLabel }}</p>
                <p class="mt-1 text-sm leading-snug text-neutral-300">
                  {{ DESCRIPTIONS[option.value] }}
                </p>
              </div>
            </div>
            <NuxtLink
              :to="{ path: '/datasets', query: { modality: selected.value } }"
              class="mt-2 inline-block text-sm font-medium text-teal-300 underline underline-offset-4 hover:text-teal-200"
            >
              Browse {{ selected.shortLabel }} datasets
            </NuxtLink>
          </div>
        </fieldset>
      </div>

      <canvas
        ref="scanCanvas"
        :width="SCAN_WIDTH"
        :height="SCAN_HEIGHT"
        class="block h-32 w-full border-t-2 border-teal-300 sm:h-40"
        role="img"
        aria-label="Cross-section of the retina at the scan line"
      />

      <label class="sr-only focus-within:not-sr-only focus-within:block">
        <span class="px-3 text-sm">Scan line position</span>
        <input
          v-model.number="scanPosition"
          type="range"
          min="0.03"
          max="0.97"
          step="0.01"
          class="w-full accent-teal-300"
          @input="stopSweep"
        />
      </label>
    </div>

    <figcaption class="text-muted mt-3 text-sm">
      Drag the handle to move the cross-section. This is a simplified OCT viewer
      with a computer-drawn eye, not patient data.
    </figcaption>
  </figure>
</template>
