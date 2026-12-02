import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      include: ["src/**/*.{js,jsx,ts,tsx}"],
      reporter: ["text", "html"],
      reportsDirectory: "./coverage",
      // La consigna exige una cobertura mínima del 90 %: si baja, el comando falla.
      thresholds: {
        statements: 90,
        branches: 90,
        functions: 90,
        lines: 90,
      },
    },
  },
});