import { UserRound } from 'lucide-react';
import type { CollegeSlug } from '@/types/domain';
import { cn } from '@/lib/cn';
import { CollegeLogo } from './index';

export function ProfileAvatar({
  collegeSlug,
  className,
}: {
  collegeSlug?: CollegeSlug;
  className?: string;
}) {
  return (
    <span className={cn('profile-avatar', className)} aria-hidden="true">
      {collegeSlug ? <CollegeLogo college={{ slug: collegeSlug, nameEn: collegeSlug }} /> : <UserRound />}
    </span>
  );
}
