<script setup lang="ts">
useSeoMeta({
  title: "Contact Us",
  description:
    "Ask for an invitation to share data on Envision Portal, or get help with a dataset.",
});

definePageMeta({
  layout: "public",
});

const TALLY_SCRIPT_URL = "https://tally.so/widgets/embed.js";
const FORM_URL = "https://tally.so/r/44JZaX";
const FORM_EMBED_URL =
  "https://tally.so/embed/44JZaX?alignLeft=1&hideTitle=1&transparentBackground=1&dynamicHeight=1";

const formFrame = useTemplateRef<HTMLIFrameElement>("formFrame");
const formLoaded = ref(false);
const resizesToContent = ref(true);

type TallyWindow = Window & { Tally?: { loadEmbeds: () => void } };

// Tally only fills in its iframes when loadEmbeds() is called, so it has to run
// every time this page opens, not just when the script first loads
const loadForm = () => (window as TallyWindow).Tally?.loadEmbeds();

// If the script is blocked, load the form directly. It won't resize itself, so
// the frame gets a fixed height that fits the whole form
const loadFormWithoutScript = () => {
  if (!formFrame.value || formFrame.value.src) return;

  resizesToContent.value = false;
  formFrame.value.src = FORM_EMBED_URL;
};

const onFormLoad = () => {
  if (formFrame.value?.src) formLoaded.value = true;
};

onMounted(() => {
  if ((window as TallyWindow).Tally) {
    loadForm();
    return;
  }

  const script = document.createElement("script");
  script.src = TALLY_SCRIPT_URL;
  script.async = true;
  script.onload = loadForm;
  script.onerror = loadFormWithoutScript;
  document.head.append(script);
});

const otherChannels = [
  {
    title: "Report a bug or request a feature",
    text: "Open an issue on GitHub so you can follow the progress.",
    link: "Open an issue",
    to: "https://github.com/EyeACT/envision-portal/issues",
  },
  {
    title: "Learn how the portal works",
    text: "The documentation covers creating, publishing, and requesting datasets.",
    link: "Read the documentation",
    external: true,
    to: "/docs",
  },
  {
    title: "Check whether the portal is down",
    text: "The status page shows current uptime and planned maintenance.",
    link: "View service status",
    to: "https://status.envisionportal.org/",
  },
];
</script>

<template>
  <UContainer class="py-10 lg:py-16">
    <div
      class="grid gap-14 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-20"
    >
      <div>
        <h1
          class="font-display text-highlighted text-4xl font-bold tracking-tight sm:text-5xl"
        >
          Contact us
        </h1>
        <p class="text-toned mt-4 max-w-xl text-lg leading-relaxed">
          Ask for an invitation to share data, get help with a dataset, or talk
          to us about the project.
        </p>

        <div class="relative mt-8 min-h-80">
          <div
            v-if="!formLoaded"
            class="absolute inset-0 space-y-6"
            role="status"
          >
            <span class="sr-only">Loading the contact form</span>
            <USkeleton class="h-11 w-full" />
            <USkeleton class="h-11 w-full" />
            <USkeleton class="h-32 w-full" />
          </div>

          <iframe
            ref="formFrame"
            :data-tally-src="FORM_EMBED_URL"
            class="relative w-full transition-opacity"
            :class="[
              formLoaded ? 'opacity-100' : 'opacity-0',
              { 'min-h-[44rem]': !resizesToContent },
            ]"
            height="324"
            title="Envision Portal contact form"
            @load="onFormLoad"
          />
        </div>

        <p class="text-muted mt-4 text-sm">
          Form not showing?
          <a
            :href="FORM_URL"
            target="_blank"
            rel="noopener noreferrer"
            class="text-primary font-medium underline underline-offset-4"
            >Open it in a new tab</a
          >.
        </p>
      </div>

      <aside class="lg:pt-4">
        <h2 class="text-highlighted text-lg font-semibold">
          You may not need to wait for us
        </h2>
        <ul class="divide-accented mt-2 divide-y">
          <li
            v-for="channel in otherChannels"
            :key="channel.title"
            class="py-6"
          >
            <h3 class="text-highlighted font-semibold">{{ channel.title }}</h3>
            <p class="text-toned mt-1">{{ channel.text }}</p>
            <NuxtLink
              :to="channel.to"
              :external="channel.external"
              target="_blank"
              class="text-primary mt-2 inline-block font-medium underline underline-offset-4"
            >
              {{ channel.link }}
            </NuxtLink>
          </li>
        </ul>
      </aside>
    </div>
  </UContainer>
</template>
