import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { limpiarCacheLista } from '../services/lista';
import { limpiarCachePortada } from '../services/portada';
import { limpiarCacheBusqueda } from '../pages/SearchPage';

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  limpiarCacheLista();
  limpiarCachePortada();
  limpiarCacheBusqueda();
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
