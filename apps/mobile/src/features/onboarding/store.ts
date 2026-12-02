// T045: persisted onboarding store. Answers are saved locally on every change so a user who
// closes the app mid-flow resumes at the same step (FR-005). Uses the localStorage global
// (expo-sqlite/localStorage on native, the browser's on web), installed by services/supabase.
import 'expo-sqlite/localStorage/install';

import { useSyncExternalStore } from 'react';

import { parseState, reduce, type OnboardingAction, type OnboardingState } from './state';

const KEY = 'insightvault.onboarding.v1';

function load(): OnboardingState {
  let raw: string | null = null;
  try {
    raw = globalThis.localStorage?.getItem(KEY) ?? null;
  } catch {
    // Storage unavailable: start fresh in memory.
  }
  return parseState(raw, Date.now());
}

let state: OnboardingState = load();
const listeners = new Set<() => void>();

export function getOnboarding(): OnboardingState {
  return state;
}

export function dispatch(action: OnboardingAction): OnboardingState {
  const next = reduce(state, action);
  if (next !== state) {
    state = next;
    try {
      globalThis.localStorage?.setItem(KEY, JSON.stringify(state));
    } catch {
      // Not fatal: the flow still works for this run.
    }
    for (const l of listeners) l();
  }
  return state;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useOnboarding(): OnboardingState {
  return useSyncExternalStore(subscribe, getOnboarding, getOnboarding);
}
