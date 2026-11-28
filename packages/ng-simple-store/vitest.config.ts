import { defineConfig } from 'vitest/config';

// The specs run in jsdom: one of them renders a component with TestBed.
export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    environment: 'jsdom',
  },
});
