import type { CollegeSlug } from '@/types/domain';

export type CollegeMetadata = {
  nameEn: string;
  nameZh: string;
  accent: string;
  surface: string;
  crestSrc: string;
  buildingSrc: string;
  officialUrl: string;
};

/**
 * Public college identity and media references. Official URLs were verified against CUHK-Shenzhen
 * college sites. The product owner supplied the definitive URLs on 2026-12-06.
 */
export const collegeMetadata: Record<CollegeSlug, CollegeMetadata> = {
  shaw: {
    nameEn: 'Shaw',
    nameZh: '逸夫书院',
    accent: '#2563EB',
    surface: '#DBEAFE',
    crestSrc: '/images/colleges/shaw.webp',
    buildingSrc: '/images/colleges/buildings/shaw.webp',
    officialUrl: 'https://shaw.cuhk.edu.hk/en',
  },
  diligentia: {
    nameEn: 'Diligentia',
    nameZh: '学勤书院',
    accent: '#F59E0B',
    surface: '#FEF3C7',
    crestSrc: '/images/colleges/diligentia.webp',
    buildingSrc: '/images/colleges/buildings/diligentia.webp',
    officialUrl: 'https://diligentia.cuhk.edu.cn/en',
  },
  muse: {
    nameEn: 'Muse',
    nameZh: '思廷书院',
    accent: '#7C3AED',
    surface: '#EDE9FE',
    crestSrc: '/images/colleges/muse.webp',
    buildingSrc: '/images/colleges/buildings/muse.webp',
    officialUrl: 'https://muse.cuhk.edu.cn/en',
  },
  harmonia: {
    nameEn: 'Harmonia',
    nameZh: '祥波书院',
    accent: '#059669',
    surface: '#D1FAE5',
    crestSrc: '/images/colleges/harmonia.webp',
    buildingSrc: '/images/colleges/buildings/harmonia.webp',
    officialUrl: 'https://harmonia.cuhk.edu.cn/en',
  },
  ling: {
    nameEn: 'Ling',
    nameZh: '道扬书院',
    accent: '#E11D48',
    surface: '#FFE4E6',
    crestSrc: '/images/colleges/ling.webp',
    buildingSrc: '/images/colleges/buildings/ling.webp',
    officialUrl: 'https://ling.cuhk.edu.cn/en',
  },
  minerva: {
    nameEn: 'Minerva',
    nameZh: '厚含书院',
    accent: '#0891B2',
    surface: '#CFFAFE',
    crestSrc: '/images/colleges/minerva.png',
    buildingSrc: '/images/colleges/buildings/minerva.webp',
    officialUrl: 'https://minerva.cuhk.edu.cn/en',
  },
  'duan-family': {
    nameEn: 'Duan Family',
    nameZh: '永平书院',
    accent: '#EA580C',
    surface: '#FFEDD5',
    crestSrc: '/images/colleges/duan.webp',
    buildingSrc: '/images/colleges/buildings/duan.webp',
    officialUrl: 'https://duanfamily.cuhk.edu.cn/en/home',
  },
  eighth: {
    nameEn: 'Eighth',
    nameZh: '第八书院',
    accent: '#475569',
    surface: '#E2E8F0',
    crestSrc: '/images/colleges/eighth.png',
    buildingSrc: '/images/colleges/buildings/eighth.webp',
    officialUrl: 'https://eighth.cuhk.edu.cn/en',
  },
};
