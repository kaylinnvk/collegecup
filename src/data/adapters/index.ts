import { env } from '@/config/env';
import {
  RepositoryError,
  type EventsRepository,
  type PointsRepository,
} from '@/data/contracts';
import {
  mockAccountAdmin,
  mockAuth,
  mockChampionship,
  mockEvents,
  mockPoints,
  mockProfile,
  mockSports,
  mockStudent,
  switchDemoRole,
} from './mock';
import { supabaseAccountAdmin, supabaseAuth, supabaseProfile } from './supabase';
import { mockCompetitionCommands, mockCompetitionReads } from './mockCompetitions';
import { supabaseCompetitionCommands } from './supabaseSports';
import { mockMatchResults } from './mockMatchResults';
import { supabaseMatchResults } from './supabaseMatchResults';

export const isMockMode = env.VITE_DATA_MODE === 'mock';
/** Public and dashboard presentation use the established fixture catalogue in both modes. */
export const isMockContentMode = true;
export const demoRoleSwitcher = isMockMode ? switchDemoRole : null;

function unavailable(): Promise<never> {
  return Promise.reject(new RepositoryError('INTERNAL_ERROR'));
}

const unavailableEvents: EventsRepository = {
  listEvents: unavailable,
  getEvent: unavailable,
  register: unavailable,
  verifyAttendance: unavailable,
  submitResult: unavailable,
};
const unavailablePoints: PointsRepository = { award: unavailable };

export const repositories = isMockMode
  ? {
      auth: mockAuth,
      profile: mockProfile,
      admin: { ...mockAccountAdmin, ...mockCompetitionCommands },
      championship: mockChampionship,
      events: mockEvents,
      points: mockPoints,
      sports: { ...mockSports, ...mockCompetitionReads },
      results: mockMatchResults,
      student: mockStudent,
    }
  : {
      auth: supabaseAuth,
      profile: supabaseProfile,
      admin: { ...supabaseAccountAdmin, ...supabaseCompetitionCommands },
      championship: mockChampionship,
      events: unavailableEvents,
      points: unavailablePoints,
      sports: { ...mockSports, ...mockCompetitionReads },
      results: supabaseMatchResults,
      student: mockStudent,
    };
