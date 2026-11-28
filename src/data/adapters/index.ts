import { env } from '@/config/env';
import {
  mockAuth,
  mockChampionship,
  mockEvents,
  mockPoints,
  mockSports,
  mockStudent,
} from './mock';

if (env.VITE_DATA_MODE !== 'mock')
  throw new Error('Supabase repositories are intentionally unfinished. See docs/API_CONTRACTS.md.');
export const repositories = {
  auth: mockAuth,
  championship: mockChampionship,
  events: mockEvents,
  points: mockPoints,
  sports: mockSports,
  student: mockStudent,
};
