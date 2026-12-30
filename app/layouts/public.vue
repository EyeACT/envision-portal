<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

const { clear, loggedIn } = useUserSession();
const route = useRoute();

const logout = async () => {
  clear();
  await navigateTo("/");
};

const headerItems = computed<NavigationMenuItem[]>(() => [
  {
    label: "Share data",
    // Sharing is invite-only, so visitors get an explanation instead of a login page
    to: loggedIn.value ? "/app/dashboard" : "/#share",
    active: route.path.startsWith("/app/dashboard"),
  },
  {
    label: "Find data",
    to: "/datasets",
    active: route.path.startsWith("/datasets"),
  },
  {
    label: "About",
    to: "/about",
    active: route.path.startsWith("/about"),
  },
  {
    label: "Trust & Safety",
    to: "/trust",
    active: route.path.startsWith("/trust"),
  },
  {
    label: "Contact us",
    to: "/contact",
    active: route.path.startsWith("/contact"),
  },
  {
    label: "Metrics",
    to: "/metrics",
    active: route.path.startsWith("/metrics"),
  },
]);

const footerItems: NavigationMenuItem[] = [
  {
    label: "Documentation",
    external: true, // Proxied to the documentation site, not a page in this app
    to: "/docs",
    active: route.path.startsWith("/docs"),
  },
  {
    label: "API Reference",
    active: route.path.startsWith("/_docs"),
    external: true,
    target: "_blank",
    to: "/_docs/scalar",
  },
  {
    label: "Privacy Policy",
    to: "/privacy",
    active: route.path.startsWith("/privacy"),
  },
  {
    label: "Terms & Conditions",
    to: "/terms",
    active: route.path.startsWith("/terms"),
  },
];
</script>

<template>
  <div class="public-site relative">
    <UHeader :ui="{ content: 'public-site' }">
      <template #title>Envision Portal</template>

      <UNavigationMenu :items="headerItems" />

      <template #body>
        <UNavigationMenu
          :items="headerItems"
          orientation="vertical"
          class="-mx-2.5"
        />
      </template>

      <template #right>
        <AuthState v-slot="{ loggedIn: signedIn }">
          <UButton
            v-if="signedIn"
            color="neutral"
            variant="outline"
            @click="logout"
          >
            Logout
          </UButton>

          <UButton v-else to="/login">Sign in</UButton>
        </AuthState>
      </template>
    </UHeader>

    <UMain class="py-4">
      <slot />
    </UMain>

    <UFooter>
      <template #left>
        <p class="text-muted text-sm">
          Copyright © {{ new Date().getFullYear() }}
        </p>
      </template>

      <UNavigationMenu
        :items="footerItems"
        variant="link"
        color="primary"
        :ui="{ list: 'flex-wrap justify-center' }"
      />

      <template #right>
        <UButton
          icon="i-simple-icons-bluesky"
          color="neutral"
          variant="ghost"
          to="https://bluesky.social/profile/fairdataihub.org"
          target="_blank"
          aria-label="BlueSky"
        />

        <UButton
          icon="i-simple-icons-github"
          color="neutral"
          variant="ghost"
          to="https://github.com/eyeact/envision-portal"
          target="_blank"
          aria-label="GitHub"
        />
      </template>
    </UFooter>
  </div>
</template>
