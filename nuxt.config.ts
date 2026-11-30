export default defineNuxtConfig({
  ssr: false,
  devtools: { enabled: false },
  css: ["~/assets/main.css"],
  app: {
    head: {
      title: "Quran & Hadith",
      htmlAttrs: { lang: "en", translate: "no" },
      meta: [
        { name: "description", content: "Read the Quran in Arabic with Bengali and English translations, and explore Hadith collections offline." },
        { name: "theme-color", content: "#f8f6ee" },
        { name: "google", content: "notranslate" },
      ],
      link: [
        { rel: "icon", type: "image/svg+xml", href: "/icon.svg" },
        { rel: "manifest", href: "/manifest.webmanifest" },
      ],
    },
  },
  vite: {
    server: { fs: { strict: true } },
  },
  typescript: { strict: true },
});
