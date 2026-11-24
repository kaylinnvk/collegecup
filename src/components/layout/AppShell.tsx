import { Menu, X } from 'lucide-react';
import { useState } from 'react';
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
  const location = useLocation();
  const isCampaign = location.pathname === '/';
  return (
    <div className="app-shell">
      <DemoNotice />
      <header className={isCampaign ? 'navbar navbar--campaign' : 'navbar'}>
        <NavLink to="/" className="brand" aria-label="College Cup home">
          <span>CC</span>
          <strong>
            College Cup<small>书院杯</small>
          </strong>
        </NavLink>
        <nav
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
                <a key={href} href={href} onClick={() => setOpen(false)}>
                  {t(key)}
                </a>
              ))
            : appNav.map(([to, key]) => (
                <NavLink key={to} to={to} onClick={() => setOpen(false)}>
                  {t(key)}
                </NavLink>
              ))}
          {isCampaign && (
            <NavLink className="nav-sign-in" to="/login" onClick={() => setOpen(false)}>
              {t('actions.signIn')}
            </NavLink>
          )}
          <LanguageSwitcher />
        </nav>
        <Button
          className="nav-menu"
          variant="secondary"
          onClick={() => setOpen(true)}
          aria-label={t('actions.menu')}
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
