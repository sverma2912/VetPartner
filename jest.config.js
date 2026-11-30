/**
 * Jest config, built on the jest-expo preset.
 * MSW and its helpers ship as ES modules, so they must go through Babel too:
 * they are added to the transform allow-list, and .mjs files get the same transform.
 */
const preset = require('jest-expo/jest-preset');

const esmPackages = [
  'msw',
  '@mswjs',
  'rettime',
  'until-async',
  '@open-draft',
  'outvariant',
  'strict-event-emitter',
  'headers-polyfill',
  'is-node-process',
  'tough-cookie',
  'graphql-request',
];

const babelTransform = Object.entries(preset.transform).find(([pattern]) => pattern.includes('[jt]sx'))[1];

const [nodeModulesRule, ...otherIgnores] = preset.transformIgnorePatterns;

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // Component tests on a cold Babel cache can take more than the 5s default.
  testTimeout: 30000,
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
  testPathIgnorePatterns: ['/node_modules/', '/server/'],
  moduleNameMapper: {
    '^@/assets/(.*)$': '<rootDir>/assets/$1',
    '.css$': '<rootDir>/src/test/style-stub.js',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transform: { ...preset.transform, '\.mjs$': babelTransform },
  transformIgnorePatterns: [
    nodeModulesRule.replace('(?!(', `(?!(${esmPackages.join('|')}|`),
    ...otherIgnores,
  ],
};
