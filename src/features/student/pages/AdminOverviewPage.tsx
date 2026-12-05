import {
  CalendarCog,
  Camera,
  ChevronRight,
  ClipboardCheck,
  LayoutDashboard,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const actions = [
  { key: 'standings', to: '/admin/standings', icon: Trophy },
  { key: 'moments', to: '/admin/moments', icon: Camera },
  { key: 'access', to: '/admin/users', icon: ShieldCheck },
] as const;

export function AdminOverviewPage() {
  const { t } = useTranslation(['student', 'common']);
  return (
    <main className="admin-overview">
      <header className="admin-overview__header">
        <div>
          <p className="sports-kicker">
            <LayoutDashboard /> {t('student:admin.eyebrow')}
          </p>
          <h1>{t('student:admin.title')}</h1>
          <p>{t('student:admin.description')}</p>
        </div>
        <span className="demo-chip">{t('common:demo.data')}</span>
      </header>
      <section className="admin-overview__actions" aria-label={t('student:admin.quickActions')}>
        <Link to="/admin/results">
          <ClipboardCheck aria-hidden="true" />
          <span>
            <strong>{t('student:results.title')}</strong>
            <small>{t('student:results.quickAction')}</small>
          </span>
          <ChevronRight aria-hidden="true" />
        </Link>
        <Link to="/admin/competitions">
          <CalendarCog aria-hidden="true" />
          <span>
            <strong>{t('student:phase2.management')}</strong>
            <small>{t('student:phase2.manageFixtures')}</small>
          </span>
          <ChevronRight aria-hidden="true" />
        </Link>
        {actions.map(({ key, to, icon: Icon }) => (
          <Link key={key} to={to}>
            <Icon aria-hidden="true" />
            <span>
              <strong>{t(`student:admin.actions.${key}.title`)}</strong>
              <small>{t(`student:admin.actions.${key}.description`)}</small>
            </span>
            <ChevronRight aria-hidden="true" />
          </Link>
        ))}
      </section>
      <div className="admin-overview__note">
        <ShieldCheck aria-hidden="true" />
        <div>
          <strong>{t('student:admin.securityTitle')}</strong>
          <p>{t('student:admin.securityBody')}</p>
        </div>
      </div>
    </main>
  );
}
