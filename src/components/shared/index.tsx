import { Brain, Dumbbell, HandHeart, Leaf, Palette, Users } from 'lucide-react';
import type { Category, College } from '@/types/domain';
import { cn } from '@/lib/cn';

const icons = {
  sports: Dumbbell,
  knowledge: Brain,
  arts: Palette,
  community: HandHeart,
  sustainability: Leaf,
  culture: Users,
};
export function CategoryIcon({ category, className }: { category: Category; className?: string }) {
  const Icon = icons[category];
  return <Icon className={className} aria-hidden="true" />;
}
export function CollegeEmblem({
  college,
  size = 'md',
}: {
  college: College;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <span
      className={cn('emblem', `emblem--${size}`)}
      aria-label={`${college.nameEn} emblem placeholder`}
    >
      {college.nameEn.slice(0, 2).toUpperCase()}
    </span>
  );
}
export function DemoNotice() {
  return (
    <div className="demo-notice" role="note">
      SIMULATED DATA · 非官方模拟数据
    </div>
  );
}
