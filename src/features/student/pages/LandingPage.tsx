import { ArrowRight, Flag, LogIn } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { COLLEGES } from '@/constants/product';
import { CollegeEmblem } from '@/components/shared';
import {
  MagneticButton,
  PhotoGallery,
  TiltCard,
  type PhotoItem,
} from '@/components/motion/interactions';
import { MotionReveal } from '@/components/motion';
import { CompetitionCard } from '../components/CompetitionCard';
import { ElectricTitle } from '../components/ElectricTitle';
import { HeroBackground } from '../components/HeroBackground';
import { useSignatureEntrance } from '../components/useSignatureEntrance';

const competitions = [{ key: 'festival' }, { key: 'freshman' }, { key: 'basketball' }];

export function LandingPage() {
  const { t } = useTranslation(['student', 'common']);
  const awakening = useSignatureEntrance(8000);
  const highlights: PhotoItem[] = [
    {
      id: 'track',
      title: t('student:landing.highlights.track.title'),
      caption: t('student:landing.highlights.track.caption'),
      category: t('student:landing.highlights.track.category'),
    },
    {
      id: 'court',
      title: t('student:landing.highlights.court.title'),
      caption: t('student:landing.highlights.court.caption'),
      category: t('student:landing.highlights.court.category'),
    },
    {
      id: 'finish',
      title: t('student:landing.highlights.finish.title'),
      caption: t('student:landing.highlights.finish.caption'),
      category: t('student:landing.highlights.finish.category'),
    },
  ];

  return (
    <main className="landing">
      <section
        className={`campaign-hero${awakening.isPlaying ? ' campaign-hero--awakening' : ''}`}
        aria-labelledby="campaign-title"
      >
        <HeroBackground enabled={!awakening.isPlaying} />
        {awakening.isPlaying && (
          <>
            <span className="guardian-awakening__energy" aria-hidden="true">
              <img
                className="guardian-awakening__vfx guardian-awakening__vfx--streams"
                src="/images/hero/effects/Golden Energy Ribbons Converging-1.gif"
                alt=""
              />
              <img
                className="guardian-awakening__vfx guardian-awakening__vfx--compression"
                src="/images/hero/effects/Golden Energy Vortex Animation-2.gif"
                alt=""
              />
              <img
                className="guardian-awakening__vfx guardian-awakening__vfx--shockwave"
                src="/images/hero/effects/Golden Energy Burst Animation-3.gif"
                alt=""
              />
              <img
                className="guardian-awakening__vfx guardian-awakening__vfx--embers"
                src="/images/hero/effects/Animated Golden Ember Sparks-4.gif"
                alt=""
              />
            </span>
            <img
              className="guardian-awakening__emblem"
              src="/images/logo/icon.png"
              alt=""
              onError={awakening.finish}
            />
          </>
        )}
        <div className="campaign-hero__content">
          <div className="campaign-hero__copy">
            <p className="sports-kicker">{t('student:landing.eyebrow')}</p>
            <ElectricTitle id="campaign-title">{t('student:landing.title')}</ElectricTitle>
            <p className="campaign-hero__tagline">{t('student:landing.tagline')}</p>
            <div className="campaign-hero__actions">
              <MagneticButton>
                <Link className="button button--primary button--campaign" to="/login">
                  <LogIn aria-hidden="true" /> {t('common:actions.signIn')}
                </Link>
              </MagneticButton>
              <Link className="button button--on-dark" to="/register">
                {t('common:actions.register')} <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="about" className="story-section story-section--amber">
        <div className="story-section__inner about-layout">
          <MotionReveal>
            <p className="sports-kicker">01 · {t('student:landing.about.eyebrow')}</p>
            <h2 className="sports-heading">{t('student:landing.about.title')}</h2>
          </MotionReveal>
          <MotionReveal className="about-copy">
            <p>{t('student:landing.about.body')}</p>
            <div className="about-stats" aria-label={t('student:landing.about.statsLabel')}>
              <div>
                <strong>08</strong>
                <span>{t('student:landing.about.colleges')}</span>
              </div>
              <div>
                <strong>01</strong>
                <span>{t('student:landing.about.campus')}</span>
              </div>
              <div>
                <strong>∞</strong>
                <span>{t('student:landing.about.moments')}</span>
              </div>
            </div>
          </MotionReveal>
        </div>
      </section>

      <section id="colleges" className="story-section story-section--light">
        <div className="story-section__inner">
          <div className="editorial-heading">
            <div>
              <p className="sports-kicker">02 · {t('student:landing.colleges.eyebrow')}</p>
              <h2 className="sports-heading">{t('student:landing.colleges.title')}</h2>
            </div>
            <p>{t('student:landing.colleges.body')}</p>
          </div>
          <div className="college-showcase">
            {COLLEGES.map((college, index) => (
              <TiltCard key={college.id} className="college-showcase__item" intensity={5}>
                <Link to={`/colleges/${college.slug}`}>
                  <span className="college-showcase__index">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <CollegeEmblem college={college} size="lg" />
                  <span>
                    <strong lang="en">{college.nameEn}</strong>
                    <small lang="zh">{college.nameZh}</small>
                  </span>
                  <ArrowRight className="arrow-up-right" aria-hidden="true" />
                </Link>
              </TiltCard>
            ))}
          </div>
        </div>
      </section>

      <section id="competitions" className="story-section story-section--navy">
        <div className="story-section__inner">
          <div className="editorial-heading editorial-heading--inverse">
            <div>
              <p className="sports-kicker">03 · {t('student:landing.competitions.eyebrow')}</p>
              <h2 className="sports-heading">{t('student:landing.competitions.title')}</h2>
            </div>
            <Link className="text-link" to="/events">
              {t('student:landing.competitions.all')} <ArrowRight />
            </Link>
          </div>
          <div className="competition-stack">
            {competitions.map((competition) => (
              <MotionReveal key={competition.key}>
                <CompetitionCard
                  category={t(`student:landing.competitions.items.${competition.key}.type`)}
                  title={t(`student:landing.competitions.items.${competition.key}.title`)}
                  description={t(`student:landing.competitions.items.${competition.key}.body`)}
                  date={t(`student:landing.competitions.items.${competition.key}.date`)}
                  to="/events"
                />
              </MotionReveal>
            ))}
          </div>
          <p className="competition-stack__note">{t('student:landing.competitions.demoNote')}</p>
        </div>
      </section>

      <section id="highlights" className="story-section story-section--light highlights-scene">
        <div className="story-section__inner">
          <div className="editorial-heading">
            <div>
              <p className="sports-kicker">04 · {t('student:landing.highlights.eyebrow')}</p>
              <h2 className="sports-heading">{t('student:landing.highlights.title')}</h2>
            </div>
            <p>{t('student:landing.highlights.body')}</p>
          </div>
          <PhotoGallery items={highlights} title={t('student:landing.highlights.title')} />
        </div>
      </section>

      <section className="closing-scene">
        <div className="closing-scene__track" aria-hidden="true" />
        <MotionReveal className="closing-scene__content">
          <Flag aria-hidden="true" />
          <p className="sports-kicker">{t('student:landing.closing.eyebrow')}</p>
          <h2>{t('student:landing.closing.title')}</h2>
          <p>{t('student:landing.closing.body')}</p>
          <div className="campaign-hero__actions">
            <MagneticButton>
              <Link className="button button--primary button--campaign" to="/register">
                {t('common:actions.register')}
              </Link>
            </MagneticButton>
            <Link className="button button--secondary" to="/rankings">
              {t('common:actions.rankings')}
            </Link>
          </div>
        </MotionReveal>
      </section>
    </main>
  );
}
