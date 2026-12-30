// @ts-check
import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import rehypeSanitize from 'rehype-sanitize';
import { site } from './src/config/site.ts';

export default defineConfig({
  site: site.url,
  integrations: [sitemap()],
  markdown: {
    processor: unified({ rehypePlugins: [rehypeSanitize] }),
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
