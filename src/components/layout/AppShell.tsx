import { ArrowRight, Menu, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { sessionKey } from '@/app/useAccount';
import { Button } from '@/components/ui';
import { isMockMode, repositories } from '@/data/adapters';
import { LanguageSwitcher } from './LanguageSwitcher';

const publicNav = [
  ['/', 'nav.home'],
  ['/events', 'nav.events'],
  ['/rankings', 'nav.rankings'],
  ['/colleges', 'nav.colleges'],
  ['/highlights', 'nav.highlights'],
] as const;
const memberNav = [['/my-impact', 'nav.impact']] as const;
/** Account pages already are the sign-in entry, so the header link is not repeated there. */
const accountRoutes = ['/login', '/register'];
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
  const session = useQuery({ queryKey: sessionKey, queryFn: repositories.auth.getSession });
  const isSignedIn = Boolean(session.data);
  const isCampaign = location.pathname === '/';
  const isDesignSystem = location.pathname === '/dev/design-system';
  // The dashboard and its subpages bring their own navigation.
  const isStudentDashboard =
    location.pathname === '/home' || location.pathname.startsWith('/home/');
  const showAccountLink = !session.isPending && !accountRoutes.includes(location.pathname);
  const accountLink = {
    to: isSignedIn ? '/home' : '/login',
    label: t(isSignedIn ? 'nav.dashboard' : 'actions.signIn'),
  };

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
            <img
              className="brand__icon"
              src="/images/logo/icon-96.webp"
              width={96}
              height={96}
              alt=""
            />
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
              : [...publicNav, ...(isSignedIn ? memberNav : [])].map(([to, key]) => (
                  <NavLink key={to} to={to} onClick={() => setOpen(false)}>
                    {t(key)}
                  </NavLink>
                ))}
          </nav>
          <div className="nav-utilities">
            <LanguageSwitcher />
            {showAccountLink && (
              <NavLink
                className="button button--primary nav-sign-in"
                to={accountLink.to}
                onClick={() => setOpen(false)}
              >
                {accountLink.label} <ArrowRight aria-hidden="true" />
              </NavLink>
            )}
          </div>
          {showAccountLink && (
            <NavLink className="button button--primary nav-sign-in nav-quick" to={accountLink.to}>
              {accountLink.label}
            </NavLink>
          )}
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
      {/* New pages open at the top; back and forward restore the previous position. */}
      <ScrollRestoration />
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
        <img
          className="footer__icon"
          src="/images/logo/icon-96.webp"
          width={96}
          height={96}
          alt=""
          loading="lazy"
        />
        <div>
          <strong>College Cup · 书院杯</strong>
          {(import.meta.env.DEV || isMockMode) && <p>{t('footer.prototype')}</p>}
        </div>
      </div>
      <nav className="footer__links" aria-label={t('footer.links')}>
        <NavLink to="/events">{t('nav.events')}</NavLink>
        <NavLink to="/highlights">{t('nav.highlights')}</NavLink>
        <NavLink to="/rankings">{t('nav.rankings')}</NavLink>
        <NavLink to="/colleges">{t('nav.colleges')}</NavLink>
        {import.meta.env.DEV && (
          <NavLink to="/dev/design-system">{t('footer.designSystem')}</NavLink>
        )}
      </nav>
    </footer>
  );
}
