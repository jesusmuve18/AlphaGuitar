import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { alphaTab } from '@coderline/alphatab-vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    alphaTab(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg'],
      manifest: {
        name: 'AlphaGuitar — Tablature & Score Studio',
        short_name: 'AlphaGuitar',
        description:
          'Open-source Guitar Pro-inspired tablature & sheet music player and editor.',
        theme_color: '#0f1117',
        background_color: '#0f1117',
        display: 'standalone',
        icons: [
          {
            src: '/icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        // SoundFonts and music fonts can exceed the 2MB Workbox default;
        // huge user SoundFonts in public/soundfonts/ are served on demand instead of precached
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        globIgnores: ['soundfonts/**'],
        navigateFallbackDenylist: [/^\/soundfonts\//, /^\/soundfont\//, /^\/font\//],
      },
    }),
  ],
  server: {
    port: 5173,
    strictPort: true,
  },
});

