import type { Category, College, UserRole } from '@/types/domain';

export const COLLEGES: College[] = [
  ['shaw', 'Shaw', '逸夫书院'],
  ['diligentia', 'Diligentia', '学勤书院'],
  ['muse', 'Muse', '思廷书院'],
  ['harmonia', 'Harmonia', '祥波书院'],
  ['ling', 'Ling', '道扬书院'],
  ['minerva', 'Minerva', '厚含书院'],
  ['duan-family', 'Duan Family', '永平书院'],
  ['eighth', 'Eighth', '第八书院'],
].map(([slug, nameEn, nameZh], index) => ({
  id: `college-${index + 1}`,
  slug,
  nameEn,
  nameZh,
  isDemo: true,
})) as College[];

export const CATEGORY_LABELS: Record<Category, { en: string; zh: string }> = {
  sports: { en: 'Sports & Fitness', zh: '体育与健康' },
  knowledge: { en: 'Knowledge & Innovation', zh: '知识与创新' },
  arts: { en: 'Arts & Creativity', zh: '艺术与创意' },
  community: { en: 'Community & Service', zh: '社区与服务' },
  sustainability: { en: 'Sustainability', zh: '可持续发展' },
  culture: { en: 'Culture & Inclusion', zh: '文化与包容' },
};
export const DEMO_ROLES: UserRole[] = ['student', 'organizer', 'administrator'];
