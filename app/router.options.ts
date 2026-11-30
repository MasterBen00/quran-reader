import type { RouterConfig } from "@nuxt/schema";

export default {
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition;
    if (to.hash || to.path === from.path) return false;
    return { top: 0 };
  },
} satisfies RouterConfig;
