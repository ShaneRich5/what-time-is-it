import type { Plugin } from 'vite';
import { aiGuide } from '../src/lib/ai-guide.ts';

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Puts the AI instructions where an AI can find them: llms.txt, and in the page before the app starts. */
export function aiGuidePlugin(site: string): Plugin {
  const guide = aiGuide(site);
  return {
    name: 'timestack-ai-guide',
    transformIndexHtml: (html) => html.replace('<!--ai-guide-->', () => `<pre>${escape(guide)}</pre>`),
    configureServer(server) {
      server.middlewares.use('/llms.txt', (_req, res) => {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end(guide);
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: guide });
    },
  };
}
