import type { Category, College, CollegeSlug, UserRole } from '@/types/domain';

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

/** Presentation accents for shared UI only; these are not claimed as official college brand colors. */
export const COLLEGE_PRESENTATION: Record<CollegeSlug, { accent: string; surface: string }> = {
  shaw: { accent: '#2563EB', surface: '#DBEAFE' },
  diligentia: { accent: '#F59E0B', surface: '#FEF3C7' },
  muse: { accent: '#7C3AED', surface: '#EDE9FE' },
  harmonia: { accent: '#059669', surface: '#D1FAE5' },
  ling: { accent: '#E11D48', surface: '#FFE4E6' },
  minerva: { accent: '#0891B2', surface: '#CFFAFE' },
  'duan-family': { accent: '#EA580C', surface: '#FFEDD5' },
  eighth: { accent: '#475569', surface: '#E2E8F0' },
};
