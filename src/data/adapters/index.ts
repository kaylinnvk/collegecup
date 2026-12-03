import { env } from '@/config/env';
import {
  RepositoryError,
  type ChampionshipRepository,
  type EventsRepository,
  type PointsRepository,
  type SportsRepository,
  type StudentRepository,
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
import { supabaseCompetitionCommands, supabaseCompetitionReads } from './supabaseSports';
import { mockMatchResults } from './mockMatchResults';
import { supabaseMatchResults } from './supabaseMatchResults';

export const isMockMode = env.VITE_DATA_MODE === 'mock';
export const demoRoleSwitcher = isMockMode ? switchDemoRole : null;

function unavailable(): Promise<never> {
  return Promise.reject(new RepositoryError('INTERNAL_ERROR'));
}

const unavailableChampionship: ChampionshipRepository = {
  getRankings: unavailable,
  getCollege: unavailable,
  listTransactions: unavailable,
  listStandings: unavailable,
};
const unavailableEvents: EventsRepository = {
  listEvents: unavailable,
  getEvent: unavailable,
  register: unavailable,
  verifyAttendance: unavailable,
  submitResult: unavailable,
};
const unavailableSports: SportsRepository = {
  listSports: unavailable,
  listCompetitions: unavailable,
  listMatches: unavailable,
  getMatchResult: unavailable,
  listAnnouncements: unavailable,
};
const unavailablePoints: PointsRepository = { award: unavailable };
const unavailableStudent: StudentRepository = { getStats: unavailable, getHistory: unavailable };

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
      championship: unavailableChampionship,
      events: unavailableEvents,
      points: unavailablePoints,
      sports: { ...unavailableSports, ...supabaseCompetitionReads },
      results: supabaseMatchResults,
      student: unavailableStudent,
    };
