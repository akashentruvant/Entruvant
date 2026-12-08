import { useEffect, useState } from 'react';
import { api } from '../data';
import type { TeamMember } from '../data/types';

// The Entruvant team's names, loaded once per sign-in, for assigning tasks and showing who holds one.
let cache: Promise<TeamMember[]> | null = null;
let cacheFor = '';
export function loadTeam(userId: string): Promise<TeamMember[]> {
  if (!cache || cacheFor !== userId) { cacheFor = userId; cache = api.team().catch(() => []); }
  return cache;
}
export function useTeam(userId: string, staff: boolean): TeamMember[] {
  const [team, setTeam] = useState<TeamMember[]>([]);
  useEffect(() => { if (staff) loadTeam(userId).then(setTeam); }, [userId, staff]);
  return team;
}

/** Tell every task list on the page to reload (after the New task form creates one). */
export const tasksChanged = () => window.dispatchEvent(new Event('entruvant-tasks-changed'));
export function useTasksChanged(reload: () => void) {
  useEffect(() => {
    window.addEventListener('entruvant-tasks-changed', reload);
    return () => window.removeEventListener('entruvant-tasks-changed', reload);
  }, [reload]);
}

export type NewTaskPreset = { familyId?: string; assigneeId?: string };
export const openNewTask = (preset: NewTaskPreset = {}) => window.dispatchEvent(new CustomEvent('entruvant-new-task', { detail: preset }));
