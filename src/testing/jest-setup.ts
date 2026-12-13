import { setupZonelessTestEnv } from 'jest-preset-angular/setup-env/zoneless';

/**
 * Jest environment setup (Angular 22 runs zoneless; the app is zoneless too).
 * Referenced by `jest.config.ts → setupFilesAfterEnv`.
 */
setupZonelessTestEnv();
