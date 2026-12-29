import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vitest/config';

/** The preview is one page that carries its own script, style and font. */
const onePage: Plugin = {
  name: 'one-page',
  enforce: 'post',
  generateBundle(_, bundle) {
    const page = bundle['index.html'];
    if (page?.type !== 'asset') return;
    let html = String(page.source).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\s*/, '');
    let script = '';
    for (const [name, file] of Object.entries(bundle)) {
      if (name === 'index.html') continue;
      if (file.type === 'chunk') script += file.code;
      else if (name.endsWith('.css')) html = html.replace('</head>', () => `<style>${file.source}</style></head>`);
      delete bundle[name];
    }
    html = html.replace(/<script type="module"[^>]*><\/script>\s*|<link rel="stylesheet"[^>]*>\s*/g, '');
    page.source = html.replace('</body>', () => `<script type="module">${script.replaceAll('</script', '<\\/script')}</script></body>`);
  },
};

export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'preview' ? [previewEntry, onePage] : [])],
  build: { target: 'es2022', assetsInlineLimit: mode === 'preview' ? 1e7 : 0, modulePreload: false, cssCodeSplit: false },
  test: { environment: 'jsdom', include: ['src/test/**/*.test.{ts,tsx}'] },
}));

const previewEntry: Plugin = {
  name: 'preview-entry',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace('/src/main.tsx', '/src/preview/main.tsx').replace(', viewport-fit=cover', '').replace(
        '<title>Covered</title>',
        '<title>Covered app preview</title>\n    <meta name="claude:search" content="A tap-through preview of Covered, an Android app that tracks warranties and alerts before each one ends. It opens on a dark list of made-up items sorted by which ends next. Add, edit and search warranties, see a sample alert and try the settings. Also: warranty tracker, warranty reminder app mock-up." />',
      ) },
};
