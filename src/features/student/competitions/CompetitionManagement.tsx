import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { Button, Card, DataTable, Input } from '@/components/ui';
import { repositories } from '@/data/adapters';
import {
  publicationStatus,
  type CatalogSport,
  type CompetitionEdition,
  type CompetitionSeason,
  type CompetitionSeries,
  type SportSlotInput,
} from '@/data/contracts/sports';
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

type SlotDraft = SportSlotInput & { localKey: string };

function EditionEditor({
  edition,
  seasons,
  series,
  sports,
  onClose,
}: {
  edition: CompetitionEdition | null;
  seasons: CompetitionSeason[];
  series: CompetitionSeries[];
  sports: CatalogSport[];
  onClose: () => void;
}) {
  const { t, label } = useSportsCopy();
  const [seasonId, setSeason] = useState(
    edition?.seasonId ?? seasons.find((item) => item.isActive)?.id ?? '',
  );
  const [seriesId, setSeries] = useState(edition?.seriesId ?? '');
  const [slots, setSlots] = useState<SlotDraft[]>(
    () =>
      edition?.sportSlots.map((slot) => ({
        localKey: slot.id,
        id: slot.id,
        sportId: slot.sport.id,
        divisionKey: slot.divisionKey,
        divisionName: slot.divisionName,
      })) ?? [],
  );
  const frozen = Boolean(edition && edition.status !== 'draft');
  const selectedSeason = seasons.find(({ id }) => id === seasonId);
  const validSeries = series.filter((item) => selectedSeason?.isDemo === item.isDemo);
  const validSports = sports.filter((item) => selectedSeason?.isDemo === item.isDemo);
  const mutation = useSportsMutation(onClose);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fields = {
      title: bilingualValue(form, 'title'),
      description: bilingualValue(form, 'description'),
      startsAt: campusInstant(textValue(form, 'startsAt'), edition?.startsAt),
      endsAt: campusInstant(textValue(form, 'endsAt'), edition?.endsAt),
      sportSlots: slots.map(({ id, localKey, sportId, divisionKey }) => {
        const divisionName = bilingualValue(form, localKey);
        return {
          ...(id && { id }),
          sportId,
          divisionKey,
          divisionName: divisionName.en || divisionName.zh ? divisionName : null,
        };
      }),
    };
    if (edition) {
      const input = { ...versions(edition), ...fields };
      mutation.mutate(() => repositories.admin.updateCompetition(input));
    } else {
      const input = {
        ...fields,
        requestId: saveRequest(),
        seasonId,
        seriesId,
        editionKey: textValue(form, 'editionKey'),
      };
      mutation.mutate(() => repositories.admin.createCompetition(input));
    }
  }
  return (
    <Card>
      <h2>{t(edition ? 'editEdition' : 'newEdition')}</h2>
      <form className="mt-4 grid gap-4" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Choice
            label={t('season')}
            options={seasons.map((item) => ({ value: item.id, label: item.name }))}
            value={seasonId}
            disabled={Boolean(edition)}
            onChange={(id) => {
              setSeason(id);
              setSeries('');
              setSlots([]);
            }}
          />
          <Choice
            label={t('series')}
            options={validSeries.map((item) => ({ value: item.id, label: label(item.title) }))}
            value={seriesId}
            disabled={Boolean(edition)}
            onChange={setSeries}
          />
        </div>
        {!edition && (
          <TextField name="editionKey" label={t('editionKey')} required maxLength={60} />
        )}
        <BilingualFields name="title" label={t('title')} value={edition?.title} required />
        <BilingualFields
          name="description"
          label={t('description')}
          value={edition?.description}
          multiline
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            name="startsAt"
            label={t('startsAt')}
            type="datetime-local"
            value={campusInput(edition?.startsAt)}
          />
          <TextField
            name="endsAt"
            label={t('endsAt')}
            type="datetime-local"
            value={campusInput(edition?.endsAt)}
          />
        </div>
        <fieldset className="grid min-w-0 gap-3">
          <legend>{t('slots')}</legend>
          <div className="grid gap-3">
            {slots.map((slot, index) => (
              <div className="grid min-w-0 gap-3 rounded-md border p-3" key={slot.localKey}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Choice
                    label={t('slotSport', { index: index + 1 })}
                    value={slot.sportId}
                    disabled={frozen}
                    options={validSports
                      .filter((item) => item.isActive || item.id === slot.sportId)
                      .map((item) => ({ value: item.id, label: label(item.name) }))}
                    onChange={(sportId) =>
                      setSlots((items) =>
                        items.map((item) =>
                          item.localKey === slot.localKey ? { ...item, sportId } : item,
                        ),
                      )
                    }
                  />
                  <label className="grid min-w-0 gap-2">
                    {t('divisionKey')}
                    <Input
                      value={slot.divisionKey}
                      required
                      disabled={frozen}
                      maxLength={60}
                      onChange={(event) => {
                        const divisionKey = event.target.value;
                        setSlots((items) =>
                          items.map((item) =>
                            item.localKey === slot.localKey ? { ...item, divisionKey } : item,
                          ),
                        );
                      }}
                    />
                  </label>
                </div>
                <BilingualFields
                  name={slot.localKey}
                  label={t('divisionName')}
                  value={slot.divisionName ?? undefined}
                />
                {!frozen && (
                  <div>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() =>
                        setSlots((items) => items.filter((item) => item.localKey !== slot.localKey))
                      }
                    >
                      {t('removeSlot')}
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
          {!frozen && (
            <div>
              <Button
                type="button"
                variant="secondary"
                disabled={!validSports.some((item) => item.isActive) || slots.length >= 30}
                onClick={() =>
                  setSlots((items) => [
                    ...items,
                    {
                      localKey: saveRequest(),
                      sportId: validSports.find((item) => item.isActive)?.id ?? '',
                      divisionKey: 'open',
                      divisionName: null,
                    },
                  ])
                }
              >
                {t('addSlot')}
              </Button>
            </div>
          )}
        </fieldset>
        {mutation.isError && <AccountError error={mutation.error} />}
        <div className="flex flex-wrap gap-3">
          <Button loading={mutation.isPending} type="submit" disabled={!seasonId || !seriesId}>
            {t('saveEdition')}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            {t('dismiss')}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function CompetitionManagementPage() {
  const { t, label } = useSportsCopy();
  const key = useAdminSports();
  const [filterSeason, setSeason] = useState('');
  const [filterStatus, setStatus] = useState('');
  const [editor, setEditor] = useState<CompetitionEdition | null>();
  const [action, setAction] = useState<ConfirmAction>();
  const query = useInfiniteQuery({
    queryKey: [...key, 'editions', filterSeason, filterStatus],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      repositories.sports.listCompetitions({
        scope: 'admin',
        seasonId: filterSeason || undefined,
        status: publicationStatus.safeParse(filterStatus).data,
        cursor: pageParam,
      }),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const reference = useQuery({
    queryKey: [...key, 'edition-reference'],
    queryFn: async ({ signal }) => {
      const [seasons, series, sports] = await Promise.all([
        repositories.sports.listSeasons(),
        collectOptions(
          (cursor) =>
            repositories.sports.listCompetitionSeries({ scope: 'admin', limit: 100, cursor }),
          signal,
        ),
        collectOptions(
          (cursor) => repositories.sports.listSports({ scope: 'admin', limit: 100, cursor }),
          signal,
        ),
      ]);
      return { seasons, series, sports };
    },
  });
  const rows = query.data?.pages.flatMap((page) => page.items) ?? [];
  function confirm(row: CompetitionEdition) {
    const archive = row.status === 'published';
    setAction({
      label: t(archive ? 'archiveEdition' : 'publishEdition'),
      reason: archive,
      destructive: archive,
      run: (reason, _schedule, requestId) =>
        archive
          ? repositories.admin.archiveCompetition({ ...versions(row), requestId, reason })
          : repositories.admin.publishCompetition({ ...versions(row), requestId }),
    });
  }
  return (
    <PageContainer>
      <SectionHeading title={t('management')} />
      <div className="grid grid-cols-1 gap-4 [&_.data-table]:min-w-xl">
        <nav className="flex flex-wrap gap-4">
          <Link className="text-link" to="/admin">
            {t('backAdmin')}
          </Link>
          <Link className="text-link" to="/admin/catalog">
            {t('catalog')}
          </Link>
          <Link className="text-link" to="/admin/matches">
            {t('manageFixtures')}
          </Link>
          <Link className="text-link" to="/competitions">
            {t('publicCompetitions')}
          </Link>
        </nav>
        <SportsQueryState
          pending={reference.isPending}
          error={reference.error}
          retry={() => void reference.refetch()}
        >
          {reference.data && (
            <div className="grid items-end gap-3 sm:grid-cols-3">
              <Choice
                label={t('season')}
                value={filterSeason}
                onChange={setSeason}
                options={[
                  { value: '', label: t('allSeasons') },
                  ...reference.data.seasons.map((s) => ({ value: s.id, label: s.name })),
                ]}
              />
              <Choice
                label={t('editionStatus')}
                value={filterStatus}
                onChange={setStatus}
                options={[
                  { value: '', label: t('allStatuses') },
                  ...publicationStatus.options.map((value) => ({
                    value,
                    label: t('status.' + value),
                  })),
                ]}
              />
              <Button onClick={() => setEditor(null)}>{t('newEdition')}</Button>
            </div>
          )}
        </SportsQueryState>
        {editor !== undefined && reference.data && (
          <EditionEditor
            key={editor?.id ?? 'new'}
            edition={editor}
            {...reference.data}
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
            headers={[t('title'), t('season'), t('editionStatus'), t('slots'), t('actions')]}
            rows={rows.map((row) => [
              <span key="title">
                {label(row.title)}
                {row.isDemo && <small> · {t('demo')}</small>}
              </span>,
              reference.data?.seasons.find(({ id }) => id === row.seasonId)?.name ?? '—',
              <SportsStatus key="status" value={row.status} />,
              row.sportSlots.length,
              <div className="flex flex-wrap gap-2" key="actions">
                <Link className="text-link" to={'/admin/matches?competition=' + row.id}>
                  {t('fixtures')}
                </Link>
                {row.status !== 'archived' && (
                  <>
                    <Button
                      variant="secondary"
                      disabled={!reference.data}
                      onClick={() => setEditor(row)}
                    >
                      {t('edit')}
                    </Button>
                    <Button variant="secondary" onClick={() => confirm(row)}>
                      {t(row.status === 'draft' ? 'publish' : 'archive')}
                    </Button>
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
      </div>
      {action && <SportsConfirmation action={action} onClose={() => setAction(undefined)} />}
    </PageContainer>
  );
}
