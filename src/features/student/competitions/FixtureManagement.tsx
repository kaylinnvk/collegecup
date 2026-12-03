import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { Button, Card, DataTable } from '@/components/ui';
import { repositories } from '@/data/adapters';
import {
  allowedFixtureTransitions,
  type CompetitionEdition,
  type Fixture,
} from '@/data/contracts/sports';
import type { College } from '@/types/domain';
import { AccountError } from '../pages/AccountPages';
import {
  BilingualFields,
  Choice,
  PageMore,
  SportsConfirmation,
  SportsQueryState,
  SportsStatus,
  TextField,
  type ConfirmAction,
} from './CompetitionUi';
import {
  bilingualValue,
  campusInput,
  campusInstant,
  collectOptions,
  saveRequest,
  textValue,
  useAdminSports,
  useSportsCopy,
  useSportsMutation,
  versions,
} from './sportsUi';

function fixtureFields(row: Fixture) {
  return {
    competitionSportId: row.competitionSportId,
    homeCollegeId: row.homeCollege.id,
    awayCollegeId: row.awayCollege.id,
    scheduledAt: row.scheduledAt,
    venue: row.venue,
  };
}
function FixtureEditor({
  edition,
  row,
  colleges,
  onClose,
}: {
  edition: CompetitionEdition;
  row: Fixture | null;
  colleges: College[];
  onClose: () => void;
}) {
  const { t, label } = useSportsCopy();
  const [slot, setSlot] = useState(row?.competitionSportId ?? edition.sportSlots[0]?.id ?? '');
  const [home, setHome] = useState(row?.homeCollege.id ?? '');
  const [away, setAway] = useState(row?.awayCollege.id ?? '');
  const fixedParticipants = row?.status === 'completed' || row?.status === 'cancelled';
  const fixedTime = Boolean(row && row.status !== 'scheduled');
  const mutation = useSportsMutation(onClose);
  const options = colleges
    .filter((college) => college.isDemo === edition.isDemo)
    .map(({ id, nameEn, nameZh }) => ({ value: id, label: label({ en: nameEn, zh: nameZh }) }));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const venue = bilingualValue(form, 'venue');
    const fields = {
      competitionSportId: slot,
      homeCollegeId: home,
      awayCollegeId: away,
      scheduledAt: fixedTime
        ? (row?.scheduledAt ?? null)
        : campusInstant(textValue(form, 'scheduledAt'), row?.scheduledAt),
      venue: venue.en || venue.zh ? venue : null,
    };
    if (row) {
      const input = { ...versions(row), ...fields, reason: textValue(form, 'reason') || undefined };
      mutation.mutate(() => repositories.admin.updateMatch(input));
    } else {
      const input = {
        ...fields,
        competitionId: edition.id,
        fixtureKey: textValue(form, 'fixtureKey'),
        requestId: saveRequest(),
      };
      mutation.mutate(() => repositories.admin.createMatch(input));
    }
  }
  return (
    <Card>
      <h2>{t(row ? 'editFixture' : 'newFixture')}</h2>
      <form className="mt-4 grid gap-4" onSubmit={submit}>
        {!row && <TextField name="fixtureKey" label={t('fixtureKey')} required maxLength={60} />}
        <Choice
          label={t('fixtureSlot')}
          value={slot}
          onChange={setSlot}
          disabled={fixedParticipants}
          options={edition.sportSlots.map((item) => ({
            value: item.id,
            label:
              label(item.sport.name) +
              ' · ' +
              (item.divisionName ? label(item.divisionName) : item.divisionKey),
          }))}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Choice
            label={t('homeCollege')}
            options={options.filter((item) => item.value !== away)}
            value={home}
            onChange={setHome}
            disabled={fixedParticipants}
          />
          <Choice
            label={t('awayCollege')}
            options={options.filter((item) => item.value !== home)}
            value={away}
            onChange={setAway}
            disabled={fixedParticipants}
          />
        </div>
        <TextField
          name="scheduledAt"
          label={t('scheduledAt')}
          value={campusInput(row?.scheduledAt)}
          type="datetime-local"
          disabled={fixedTime}
        />
        <BilingualFields name="venue" label={t('venue')} value={row?.venue ?? undefined} />
        {row?.visibility === 'published' && !fixedTime && (
          <TextField name="reason" label={t('rescheduleReason')} maxLength={300} />
        )}
        {mutation.isError && <AccountError error={mutation.error} />}
        <div className="flex flex-wrap gap-3">
          <Button
            type="submit"
            loading={mutation.isPending}
            disabled={!slot || !home || !away || home === away}
          >
            {t('saveFixture')}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            {t('dismiss')}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function FixtureManagementPage() {
  const { t, label, date } = useSportsCopy();
  const key = useAdminSports();
  const [params, setParams] = useSearchParams();
  const editionId = params.get('competition') ?? '';
  const [editor, setEditor] = useState<Fixture | null>();
  const [action, setAction] = useState<ConfirmAction>();
  const catalog = useQuery({
    queryKey: [...key, 'fixture-editions'],
    queryFn: ({ signal }) =>
      collectOptions(
        (cursor) => repositories.sports.listCompetitions({ scope: 'admin', limit: 100, cursor }),
        signal,
      ),
  });
  const edition = useQuery({
    queryKey: [...key, 'edition', editionId],
    enabled: Boolean(editionId),
    queryFn: () => repositories.sports.getCompetition({ id: editionId, scope: 'admin' }),
  });
  const colleges = useQuery({
    queryKey: ['colleges', 'directory'],
    queryFn: repositories.profile.listColleges,
  });
  const query = useInfiniteQuery({
    queryKey: [...key, 'fixtures', editionId],
    initialPageParam: undefined as string | undefined,
    enabled: Boolean(editionId),
    queryFn: ({ pageParam }) =>
      repositories.sports.listMatches({
        scope: 'admin',
        competitionId: editionId,
        cursor: pageParam,
      }),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const rows = query.data?.pages.flatMap((page) => page.items) ?? [];
  const selectOptions = catalog.data ?? [];
  const available = edition.data && edition.data.status !== 'archived';

  function visibility(row: Fixture, next: 'published' | 'archived') {
    setAction({
      label: t(next === 'published' ? 'publishFixture' : 'archiveFixture'),
      reason: next === 'archived',
      destructive: next === 'archived',
      run: (reason, _schedule, requestId) =>
        repositories.admin.updateMatch({
          ...versions(row),
          ...fixtureFields(row),
          requestId,
          visibility: next,
          reason: reason || undefined,
        }),
    });
  }
  function status(row: Fixture, next: Fixture['status']) {
    const schedule = row.status === 'postponed' && next === 'scheduled';
    setAction({
      label: t('transition.' + next),
      schedule,
      destructive: next === 'cancelled',
      reason:
        next === 'cancelled' ||
        next === 'postponed' ||
        (next === 'completed' && row.status === 'scheduled') ||
        (schedule && row.visibility === 'published'),
      run: (reason, schedule, requestId) =>
        repositories.admin.updateMatchStatus({
          ...versions(row),
          requestId,
          status: next,
          reason: reason || undefined,
          scheduledAt: schedule ?? undefined,
        }),
    });
  }
  return (
    <PageContainer>
      <SectionHeading title={t('manageFixtures')} />
      <div className="grid grid-cols-1 gap-4 [&_.data-table]:min-w-2xl">
        <Link className="text-link" to="/admin/competitions">
          {t('management')}
        </Link>
        <SportsQueryState
          pending={catalog.isPending}
          error={catalog.error}
          retry={() => void catalog.refetch()}
        >
          <Choice
            label={t('edition')}
            value={editionId}
            options={[
              ...selectOptions.map((item) => ({ value: item.id, label: label(item.title) })),
              ...(edition.data && !selectOptions.some(({ id }) => id === edition.data?.id)
                ? [{ value: edition.data.id, label: label(edition.data.title) }]
                : []),
            ]}
            onChange={(value) => {
              setEditor(undefined);
              setParams({ competition: value });
            }}
          />
        </SportsQueryState>
        {!editionId && <p>{t('chooseEdition')}</p>}
        {editionId && (
          <SportsQueryState
            pending={edition.isPending || colleges.isPending}
            error={edition.error ?? colleges.error}
            empty={!edition.data}
            retry={() => {
              void edition.refetch();
              void colleges.refetch();
            }}
          >
            {available && (
              <div>
                <Button disabled={!edition.data?.sportSlots.length} onClick={() => setEditor(null)}>
                  {t('newFixture')}
                </Button>
              </div>
            )}
            {available && editor !== undefined && edition.data && colleges.data && (
              <FixtureEditor
                key={editor?.id ?? 'new'}
                row={editor}
                edition={edition.data}
                colleges={colleges.data}
                onClose={() => setEditor(undefined)}
              />
            )}
            <SportsQueryState
              pending={query.isPending}
              error={query.error}
              empty={!rows.length}
              retry={() => void query.refetch()}
            >
              <DataTable
                headers={[
                  t('fixtureKey'),
                  t('participants'),
                  t('scheduledAt'),
                  t('fixtureStatus'),
                  t('actions'),
                ]}
                rows={rows.map((row) => [
                  row.fixtureKey,
                  label(row.homeCollege.name) + ' / ' + label(row.awayCollege.name),
                  date(row.scheduledAt),
                  <div className="flex flex-wrap gap-2" key="status">
                    <SportsStatus value={row.status} />
                    <SportsStatus value={row.visibility} />
                  </div>,
                  <div className="flex flex-wrap gap-2" key="actions">
                    <Link className="text-link" to={'/admin/results/' + row.id}>
                      {t('manageResult')}
                    </Link>
                    {available && row.visibility !== 'archived' && (
                      <>
                        <Button variant="secondary" onClick={() => setEditor(row)}>
                          {t('edit')}
                        </Button>
                        {row.visibility === 'draft' && edition.data?.status === 'published' && (
                          <Button variant="secondary" onClick={() => visibility(row, 'published')}>
                            {t('publish')}
                          </Button>
                        )}
                        {row.visibility === 'published' && row.status === 'cancelled' && (
                          <Button variant="secondary" onClick={() => visibility(row, 'archived')}>
                            {t('archive')}
                          </Button>
                        )}
                        {allowedFixtureTransitions(row.status).map((next) => (
                          <Button key={next} variant="secondary" onClick={() => status(row, next)}>
                            {t('transition.' + next)}
                          </Button>
                        ))}
                      </>
                    )}
                  </div>,
                ])}
              />
              <PageMore
                more={query.hasNextPage}
                busy={query.isFetchingNextPage}
                load={() => void query.fetchNextPage()}
              />
            </SportsQueryState>
          </SportsQueryState>
        )}
      </div>
      {action && <SportsConfirmation action={action} onClose={() => setAction(undefined)} />}
    </PageContainer>
  );
}
