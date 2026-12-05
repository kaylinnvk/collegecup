import { ArrowRight, Menu, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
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
  const [indicatorStyle, setIndicatorStyle] = useState<CSSProperties>({ opacity: 0 });
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const linksRef = useRef<HTMLElement>(null);
  const campaignLinkRefs = useRef(new Map<string, HTMLAnchorElement>());
  const location = useLocation();
  const isCampaign = location.pathname === '/';
  const isDesignSystem = location.pathname === '/dev/design-system';
  const isStudentDashboard = location.pathname === '/home' || location.pathname.startsWith('/home/');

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
        if (visible?.target.id) {
          const nextSection = `#${visible.target.id}`;
          setActiveSection((current) => (current === nextSection ? current : nextSection));
        }
      },
      { rootMargin: '-22% 0px -62%', threshold: [0.1, 0.35, 0.6] },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [isCampaign]);

  useLayoutEffect(() => {
    if (!isCampaign || !activeSection || !linksRef.current) {
      setIndicatorStyle({ opacity: 0 });
      return;
    }

    const updateIndicator = () => {
      const navigation = linksRef.current;
      const activeLink = campaignLinkRefs.current.get(activeSection);
      if (!navigation || !activeLink) return;
      const navigationRect = navigation.getBoundingClientRect();
      const linkRect = activeLink.getBoundingClientRect();
      setIndicatorStyle({
        '--campaign-indicator-x': `${linkRect.left - navigationRect.left - 7}px`,
        '--campaign-indicator-width': `${linkRect.width + 14}px`,
        opacity: 1,
      } as CSSProperties);
    };

    updateIndicator();
    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(updateIndicator);
    resizeObserver?.observe(linksRef.current);
    window.addEventListener('resize', updateIndicator);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateIndicator);
    };
  }, [activeSection, isCampaign]);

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
      {!isStudentDashboard && (
        <header
          className={`navbar${isCampaign ? ' navbar--campaign' : ''}${isDesignSystem ? ' navbar--design-system' : ''}${!isCampaign || isCompact ? ' navbar--compact' : ''}${open ? ' navbar--menu-open' : ''}`}
        >
          <NavLink to="/" className="brand" aria-label="College Cup home">
            <img className="brand__icon" src="/images/logo/icon.png" alt="" />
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
            {isCampaign && (
              <span className="campaign-nav-indicator" aria-hidden="true" style={indicatorStyle} />
            )}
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
                    ref={(element) => {
                      if (element) campaignLinkRefs.current.set(href, element);
                      else campaignLinkRefs.current.delete(href);
                    }}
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
              <NavLink
                className="button button--primary nav-sign-in"
                to="/login"
                onClick={() => setOpen(false)}
              >
                {t('actions.signIn')} <ArrowRight aria-hidden="true" />
              </NavLink>
            )}
          </div>
          <Button
            ref={menuButtonRef}
            className="nav-menu"
            variant="icon"
            onClick={() => setOpen(true)}
            aria-label={t('actions.menu')}
            aria-expanded={open}
            aria-controls="primary-navigation"
          >
            <Menu />
          </Button>
        </header>
      )}
      <Outlet />
      {!isStudentDashboard && <Footer />}
    </div>
  );
}
export function Footer() {
  const { t } = useTranslation('common');
  return (
    <footer className="footer">
      <div className="footer__brand">
        <img className="footer__icon" src="/images/logo/icon.png" alt="" />
        <div>
          <strong>College Cup · 书院杯</strong>
          <p>{t('footer.prototype')}</p>
        </div>
      </div>
      <NavLink to="/dev/design-system">{t('footer.designSystem')}</NavLink>
    </footer>
  );
}
