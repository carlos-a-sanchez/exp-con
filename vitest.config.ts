import { fileURLToPath } from 'node:url'
import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: [fileURLToPath(new URL('./src/test/setup.ts', import.meta.url))],
      include: ['src/**/*.test.ts', 'shared/**/*.test.ts', 'functions/src/**/*.test.ts'],
      exclude: ['src/**/*.rules.test.ts'],
      server: { deps: { inline: ['vuetify'] } },
    },
  }),
)
