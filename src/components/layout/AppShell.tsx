import { ArrowRight, Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { DemoNotice } from '@/components/shared';
import { LanguageSwitcher } from './LanguageSwitcher';

const appNav = [
  ['/', 'nav.home'],
  ['/events', 'nav.events'],
  ['/rankings', 'nav.rankings'],
  ['/colleges', 'nav.colleges'],
  ['/my-impact', 'nav.impact'],
] as const;
const campaignNav = [
  ['#about', 'nav.about'],
  ['#colleges', 'nav.colleges'],
  ['#competitions', 'nav.competitions'],
  ['#highlights', 'nav.highlights'],
] as const;
export function AppShell() {
  const { t } = useTranslation('common');
  const [open, setOpen] = useState(false);
  const [isCompact, setIsCompact] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const linksRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const isCampaign = location.pathname === '/';

  useEffect(() => {
    if (!isCampaign) return;
    const updateNavbar = () => {
      const scrollY = window.scrollY;
      setIsCompact((current) => (current ? scrollY > 48 : scrollY > 80));
    };
    updateNavbar();
    window.addEventListener('scroll', updateNavbar, { passive: true });
    return () => window.removeEventListener('scroll', updateNavbar);
  }, [isCampaign]);

  useEffect(() => {
    if (!isCampaign) return;
    const sections = campaignNav
      .map(([href]) => document.querySelector<HTMLElement>(href))
      .filter((section): section is HTMLElement => section !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActiveSection(`#${visible.target.id}`);
      },
      { rootMargin: '-22% 0px -62%', threshold: [0.1, 0.35, 0.6] },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [isCampaign]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    requestAnimationFrame(() => linksRef.current?.querySelector<HTMLElement>('a')?.focus());
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <div className="app-shell">
      <DemoNotice />
      <header
        className={`navbar${isCampaign ? ' navbar--campaign' : ''}${!isCampaign || isCompact ? ' navbar--compact' : ''}${open ? ' navbar--menu-open' : ''}`}
      >
        <NavLink to="/" className="brand" aria-label="College Cup home">
          <span>CC</span>
          <strong>
            College Cup<small>书院杯</small>
          </strong>
        </NavLink>
        <nav
          ref={linksRef}
          id="primary-navigation"
          className={open ? 'nav-links nav-links--open' : 'nav-links'}
          aria-label={t('nav.primary')}
        >
          <Button
            className="nav-close"
            variant="ghost"
            onClick={() => setOpen(false)}
            aria-label={t('actions.close')}
          >
            <X />
          </Button>
          {isCampaign
            ? campaignNav.map(([href, key]) => (
                <a
                  key={href}
                  className={activeSection === href ? 'active' : undefined}
                  href={href}
                  onClick={() => setOpen(false)}
                >
                  {t(key)}
                </a>
              ))
            : appNav.map(([to, key]) => (
                <NavLink key={to} to={to} onClick={() => setOpen(false)}>
                  {t(key)}
                </NavLink>
              ))}
        </nav>
        <div className="nav-utilities">
          <LanguageSwitcher />
          {isCampaign && (
            <NavLink className="nav-sign-in" to="/login" onClick={() => setOpen(false)}>
              {t('actions.signIn')} <ArrowRight aria-hidden="true" />
            </NavLink>
          )}
        </div>
        <Button
          ref={menuButtonRef}
          className="nav-menu"
          variant="secondary"
          onClick={() => setOpen(true)}
          aria-label={t('actions.menu')}
          aria-expanded={open}
          aria-controls="primary-navigation"
        >
          <Menu />
        </Button>
      </header>
      <Outlet />
      <Footer />
    </div>
  );
}
export function Footer() {
  const { t } = useTranslation('common');
  return (
    <footer className="footer">
      <div>
        <strong>College Cup · 书院杯</strong>
        <p>{t('footer.prototype')}</p>
      </div>
      <NavLink to="/dev/design-system">{t('footer.designSystem')}</NavLink>
    </footer>
  );
}
