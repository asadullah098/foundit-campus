import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const { PORT = '3001' } = loadEnv(mode, process.cwd(), '');
  return {
    oxc: { jsx: { runtime: 'automatic' } },
    server: { strictPort: true, proxy: { '/api': `http://127.0.0.1:${PORT}` } },
  };
});
