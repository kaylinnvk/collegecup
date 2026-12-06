import {
  ArrowRight,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery } from '@tanstack/react-query';
import { sessionKey } from '@/app/useAccount';
import { Button } from '@/components/ui';
import { repositories } from '@/data/adapters';
import { COLLEGES } from '@/constants/product';
import { ProfileAvatar } from '@/components/shared/ProfileAvatar';
import type { UserProfile } from '@/types/domain';
import { LanguageSwitcher } from './LanguageSwitcher';

const publicNavigation = [
  { id: 'home', to: '/', label: 'nav.home', matches: (pathname: string) => pathname === '/' },
  {
    id: 'colleges',
    to: '/colleges',
    label: 'nav.colleges',
    matches: (pathname: string) => pathname === '/colleges' || pathname.startsWith('/colleges/'),
  },
  {
    id: 'competitions',
    to: '/competitions',
    label: 'nav.competitions',
    matches: (pathname: string) =>
      pathname === '/competitions' ||
      pathname.startsWith('/competitions/') ||
      pathname === '/events' ||
      pathname.startsWith('/events/'),
  },
  {
    id: 'standings',
    to: '/standings',
    label: 'nav.rankings',
    matches: (pathname: string) =>
      pathname === '/standings' || pathname.startsWith('/standings/') || pathname === '/rankings',
  },
  {
    id: 'highlights',
    to: '/highlights',
    label: 'nav.highlights',
    matches: (pathname: string) =>
      pathname === '/highlights' || pathname.startsWith('/highlights/'),
  },
] as const;

const accountRoutes = ['/login', '/register'];

/** Persistent shell for public routes. Dashboard routes use their own layout. */
export function PublicLayout() {
  const { t } = useTranslation('common');
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [isCompact, setIsCompact] = useState(false);
  const [indicatorStyle, setIndicatorStyle] = useState<CSSProperties>({ opacity: 0 });
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);
  const linksRef = useRef<HTMLElement>(null);
  const linkRefs = useRef(new Map<string, HTMLAnchorElement>());
  const location = useLocation();
  const navigate = useNavigate();
  const session = useQuery({ queryKey: sessionKey, queryFn: repositories.auth.getSession });
  const isSignedIn = Boolean(session.data);
  const profile = useQuery({
    queryKey: ['profile', session.data?.userId],
    queryFn: repositories.profile.getProfile,
    enabled: isSignedIn,
  });
  const signOut = useMutation({
    mutationFn: repositories.auth.signOut,
    onSuccess: () => void navigate('/', { replace: true }),
  });
  const isLanding = location.pathname === '/';
  const isDashboard = location.pathname === '/home' || location.pathname.startsWith('/home/');
  const activeItem = publicNavigation.find((item) => item.matches(location.pathname));
  const showAccountLink = !session.isPending && !accountRoutes.includes(location.pathname);
  const accountLink = {
    to: isSignedIn ? '/home' : '/login',
    label: t(isSignedIn ? 'nav.dashboard' : 'actions.signIn'),
  };
  const college = COLLEGES.find((item) => item.id === profile.data?.collegeId);

  useEffect(() => {
    if (!isLanding) return;
    const updateNavbar = () =>
      setIsCompact((current) => (current ? window.scrollY > 48 : window.scrollY > 80));
    updateNavbar();
    window.addEventListener('scroll', updateNavbar, { passive: true });
    return () => window.removeEventListener('scroll', updateNavbar);
  }, [isLanding]);

  useLayoutEffect(() => {
    const navigation = linksRef.current;
    const activeLink = activeItem ? linkRefs.current.get(activeItem.id) : undefined;
    if (!navigation || !activeLink) {
      setIndicatorStyle({ opacity: 0 });
      return;
    }
    const updateIndicator = () => {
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
    resizeObserver?.observe(navigation);
    window.addEventListener('resize', updateIndicator);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateIndicator);
    };
  }, [activeItem]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    requestAnimationFrame(() => linksRef.current?.querySelector<HTMLAnchorElement>('a')?.focus());
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!profileOpen) return;
    const closeOutside = (event: MouseEvent) => {
      if (!profileMenuRef.current?.parentElement?.contains(event.target as Node))
        setProfileOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileOpen(false);
        profileTriggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    requestAnimationFrame(() =>
      profileMenuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus(),
    );
    return () => {
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', closeEscape);
    };
  }, [profileOpen]);

  if (isDashboard) return <Outlet />;

  return (
    <div className="app-shell">
      <header
        className={`navbar navbar--campaign${!isLanding || isCompact ? ' navbar--compact' : ''}${open ? ' navbar--menu-open' : ''}`}
      >
        <Link to="/" className="brand" aria-label="College Cup home">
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
        </Link>
        <nav
          ref={linksRef}
          id="primary-navigation"
          className={open ? 'nav-links nav-links--open' : 'nav-links'}
          aria-label={t('nav.primary')}
        >
          <span className="campaign-nav-indicator" aria-hidden="true" style={indicatorStyle} />
          <Button
            className="nav-close"
            variant="ghost"
            onClick={() => setOpen(false)}
            aria-label={t('actions.close')}
          >
            <X />
          </Button>
          {publicNavigation.map((item) => {
            const active = activeItem?.id === item.id;
            return (
              <Link
                key={item.id}
                ref={(element) => {
                  if (element) linkRefs.current.set(item.id, element);
                  else linkRefs.current.delete(item.id);
                }}
                className={active ? 'active' : undefined}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                onClick={() => setOpen(false)}
              >
                {t(item.label)}
              </Link>
            );
          })}
        </nav>
        <div className="nav-utilities">
          <LanguageSwitcher />
          {showAccountLink && !isSignedIn && (
            <Link
              className="button button--primary nav-sign-in"
              to={accountLink.to}
              onClick={() => setOpen(false)}
            >
              {accountLink.label} <ArrowRight aria-hidden="true" />
            </Link>
          )}
          {isSignedIn && (
            <PublicProfileMenu
              college={college}
              profile={profile.data}
              open={profileOpen}
              menuRef={profileMenuRef}
              triggerRef={profileTriggerRef}
              onClose={() => setProfileOpen(false)}
              onToggle={() => setProfileOpen((value) => !value)}
              onSignOut={() => signOut.mutate()}
              signingOut={signOut.isPending}
            />
          )}
        </div>
        {showAccountLink && !isSignedIn && (
          <Link
            className="button button--primary nav-sign-in nav-quick"
            to={accountLink.to}
            onClick={() => setOpen(false)}
          >
            {accountLink.label}
          </Link>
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
      <div className={isLanding ? undefined : 'public-layout__content'}>
        <Outlet />
      </div>
      <Footer />
      <ScrollRestoration />
    </div>
  );
}

function PublicProfileMenu({
  college,
  profile,
  open,
  menuRef,
  triggerRef,
  onClose,
  onToggle,
  onSignOut,
  signingOut,
}: {
  college: (typeof COLLEGES)[number] | undefined;
  profile?: UserProfile;
  open: boolean;
  menuRef: React.RefObject<HTMLDivElement | null>;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onToggle: () => void;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  const { t, i18n } = useTranslation(['student', 'common']);
  const collegeName = college
    ? i18n.resolvedLanguage?.startsWith('zh')
      ? college.nameZh
      : college.nameEn
    : t('student:account.unaffiliated');
  return (
    <div className="public-profile-menu">
      <button
        ref={triggerRef}
        type="button"
        className="public-profile-menu__trigger"
        aria-label={t('student:routes.profile')}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={onToggle}
      >
        <ProfileAvatar collegeSlug={college?.slug} />
        <ChevronDown aria-hidden="true" />
      </button>
      {open && (
        <div
          ref={menuRef}
          className="public-profile-menu__panel"
          role="menu"
          aria-label={t('student:routes.profile')}
        >
          <div className="public-profile-menu__identity">
            <ProfileAvatar collegeSlug={college?.slug} />
            <span>
              <strong>{profile?.displayName ?? t('student:routes.profile')}</strong>
              <small>
                {college ? `${t('student:account.affiliation')} · ${collegeName}` : collegeName}
              </small>
            </span>
          </div>
          <Link role="menuitem" to="/profile" onClick={onClose}>
            <UserRound aria-hidden="true" />
            {t('student:routes.profile')}
          </Link>
          <Link
            role="menuitem"
            to={profile ? dashboardDestination(profile) : '/home'}
            onClick={onClose}
          >
            <LayoutDashboard aria-hidden="true" />
            {t('common:nav.dashboard')}
          </Link>
          <button role="menuitem" type="button" onClick={onSignOut} disabled={signingOut}>
            <LogOut aria-hidden="true" />
            {t('student:account.signOut')}
          </button>
        </div>
      )}
    </div>
  );
}

function dashboardDestination(profile: UserProfile) {
  if (profile.role === 'administrator') return '/admin';
  return profile.collegeId ? '/home' : '/onboarding';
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
        </div>
      </div>
      <nav className="footer__links" aria-label={t('footer.links')}>
        {publicNavigation.map((item) => (
          <Link key={item.id} to={item.to}>
            {t(item.label)}
          </Link>
        ))}
        {import.meta.env.DEV && <Link to="/dev/design-system">{t('footer.designSystem')}</Link>}
      </nav>
    </footer>
  );
}
