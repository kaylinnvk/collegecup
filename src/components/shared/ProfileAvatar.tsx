import { UserRound } from 'lucide-react';
import type { CollegeSlug } from '@/types/domain';
import { collegeCrestSrc } from '@/data/dashboardAssets';
import { cn } from '@/lib/cn';

export function ProfileAvatar({
  collegeSlug,
  className,
}: {
  collegeSlug?: CollegeSlug;
  className?: string;
}) {
  return (
    <span className={cn('profile-avatar', className)} aria-hidden="true">
      {collegeSlug ? <img src={collegeCrestSrc(collegeSlug)} alt="" /> : <UserRound />}
    </span>
  );
}
