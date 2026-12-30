// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import { site } from './src/config/site.ts';

export default defineConfig({
  site: site.url,
  sitemap: true,
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
