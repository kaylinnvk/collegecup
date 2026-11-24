-- Development-only deterministic identities are created via Supabase local Auth tooling, not SQL.
insert into public.colleges (slug,name_en,name_zh,is_demo) values
('shaw','Shaw','逸夫书院',true),('diligentia','Diligentia','学勤书院',true),('muse','Muse','思廷书院',true),('harmonia','Harmonia','祥波书院',true),('ling','Ling','道扬书院',true),('minerva','Minerva','厚含书院',true),('duan-family','Duan Family','永平书院',true),('eighth','Eighth','第八书院',true)
on conflict (slug) do nothing;
insert into public.seasons (name,starts_at,ends_at,is_active,is_demo) values ('Demo 2026','2026-09-01T00:00:00+08','2027-06-30T23:59:59+08',true,true) on conflict (name) do nothing;
