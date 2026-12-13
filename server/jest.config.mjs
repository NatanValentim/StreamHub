export default {
  testEnvironment: 'node',
  transform: {},
  setupFiles: ['<rootDir>/jest.setup.mjs'],
  roots: ['<rootDir>'],
  testMatch: ['**/*.spec.mjs'],
  testPathIgnorePatterns: ['/node_modules/'],
};
