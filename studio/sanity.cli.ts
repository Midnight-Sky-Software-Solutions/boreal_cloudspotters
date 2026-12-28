import { defineCliConfig } from "sanity/cli";

export default defineCliConfig({
  api: { projectId: "ortdrr9q", dataset: "production" },
  typegen: {
    enabled: true,
    path: "../web/src/**/*.{ts,tsx}",
    schema: "schema.json",
    generates: "../web/sanity.types.ts",
    overloadClientMethods: true,
  },
});
