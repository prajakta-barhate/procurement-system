import '@testing-library/jest-dom/vitest';
import * as matchers from '@testing-library/jest-dom/matchers';
import { cleanup } from '@testing-library/react';
import { afterEach, expect } from 'vitest';

// The '/vitest' import only extends `expect` the first time a worker loads it. When a
// worker runs several test files, later files get a fresh `expect`, so extend it per file.
expect.extend(matchers);

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});
