import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { installMatchMedia, setViewport } from './viewport';

installMatchMedia();
afterEach(() => {
  cleanup();
  setViewport(true);
});
window.HTMLElement.prototype.scrollIntoView = vi.fn();
