import { useState, useCallback } from 'react';
import type { EventCategory } from '../types';

const STORAGE_KEY = 'eventhub.interestProfile';

export interface InterestProfile {
  categories: EventCategory[];
  vibe: string;
  budgetMax: number | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  savedAt: string | null;
}

export const EMPTY_PROFILE: InterestProfile = {
  categories: [],
  vibe: 'any',
  budgetMax: null,
  city: null,
  lat: null,
  lng: null,
  savedAt: null,
};

function load(): InterestProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...EMPTY_PROFILE, ...JSON.parse(raw) } : { ...EMPTY_PROFILE };
  } catch {
    return { ...EMPTY_PROFILE };
  }
}

export function useInterestProfile() {
  const [profile, setProfile] = useState<InterestProfile>(load);

  const updateProfile = useCallback((updates: Partial<InterestProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...updates, savedAt: new Date().toISOString() };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const resetProfile = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setProfile({ ...EMPTY_PROFILE });
  }, []);

  const buildQuery = useCallback((p: InterestProfile): string => {
    const parts: string[] = [];
    if (p.categories.length > 0) parts.push(p.categories.map((c) => c.toLowerCase()).join(' '));
    if (p.vibe && p.vibe !== 'any') parts.push(p.vibe);
    if (p.budgetMax === 0) parts.push('free');
    return parts.join(' ') || 'popular events';
  }, []);

  return { profile, updateProfile, resetProfile, buildQuery };
}
