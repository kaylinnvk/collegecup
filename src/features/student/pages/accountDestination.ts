import type { UserProfile } from '@/types/domain';

export function accountDestination(profile: UserProfile) {
  if (profile.role === 'administrator') return '/admin';
  return profile.collegeId ? '/home' : '/onboarding';
}
