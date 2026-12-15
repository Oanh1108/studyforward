"use client";

import { useCallback } from 'react';
import { useAuth } from '../authContext';
import { translate, type Vars } from './index.ts';

/** `const t = useT()` then `t(<vietnamese sentence>)`: the sentence in the language of the course being learnt. */
export function useT() {
  const { currentLanguage } = useAuth();
  return useCallback((vietnamese: string, vars?: Vars) => translate(currentLanguage, vietnamese, vars), [currentLanguage]);
}
