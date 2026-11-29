import {
  supabaseCompetitionCommands,
  supabaseCompetitionReads,
} from '@/data/adapters/supabaseSports';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/data/adapters/supabase', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/data/adapters/supabase')>();
  return { ...original, getSupabaseClient: () => ({ rpc }) };
});

afterEach(() => rpc.mockReset());

it('maps published data and sends an explicit public scope even with a session', async () => {
  rpc.mockResolvedValueOnce({
    data: {
      items: [
        {
          id: 'sport-id',
          slug: 'demo-volleyball',
          name: { en: 'Volleyball', zh: '排球' },
          description: { en: '', zh: '' },
          isActive: true,
          displayOrder: 1,
          isDemo: true,
          createdAt: '2026-11-29T00:00:00+00:00',
          updatedAt: '2026-11-29T00:00:00+00:00',
        },
      ],
      nextCursor: null,
    },
    error: null,
  });
  const list = await supabaseCompetitionReads.listSports({ limit: 1 });
  expect(list.items[0]?.name.zh).toBe('排球');
  expect(rpc).toHaveBeenCalledWith('read_sports_data', {
    p_kind: 'sports',
    p_scope: 'public',
    p_filters: { limit: 1 },
  });
});

it('rejects invalid payloads before sending them and preserves server authorization errors', async () => {
  const input = { id: 'edition-id', expectedVersion: 2, requestId: crypto.randomUUID() };
  await expect(
    supabaseCompetitionCommands.publishCompetition({ ...input, isDemo: true } as typeof input),
  ).rejects.toThrow('VALIDATION_ERROR');
  expect(rpc).not.toHaveBeenCalled();
  rpc.mockResolvedValueOnce({ data: null, error: { code: 'PT403' }, status: 403 });
  await expect(supabaseCompetitionCommands.publishCompetition(input)).rejects.toThrow('FORBIDDEN');
  expect(rpc).toHaveBeenCalledWith('publish_competition', {
    p_request_id: input.requestId,
    p_input: { id: input.id, expectedVersion: input.expectedVersion },
  });
});
