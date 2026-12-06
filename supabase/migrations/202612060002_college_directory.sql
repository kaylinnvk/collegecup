-- Canonical college directory required by profile affiliation. Reuses the existing schema and
-- never overwrites a hosted row (including a row already referenced by a profile).
insert into public.colleges (slug, name_en, name_zh, is_demo) values
  ('shaw', 'Shaw', U&'\9001\592B\4E66\9662', false),
  ('diligentia', 'Diligentia', U&'\5B66\52E4\4E66\9662', false),
  ('muse', 'Muse', U&'\601D\5EF7\4E66\9662', false),
  ('harmonia', 'Harmonia', U&'\7965\6CE2\4E66\9662', false),
  ('ling', 'Ling', U&'\9053\626C\4E66\9662', false),
  ('minerva', 'Minerva', U&'\539A\542B\4E66\9662', false),
  ('duan-family', 'Duan Family', U&'\6C38\5E73\4E66\9662', false),
  ('eighth', 'Eighth', U&'\7B2C\516B\4E66\9662', false)
on conflict (slug) do nothing;
