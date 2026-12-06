import { demoUpcomingFixtures } from '@/data/demoCollegeFixtures';
import type { CollegeSlug } from '@/types/domain';

export type LocalizedCopy = { en: string; zh: string };

export type CollegeProfileHistory = {
  competition: LocalizedCopy;
  sport: LocalizedCopy;
  date: string;
  placement: LocalizedCopy;
  result: LocalizedCopy;
};

export type CollegeProfileHighlight = {
  title: LocalizedCopy;
  date: string;
  imageSrc: string;
};

type CollegeProfileDemo = {
  history: CollegeProfileHistory[];
  highlights: CollegeProfileHighlight[];
};

const basketball = { en: 'Basketball', zh: '篮球' };
const soccer = { en: 'Football', zh: '足球' };
const badminton = { en: 'Badminton', zh: '羽毛球' };
const running = { en: 'Road running', zh: '路跑' };

/** Presentation data for mock mode only; it is never written into standings or repositories. */
export const collegeProfileDemoEnabled = import.meta.env.VITE_COLLEGE_PROFILE_DEMO !== 'false';
export const collegeProfileDemo: Record<CollegeSlug, CollegeProfileDemo> = {
  shaw: {
    history: [
      {
        competition: { en: 'College Basketball League', zh: '书院篮球联赛' },
        sport: basketball,
        date: '2026-11-13',
        placement: { en: 'Runner-up', zh: '亚军' },
        result: { en: '68–72', zh: '68–72' },
      },
      {
        competition: { en: 'College Football Cup', zh: '书院足球杯' },
        sport: soccer,
        date: '2026-05-16',
        placement: { en: 'Champion', zh: '冠军' },
        result: { en: '2–1', zh: '2–1' },
      },
    ],
    highlights: [
      {
        title: { en: 'Late fourth-quarter charge', zh: '末节强势追分' },
        date: '2026-11-13',
        imageSrc: '/images/photography/basketball/lanqiu3.jpg',
      },
      {
        title: { en: 'Cup final, one goal clear', zh: '杯赛决赛一球制胜' },
        date: '2026-05-16',
        imageSrc:
          '/images/photography/soccer/5.-第二届中大與中大（深圳）校際學生友誼賽成功舉辦-2-scaled-1.jpg',
      },
    ],
  },
  diligentia: {
    history: [
      {
        competition: { en: 'College Basketball League', zh: '书院篮球联赛' },
        sport: basketball,
        date: '2026-11-13',
        placement: { en: 'Champion', zh: '冠军' },
        result: { en: '75–63', zh: '75–63' },
      },
      {
        competition: { en: 'Badminton Open', zh: '羽毛球公开赛' },
        sport: badminton,
        date: '2025-12-06',
        placement: { en: 'Runner-up', zh: '亚军' },
        result: { en: '1–2', zh: '1–2' },
      },
    ],
    highlights: [
      {
        title: { en: 'Title secured at the buzzer', zh: '压哨锁定冠军' },
        date: '2026-11-13',
        imageSrc: '/images/photography/basketball/lanqiu3.jpg',
      },
      {
        title: { en: 'A determined doubles finish', zh: '双打鏖战到底' },
        date: '2025-12-06',
        imageSrc: '/images/photography/badminton/羽毛球2_0.jpg',
      },
    ],
  },
  muse: {
    history: [
      {
        competition: { en: 'College Basketball League', zh: '书院篮球联赛' },
        sport: basketball,
        date: '2026-11-13',
        placement: { en: 'Third place', zh: '季军' },
        result: { en: '61–57', zh: '61–57' },
      },
      {
        competition: { en: 'Swimming Gala', zh: '游泳嘉年华' },
        sport: { en: 'Swimming', zh: '游泳' },
        date: '2026-04-18',
        placement: { en: 'Champion', zh: '冠军' },
        result: { en: 'Gold in medley relay', zh: '混合接力金牌' },
      },
    ],
    highlights: [
      {
        title: { en: 'A composed finish for third', zh: '沉着拿下季军' },
        date: '2026-11-13',
        imageSrc: '/images/photography/basketball/lanqiu3.jpg',
      },
      {
        title: { en: 'Medley relay on the rise', zh: '混合接力高光时刻' },
        date: '2026-04-18',
        imageSrc: '/images/highlights/swimming-stroke-480.webp',
      },
    ],
  },
  harmonia: {
    history: [
      {
        competition: { en: 'College Basketball League', zh: '书院篮球联赛' },
        sport: basketball,
        date: '2026-11-13',
        placement: { en: 'Champion', zh: '冠军' },
        result: { en: '64–58', zh: '64–58' },
      },
      {
        competition: { en: 'Badminton Open', zh: '羽毛球公开赛' },
        sport: badminton,
        date: '2025-12-06',
        placement: { en: 'Champion', zh: '冠军' },
        result: { en: '2–0', zh: '2–0' },
      },
    ],
    highlights: [
      {
        title: { en: 'Defence turns the final', zh: '防守奠定决赛胜局' },
        date: '2026-11-13',
        imageSrc: '/images/photography/basketball/lanqiu3.jpg',
      },
      {
        title: { en: 'The final rally', zh: '决胜回合' },
        date: '2025-12-06',
        imageSrc: '/images/photography/badminton/羽毛球2_0.jpg',
      },
    ],
  },
  ling: {
    history: [
      {
        competition: { en: 'College Football Cup', zh: '书院足球杯' },
        sport: soccer,
        date: '2026-05-16',
        placement: { en: 'Runner-up', zh: '亚军' },
        result: { en: '1–2', zh: '1–2' },
      },
      {
        competition: { en: 'Illumi Run', zh: '荧光夜跑' },
        sport: running,
        date: '2026-10-17',
        placement: { en: 'Champion', zh: '冠军' },
        result: { en: 'First across the finish', zh: '率先冲过终点' },
      },
    ],
    highlights: [
      {
        title: { en: 'A cup run to remember', zh: '难忘的杯赛征程' },
        date: '2026-05-16',
        imageSrc:
          '/images/photography/soccer/5.-第二届中大與中大（深圳）校際學生友誼賽成功舉辦-2-scaled-1.jpg',
      },
      {
        title: { en: 'Leading under the lights', zh: '灯光下领跑' },
        date: '2026-10-17',
        imageSrc: '/images/photography/illumi-run.jpg',
      },
    ],
  },
  minerva: {
    history: [
      {
        competition: { en: 'College Football Cup', zh: '书院足球杯' },
        sport: soccer,
        date: '2026-05-16',
        placement: { en: 'Third place', zh: '季军' },
        result: { en: '3–0', zh: '3–0' },
      },
      {
        competition: { en: 'Colour Run', zh: '彩色跑' },
        sport: running,
        date: '2026-03-21',
        placement: { en: 'Champion', zh: '冠军' },
        result: { en: 'First across the finish', zh: '率先冲过终点' },
      },
    ],
    highlights: [
      {
        title: { en: 'Three goals for third', zh: '三球赢得季军' },
        date: '2026-05-16',
        imageSrc:
          '/images/photography/soccer/5.-第二届中大與中大（深圳）校際學生友誼賽成功舉辦-2-scaled-1.jpg',
      },
      {
        title: { en: 'A bright finish', zh: '缤纷冲线时刻' },
        date: '2026-03-21',
        imageSrc: '/images/highlights/color-run-crowd-480.webp',
      },
    ],
  },
  'duan-family': {
    history: [
      {
        competition: { en: 'College Basketball League', zh: '书院篮球联赛' },
        sport: basketball,
        date: '2026-11-13',
        placement: { en: 'Semi-finalist', zh: '四强' },
        result: { en: '56–62', zh: '56–62' },
      },
      {
        competition: { en: 'Billiards Open', zh: '台球公开赛' },
        sport: { en: 'Billiards', zh: '台球' },
        date: '2025-10-25',
        placement: { en: 'Champion', zh: '冠军' },
        result: { en: '7–5', zh: '7–5' },
      },
    ],
    highlights: [
      {
        title: { en: 'A composed semi-final', zh: '沉着应战半决赛' },
        date: '2026-11-13',
        imageSrc: '/images/photography/basketball/lanqiu3.jpg',
      },
      {
        title: { en: 'Closing out the table', zh: '稳稳收下制胜一杆' },
        date: '2025-10-25',
        imageSrc: '/images/highlights/billiards-shot-480.webp',
      },
    ],
  },
  eighth: {
    history: [
      {
        competition: { en: 'College Basketball League', zh: '书院篮球联赛' },
        sport: basketball,
        date: '2026-11-13',
        placement: { en: 'Quarter-finalist', zh: '八强' },
        result: { en: '49–55', zh: '49–55' },
      },
      {
        competition: { en: 'Illumi Run', zh: '荧光夜跑' },
        sport: running,
        date: '2026-10-17',
        placement: { en: 'Runner-up', zh: '亚军' },
        result: { en: 'Second across the finish', zh: '第二个冲过终点' },
      },
    ],
    highlights: [
      {
        title: { en: 'First league campaign', zh: '首届联赛征程' },
        date: '2026-11-13',
        imageSrc: '/images/photography/basketball/lanqiu3.jpg',
      },
      {
        title: { en: 'Finishing strong at night', zh: '夜色中全力冲线' },
        date: '2026-10-17',
        imageSrc: '/images/photography/illumi-run.jpg',
      },
    ],
  },
};

export function collegeProfileDemoFor(slug: CollegeSlug) {
  return {
    ...collegeProfileDemo[slug],
    upcoming: demoUpcomingFixtures.filter(
      (fixture) => fixture.homeCollege.slug === slug || fixture.awayCollege.slug === slug,
    ),
  };
}
