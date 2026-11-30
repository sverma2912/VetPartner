import type { CodegenConfig } from '@graphql-codegen/cli';

/**
 * GraphQL Codegen: reads the schema and every `graphql(...)` call in src/,
 * then writes fully typed documents to src/gql/. Run with: npm run codegen
 */
const config: CodegenConfig = {
  schema: 'server/schema.graphql',
  documents: ['src/**/*.{ts,tsx}', '!src/gql/**'],
  ignoreNoDocuments: true,
  generates: {
    'src/gql/': {
      preset: 'client',
      // Fragment masking is a good pattern for big apps; it is off here so the
      // hooks can read fragment fields directly while learning.
      presetConfig: { fragmentMasking: false },
      config: {
        // Enums become string unions ("DOG" | "CAT"), which are easier to use with Zod.
        enumsAsTypes: true,
        scalars: { ID: 'string' },
      },
    },
  },
};

export default config;
