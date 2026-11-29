import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { Button, Card, Checkbox, DataTable } from '@/components/ui';
import { repositories } from '@/data/adapters';
import type { CatalogSport, CompetitionSeason, CompetitionSeries } from '@/data/contracts/sports';
import { AccountError } from '../pages/AccountPages';
import { BilingualFields, Choice, PageMore, SportsQueryState, TextField } from './CompetitionUi';
import {
  bilingualValue,
  saveRequest,
  textValue,
  useAdminSports,
  useSportsCopy,
  useSportsMutation,
  versions,
} from './sportsUi';

type CatalogEdit =
  | { kind: 'sport'; row?: CatalogSport & { version?: number } }
  | { kind: 'series'; row?: CompetitionSeries & { version?: number } };

function CatalogEditor({
  edit,
  seasons,
  onClose,
}: {
  edit: CatalogEdit;
  seasons: CompetitionSeason[];
  onClose: () => void;
}) {
  const { t } = useSportsCopy();
  const [seasonId, setSeasonId] = useState(seasons.find((season) => season.isActive)?.id ?? '');
  const mutation = useSportsMutation(onClose);
  const sport = edit.kind === 'sport' ? edit.row : undefined;
  const series = edit.kind === 'series' ? edit.row : undefined;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = bilingualValue(form, 'title');
    const create = { seasonId, slug: textValue(form, 'slug'), requestId: saveRequest() };
    if (edit.kind === 'sport') {
      const fields = {
        name: title,
        description: bilingualValue(form, 'description'),
        displayOrder: Number(textValue(form, 'order')),
        isActive: form.has('active'),
      };
      if (sport)
        mutation.mutate(() => repositories.admin.updateSport({ ...versions(sport), ...fields }));
      else mutation.mutate(() => repositories.admin.createSport({ ...create, ...fields }));
    } else if (series)
      mutation.mutate(() =>
        repositories.admin.updateCompetitionSeries({ ...versions(series), title }),
      );
    else mutation.mutate(() => repositories.admin.createCompetitionSeries({ ...create, title }));
  }
  return (
    <Card>
      <h2>
        {t(
          edit.kind === 'sport'
            ? sport
              ? 'editSport'
              : 'newSport'
            : series
              ? 'editSeries'
              : 'newSeries',
        )}
      </h2>
      <form className="mt-4 grid gap-4" onSubmit={submit}>
        {!edit.row && (
          <>
            <Choice
              label={t('sourceSeason')}
              value={seasonId}
              onChange={setSeasonId}
              options={seasons.map((season) => ({ value: season.id, label: season.name }))}
            />
            <TextField name="slug" label={t('slug')} required maxLength={60} />
          </>
        )}
        <BilingualFields
          label={t('title')}
          name="title"
          value={sport?.name ?? series?.title}
          required
        />
        {edit.kind === 'sport' && (
          <>
            <BilingualFields
              label={t('description')}
              name="description"
              value={sport?.description}
              multiline
            />
            <TextField
              label={t('displayOrder')}
              name="order"
              type="number"
              value={sport?.displayOrder ?? 0}
              required
            />
            <Checkbox
              label={t('activeSport')}
              name="active"
              defaultChecked={sport?.isActive ?? true}
            />
          </>
        )}
        {mutation.isError && <AccountError error={mutation.error} />}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" loading={mutation.isPending} disabled={!edit.row && !seasonId}>
            {t('saveCatalog')}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            {t('dismiss')}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function CatalogManagementPage() {
  const { t, label } = useSportsCopy();
  const key = useAdminSports();
  const [editor, setEditor] = useState<CatalogEdit>();
  const seasons = useQuery({
    queryKey: [...key, 'seasons'],
    queryFn: repositories.sports.listSeasons,
  });
  const sports = useInfiniteQuery({
    queryKey: [...key, 'sports'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      repositories.sports.listSports({ scope: 'admin', cursor: pageParam }),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const series = useInfiniteQuery({
    queryKey: [...key, 'series'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      repositories.sports.listCompetitionSeries({ scope: 'admin', cursor: pageParam }),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const sportRows = sports.data?.pages.flatMap((page) => page.items) ?? [];
  const seriesRows = series.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <PageContainer>
      <SectionHeading title={t('catalog')} />
      <div className="grid grid-cols-1 gap-4 [&_.data-table]:min-w-xl">
        <Link className="text-link" to="/admin/competitions">
          {t('management')}
        </Link>
        <SportsQueryState
          pending={seasons.isPending}
          error={seasons.error}
          retry={() => void seasons.refetch()}
        >
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => setEditor({ kind: 'sport' })}>{t('newSport')}</Button>
            <Button onClick={() => setEditor({ kind: 'series' })}>{t('newSeries')}</Button>
          </div>
          {editor && seasons.data && (
            <CatalogEditor
              key={editor.row?.id ?? editor.kind}
              edit={editor}
              seasons={seasons.data}
              onClose={() => setEditor(undefined)}
            />
          )}
        </SportsQueryState>
        <h2>{t('sports')}</h2>
        <SportsQueryState
          pending={sports.isPending}
          error={sports.error}
          empty={!sportRows.length}
          retry={() => void sports.refetch()}
        >
          <DataTable
            headers={[t('title'), t('slug'), t('activeSport'), t('actions')]}
            rows={sportRows.map((row) => [
              label(row.name),
              row.slug,
              t(row.isActive ? 'activeSport' : 'inactiveSport'),
              <Button
                key="edit"
                variant="secondary"
                onClick={() => setEditor({ kind: 'sport', row })}
              >
                {t('edit')}
              </Button>,
            ])}
          />
          <PageMore
            more={sports.hasNextPage}
            busy={sports.isFetchingNextPage}
            load={() => void sports.fetchNextPage()}
          />
        </SportsQueryState>
        <h2>{t('series')}</h2>
        <SportsQueryState
          pending={series.isPending}
          error={series.error}
          empty={!seriesRows.length}
          retry={() => void series.refetch()}
        >
          <DataTable
            headers={[t('title'), t('slug'), t('actions')]}
            rows={seriesRows.map((row) => [
              label(row.title),
              row.slug,
              <Button
                key="edit"
                variant="secondary"
                onClick={() => setEditor({ kind: 'series', row })}
              >
                {t('edit')}
              </Button>,
            ])}
          />
          <PageMore
            more={series.hasNextPage}
            busy={series.isFetchingNextPage}
            load={() => void series.fetchNextPage()}
          />
        </SportsQueryState>
      </div>
    </PageContainer>
  );
}
