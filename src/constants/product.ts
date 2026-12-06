import type { Category, College, CollegeSlug, UserRole } from '@/types/domain';
import { collegeMetadata } from '@/data/collegeMetadata';

export const COLLEGES: College[] = (
  Object.entries(collegeMetadata) as [CollegeSlug, (typeof collegeMetadata)[CollegeSlug]][]
).map(([slug, metadata], index) => ({
  id: `college-${index + 1}`,
  slug,
  nameEn: metadata.nameEn,
  nameZh: metadata.nameZh,
  isDemo: true,
}));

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
  shaw: collegeMetadata.shaw,
  diligentia: collegeMetadata.diligentia,
  muse: collegeMetadata.muse,
  harmonia: collegeMetadata.harmonia,
  ling: collegeMetadata.ling,
  minerva: collegeMetadata.minerva,
  'duan-family': collegeMetadata['duan-family'],
  eighth: collegeMetadata.eighth,
};
