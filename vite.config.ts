import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';
import { aiGuidePlugin } from './build/ai-guide-plugin.ts';
import { dataPlugin } from './build/data-plugin.ts';
import project from './package.json' with { type: 'json' };

// `vite build --mode single` writes one self-contained HTML file to dist-single.
export default defineConfig(({ mode }) => ({
  plugins: [dataPlugin(), aiGuidePlugin(project.homepage), react(), tailwindcss(), mode === 'single' && viteSingleFile()],
  // Relative paths, so the site works under any repository name on GitHub Pages.
  base: './',
  define: { __SITE__: JSON.stringify(project.homepage) },
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', chunkSizeWarningLimit: 900 },
}));
