import { useState, type CSSProperties, type ReactNode } from 'react';
import { Bell, ChevronRight, Filter, MoreHorizontal } from 'lucide-react';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { AnimatedNumber, MotionReveal, StaggerContainer } from '@/components/motion';
import {
  AnimatedScore,
  ImagePlaceholder,
  MagneticButton,
  PhotoGallery,
  SpotlightCard,
  TiltCard,
  type PhotoItem,
} from '@/components/motion/interactions';
import {
  AnnouncementCard,
  CollegeEmblem,
  CollegeIdentityCard,
  EventTimeline,
  ImpactCard,
  MatchCard,
  PointsBreakdown,
  StandingsTable,
} from '@/components/shared';
import {
  Badge,
  Button,
  ButtonLink,
  Checkbox,
  Combobox,
  DataTable,
  DatePicker,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  ListSelector,
  Pagination,
  Radio,
  RadioCard,
  RadioGroup,
  SearchField,
  SegmentedControl,
  Select,
  Skeleton,
  Spinner,
  StatusBadge,
  Switch,
  Tabs,
  Textarea,
  Toast,
  Tooltip,
} from '@/components/ui';
import { COLLEGES } from '@/constants/product';
import type { Ranking } from '@/types/domain';

const demoRankings: Ranking[] = COLLEGES.slice(0, 3).map((college, index) => ({
  college,
  rank: index + 1,
  achievementScore: null,
  participationScore: null,
  championshipScore: 180 - index * 22,
  isDemo: true,
}));
const demoPhotos: PhotoItem[] = [
  {
    id: 'sample-feature',
    category: 'SAMPLE MOMENT',
    title: 'COURT-SIDE ENERGY',
    caption: 'Mock content for the shared media component.',
  },
  {
    id: 'sample-support',
    category: 'SAMPLE MOMENT',
    title: 'TEAM HUDDLE',
    caption: 'Fallback media keeps layout stable.',
  },
  {
    id: 'sample-finish',
    category: 'SAMPLE MOMENT',
    title: 'THE FINISH LINE',
    caption: 'Use authorized photography in product views.',
  },
];
const collegeOptions = COLLEGES.slice(0, 3).map((college) => ({
  value: college.slug,
  label: college.nameEn,
  description: college.nameZh,
  leading: (
    <img
      className="control-college-logo"
      src={`/images/colleges/${college.slug === 'duan-family' ? 'duan' : college.slug}.png`}
      alt=""
    />
  ),
}));
const responsivePreviewWidths = {
  desktop: '1440px',
  tablet: '768px',
  mobile: '390px',
} as const;
type ResponsivePreview = keyof typeof responsivePreviewWidths;
function ShowcaseSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="ds-section">
      <header>
        <p className="sports-kicker">SHARED REFERENCE</p>
        <h2>{title}</h2>
        <p>{description}</p>
      </header>
      {children}
    </section>
  );
}
function CardNote({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="card">
      <h3>{title}</h3>
      <p>{children}</p>
    </article>
  );
}
function ControlGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="ds-control-group">
      <h3>{title}</h3>
      <div>{children}</div>
    </section>
  );
}
export function DesignSystemPage() {
  const [tab, setTab] = useState('overall');
  const [segment, setSegment] = useState('upcoming');
  const [listValue, setListValue] = useState<string | string[]>('shaw');
  const [date, setDate] = useState('2026-12-02');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState(true);
  const [responsivePreview, setResponsivePreview] = useState<ResponsivePreview>('desktop');
  return (
    <PageContainer className="design-system-page">
      <SectionHeading
        eyebrow="INTERNAL · MOCK DATA ONLY"
        title="Modern Championship system"
        description="Shared foundations and composable examples. Reuse these primitives before creating feature-local UI."
      />
      <ShowcaseSection
        title="1. Foundations"
        description="Use semantic tokens, 4/8px spacing, shared shadow tiers, and responsive containers rather than new one-off values."
      >
        <div className="ds-token-grid">
          {['Navy', 'Blue', 'Amber', 'Gold', 'Pale gold', 'Slate white'].map((name) => (
            <div
              key={name}
              className={`ds-swatch ds-swatch--${name.toLowerCase().replace(' ', '-')}`}
            >
              <span>{name}</span>
            </div>
          ))}
        </div>
        <div className="ds-note-grid">
          <CardNote title="Type">
            Kanit 900 Italic for display, Kanit 600–700 headings, Inter body/controls, Teko numeric
            displays.
          </CardNote>
          <CardNote title="Geometry">
            12 / 20 / 32 / 48px radii. Use 1px quiet and 2px strong borders.
          </CardNote>
          <CardNote title="Layers">
            Base 0 · raised 10 · navigation 30 · overlays 50. Never raise a component ad hoc.
          </CardNote>
        </div>
      </ShowcaseSection>
      <ShowcaseSection
        title="2. Typography"
        description="Calibrated for 100% browser zoom: display type carries competition, Inter stays readable at 16px, and Teko is reserved for numerical performance data."
      >
        <div className="ds-type-samples">
          <p className="ds-display">CHAMPIONSHIP</p>
          <p className="ds-heading">Section headline</p>
          <p className="ds-chinese-heading" lang="zh">
            书院杯，热血开赛
          </p>
          <p className="ds-locale-note" lang="zh">
            中文展示字使用 Noto Sans SC 900、竖直字形、更宽松的行高与自然字间距。
          </p>
          <p>
            Inter regular body copy stays upright and readable at 16px; controls retain a 44px
            minimum target.
          </p>
          <p className="ds-mixed-copy" lang="zh">
            College Cup 书院杯 uses Inter and Noto Sans SC together without changing either script’s
            role.
          </p>
          <p className="ds-score">086 PTS</p>
        </div>
      </ShowcaseSection>
      <ShowcaseSection
        title="3. Buttons and form controls"
        description="Shared controls use stable 44px targets, visible focus, and consistent input geometry."
      >
        <div className="ds-control-stack">
          <ControlGroup title="Buttons and actions">
            <div className="row wrap">
              <Button>Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button variant="accent">Accent</Button>
              <ButtonLink variant="header-action" to="/events">
                Full schedule
              </ButtonLink>
              <Button variant="icon" aria-label="More actions">
                <MoreHorizontal />
              </Button>
              <Button loading>Loading</Button>
              <Button disabled>Disabled</Button>
            </div>
          </ControlGroup>
          <ControlGroup title="Text inputs and search">
            <div className="ds-form-grid">
              <SearchField aria-label="Search events" placeholder="Search events" />
              <Input aria-label="Event title" placeholder="Event title" />
              <Textarea aria-label="Update details" placeholder="Describe the update" />
            </div>
          </ControlGroup>
          <ControlGroup title="Dropdowns and searchable selectors">
            <div className="ds-form-grid">
              <Select label="College" placeholder="Choose a college" options={collegeOptions} />
              <Combobox
                label="Search colleges"
                options={collegeOptions}
                placeholder="Choose a college"
              />
              <DatePicker label="Fixture date" value={date} onValueChange={setDate} />
            </div>
          </ControlGroup>
          <ControlGroup title="Single-selection and multi-selection lists">
            <div className="ds-form-grid">
              <ListSelector
                options={collegeOptions}
                value={listValue}
                onValueChange={setListValue}
              />
              <ListSelector
                options={collegeOptions}
                value={['shaw', 'muse']}
                onValueChange={() => undefined}
                multiple
              />
              <SegmentedControl
                ariaLabel="Fixture view"
                value={segment}
                onValueChange={setSegment}
                items={[
                  { value: 'upcoming', label: 'Upcoming' },
                  { value: 'live', label: 'Live' },
                  { value: 'completed', label: 'Completed' },
                ]}
              />
            </div>
          </ControlGroup>
          <ControlGroup title="Radio cards, checkboxes, and switches">
            <div className="ds-form-grid">
              <div className="ds-control-pair">
                <RadioCard
                  name="registration"
                  defaultChecked
                  title="Individual registration"
                  description="Register one student"
                />
                <RadioCard
                  name="registration"
                  title="Team registration"
                  description="Register a complete team"
                />
              </div>
              <RadioGroup label="Visibility">
                <Radio label="Public" name="visibility" defaultChecked />
                <Radio label="Internal" name="visibility" />
              </RadioGroup>
              <div className="ds-control-pair">
                <Checkbox label="Send announcement" defaultChecked />
                <Switch label="Live updates" defaultChecked />
              </div>
            </div>
          </ControlGroup>
        </div>
      </ShowcaseSection>
      <ShowcaseSection
        title="4. Feedback and component states"
        description="Use explicit status language and recoverable paths; loading and errors never block navigation."
      >
        <div className="ds-note-grid">
          <div className="card ds-feedback-loading">
            <div className="row wrap ds-feedback-loading__badges">
              <StatusBadge tone="success">Published</StatusBadge>
              <StatusBadge tone="warning">Draft</StatusBadge>
              <StatusBadge tone="error">Issue</StatusBadge>
              <StatusBadge tone="live">Live</StatusBadge>
              <StatusBadge tone="broadcast">Live broadcast</StatusBadge>
            </div>
            <div className="row wrap ds-feedback-loading__badges" lang="zh">
              <StatusBadge tone="success">已发布</StatusBadge>
              <StatusBadge tone="warning">草稿</StatusBadge>
              <StatusBadge tone="error">异常</StatusBadge>
              <StatusBadge tone="live">直播中</StatusBadge>
              <StatusBadge tone="broadcast">赛事直播</StatusBadge>
            </div>
            <div className="ds-feedback-loading__body" aria-label="Loading fixture summary">
              <div>
                <Skeleton className="skeleton-line skeleton-line--title" />
                <Skeleton className="skeleton-line skeleton-line--body" />
                <Skeleton className="skeleton-line skeleton-line--short" />
              </div>
              <div className="ds-feedback-loading__spinner">
                <Spinner label="Loading fixture summary" />
              </div>
            </div>
          </div>
          <EmptyState title="No fixtures yet" description="Upcoming matches will appear here." />
          <ErrorState
            title="Could not load standings"
            description="Retry or check the connection."
            action={<Button variant="secondary">Retry</Button>}
          />
        </div>
        {toast && <Toast onDismiss={() => setToast(false)}>Sample update saved</Toast>}
      </ShowcaseSection>
      <ShowcaseSection
        title="5. Navigation and selection"
        description="Use tabs for peer views, filters for result sets, and pagination only when content cannot remain concise."
      >
        <div className="row wrap">
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { value: 'overall', label: 'Overall' },
              { value: 'sports', label: 'Sports' },
              { value: 'community', label: 'Community' },
            ]}
          />
          <Button variant="secondary">
            <Filter /> Filter
          </Button>
          <Tooltip label="Notifications">
            <Button variant="icon" aria-label="Notifications">
              <Bell />
            </Button>
          </Tooltip>
        </div>
        <Pagination page={page} pages={3} onPageChange={setPage} />
      </ShowcaseSection>
      <ShowcaseSection
        title="6. Generic cards and containers"
        description="Cards use rounded physical geometry, reserved offset shadows, and readable stable content."
      >
        <StaggerContainer className="ds-note-grid ds-note-grid--showcase">
          <MotionReveal>
            <div className="card showcase-card">
              <StatusBadge tone="info" className="status-badge--compact">
                Featured
              </StatusBadge>
              <h3 className="showcase-card__title">Offset card</h3>
              <p className="showcase-card__description">Clear content with a focused hierarchy.</p>
            </div>
          </MotionReveal>
          <TiltCard>
            <div className="card showcase-card">
              <StatusBadge tone="info" className="status-badge--compact">
                Pointer optional
              </StatusBadge>
              <h3 className="showcase-card__title">Tilt card</h3>
              <p className="showcase-card__description">Clear content with a focused hierarchy.</p>
            </div>
          </TiltCard>
          <SpotlightCard>
            <div className="card showcase-card">
              <StatusBadge tone="info" className="status-badge--compact">
                Fine pointer
              </StatusBadge>
              <h3 className="showcase-card__title">Spotlight card</h3>
              <p className="showcase-card__description">Clear content with a focused hierarchy.</p>
            </div>
          </SpotlightCard>
        </StaggerContainer>
      </ShowcaseSection>
      <ShowcaseSection
        title="7. College Cup domain components"
        description="Demonstration data only. Shared presentation components take contracts as props; feature teams provide repositories and loading states."
      >
        <div className="ds-domain-grid">
          <div className="row wrap">
            <CollegeEmblem college={COLLEGES[0]!} appearance="plain" />
            <CollegeEmblem college={COLLEGES[1]!} appearance="plain" />
          </div>
          <CollegeIdentityCard college={COLLEGES[0]!} rank={1} points={180} />
          <MatchCard
            title="Basketball"
            sport="Basketball"
            status="live"
            home={{ name: COLLEGES[0]!.nameEn, logoSrc: '/images/colleges/shaw.png' }}
            away={{ name: COLLEGES[2]!.nameEn, logoSrc: '/images/colleges/muse.png' }}
            score="42–38"
            detail="08:20 remaining"
            venue="Campus Court"
          />
          <StandingsTable rankings={demoRankings} />
          <AnnouncementCard
            meta="Notice"
            title="Match-day guidance"
            body="Key information for today’s matches."
            action="View update"
          />
        </div>
      </ShowcaseSection>
      <ShowcaseSection
        title="8. Data displays"
        description="Use tabular alignment and label all sample numbers. Production standings must come from approved contracts."
      >
        <div className="ds-data-grid">
          <DataTable
            headers={['Rank', 'College', 'Points']}
            rows={demoRankings.map((ranking) => [
              ranking.rank ?? '—',
              <span className="data-table__college">
                <img
                  className="data-table__college-logo"
                  src={`/images/colleges/${ranking.college.slug === 'duan-family' ? 'duan' : ranking.college.slug}.png`}
                  alt=""
                />
                <span>
                  <strong>{ranking.college.nameEn}</strong>
                  <small>{ranking.college.nameZh}</small>
                </span>
              </span>,
              <>
                {ranking.championshipScore} <small>PTS</small>
              </>,
            ])}
            variant="sport"
            numericColumns={[2]}
            highlightFirst
            interactive
          />
          <div>
            <ImpactCard label="Impact score" value={12} unit="PTS" variant="featured" />
            <PointsBreakdown
              title="Points breakdown"
              items={[
                { label: 'Participation', points: 20 },
                { label: 'Placement', points: 40 },
                { label: 'Bonus', points: 10, tone: 'bonus' },
              ]}
            />
          </div>
        </div>
      </ShowcaseSection>
      <ShowcaseSection
        title="9. Image and media"
        description="The local neutral fallback reserves dimensions and replaces missing media; production records must provide authorization, credit, and alt text."
      >
        <div className="ds-media-grid">
          <ImagePlaceholder label="Sample authorized-sports-photo fallback" />
          <PhotoGallery items={demoPhotos} title="Sample media gallery" />
        </div>
      </ShowcaseSection>
      <ShowcaseSection
        title="10. Motion and interaction"
        description="Use limited, optional physical feedback. Prefer motion values and transforms; reduced motion preserves every action and state."
      >
        <div className="interaction-showcase__grid">
          <TiltCard>
            <div className="card">
              <Badge>3D tilt</Badge>
              <h3>Collectible behavior</h3>
              <AnimatedScore value={86} label="PTS" />
            </div>
          </TiltCard>
          <SpotlightCard>
            <div className="card">
              <Badge>Spotlight</Badge>
              <MagneticButton>
                <Button>Magnetic action</Button>
              </MagneticButton>
            </div>
          </SpotlightCard>
          <div className="card">
            <Badge>Counter</Badge>
            <strong className="display-number">
              <AnimatedNumber value={86} suffix=" pts" />
            </strong>
          </div>
        </div>
      </ShowcaseSection>
      <ShowcaseSection
        title="11. Responsive layout examples"
        description="These isolated previews use the same card, match, table, navigation, and action primitives at their actual container widths—not a scaled desktop mockup."
      >
        <div className="ds-responsive-layout">
          <div
            className="ds-responsive-layout__controls"
            role="group"
            aria-label="Responsive preview width"
          >
            {(Object.keys(responsivePreviewWidths) as ResponsivePreview[]).map((preview) => (
              <Button
                key={preview}
                variant={responsivePreview === preview ? 'accent' : 'ghost'}
                aria-pressed={responsivePreview === preview}
                onClick={() => setResponsivePreview(preview)}
              >
                {preview[0]!.toUpperCase() + preview.slice(1)}
                <small>{responsivePreviewWidths[preview]}</small>
              </Button>
            ))}
          </div>
          <p className="ds-responsive-layout__note">
            Container: {responsivePreviewWidths[responsivePreview]} · shared 24px / 20px / 16px
            gutters · 24px / 20px / 16px grid gaps
          </p>
          <div className="ds-responsive-preview__viewport">
            <section
              className="ds-responsive-preview"
              data-preview={responsivePreview}
              aria-label={`${responsivePreview} responsive layout preview`}
              style={
                {
                  '--responsive-preview-width': responsivePreviewWidths[responsivePreview],
                } as CSSProperties
              }
            >
              <header className="ds-responsive-preview__header">
                <div>
                  <span className="sports-kicker">DEMO DASHBOARD</span>
                  <h3>Championship overview</h3>
                </div>
                <nav className="ds-responsive-preview__nav" aria-label="Preview navigation">
                  <a href="#responsive-layouts">Standings</a>
                  <a href="#responsive-layouts">Fixtures</a>
                  <a href="#responsive-layouts">Moments</a>
                </nav>
                <div className="ds-responsive-preview__actions">
                  <Button variant="ghost">Filter</Button>
                  <Button>View schedule</Button>
                </div>
              </header>
              <div className="ds-responsive-preview__metrics">
                <ImpactCard label="College rank" value={1} unit="/ 8" />
                <ImpactCard label="Championship points" value={180} unit="PTS" variant="featured" />
                <ImpactCard label="Upcoming fixtures" value={4} unit="MATCHES" />
              </div>
              <div className="ds-responsive-preview__grid">
                <div className="ds-responsive-preview__match">
                  <MatchCard
                    title="Basketball"
                    sport="Basketball"
                    status="live"
                    home={{ name: 'Shaw', logoSrc: '/images/colleges/shaw.png' }}
                    away={{ name: 'Muse', logoSrc: '/images/colleges/muse.png' }}
                    score="42–38"
                    detail="08:20 remaining"
                    venue="Campus Court"
                  />
                </div>
                <aside className="ds-responsive-preview__sidebar">
                  <AnnouncementCard
                    meta="Sample update"
                    title="Registration closes Friday"
                    body="Keep supporting information beside primary match content until the layout needs to stack."
                    action="View details"
                  />
                </aside>
                <section
                  className="ds-responsive-preview__table"
                  aria-labelledby="responsive-table-title"
                >
                  <div className="ds-responsive-preview__table-heading">
                    <div>
                      <span className="sports-kicker">RESPONSIVE TABLE</span>
                      <h4 id="responsive-table-title">College standings</h4>
                    </div>
                    <span>
                      Horizontal scroll remains available when columns must stay comparable.
                    </span>
                  </div>
                  <StandingsTable rankings={demoRankings} />
                </section>
              </div>
            </section>
          </div>
        </div>
        <section className="ds-timeline-panel" aria-labelledby="schedule-timeline-title">
          <div>
            <span className="sports-kicker">SCHEDULE COMPONENT</span>
            <h3 id="schedule-timeline-title">Event timeline</h3>
            <p>
              Use the shared schedule component for completed, active, and upcoming sessions; it
              remains readable with longer bilingual copy.
            </p>
          </div>
          <EventTimeline
            items={[
              {
                time: '09:00',
                title: 'Check-in complete',
                detail: 'Teams have confirmed attendance at the Campus Court entrance.',
                state: 'completed',
              },
              {
                time: '10:00',
                title: 'Basketball semifinal',
                detail: 'Shaw College vs Muse College · Live score updates are manually published.',
                state: 'active',
              },
              {
                time: '12:00',
                title: 'Awards and closing',
                detail: '颁奖与闭幕安排将于赛事结果确认后公布。',
                state: 'upcoming',
              },
            ]}
          />
        </section>
      </ShowcaseSection>
      <Dialog
        open={open}
        title="Publish the latest standings?"
        description="The updated results will be visible to all students."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setOpen(false)}>Publish</Button>
          </>
        }
        onClose={() => setOpen(false)}
      />
      <Button className="ds-dialog-trigger" onClick={() => setOpen(true)}>
        Open dialog example <ChevronRight />
      </Button>
    </PageContainer>
  );
}
