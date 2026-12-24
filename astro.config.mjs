import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://lsd-express.example.workers.dev',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
});
