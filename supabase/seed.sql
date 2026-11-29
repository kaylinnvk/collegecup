-- Development-only deterministic identities are created via Supabase local Auth tooling, not SQL.
insert into public.colleges (slug,name_en,name_zh,is_demo) values
('shaw','Shaw','逸夫书院',true),('diligentia','Diligentia','学勤书院',true),('muse','Muse','思廷书院',true),('harmonia','Harmonia','祥波书院',true),('ling','Ling','道扬书院',true),('minerva','Minerva','厚含书院',true),('duan-family','Duan Family','永平书院',true),('eighth','Eighth','第八书院',true)
on conflict (slug) do nothing;
insert into public.seasons (name,starts_at,ends_at,is_active,is_demo) values ('Demo 2026','2026-09-01T00:00:00+08','2027-06-30T23:59:59+08',true,true) on conflict (name) do nothing;

-- Synthetic local catalog. Existing college and season rows are unchanged.
insert into public.sports(slug,name_en,name_zh,display_order,is_demo) values
('demo-basketball','Basketball','篮球',10,true),
('demo-badminton','Badminton','羽毛球',20,true),
('demo-volleyball','Volleyball','排球',30,true)
on conflict (slug) do nothing;

insert into public.competition_series(slug,title_en,title_zh,is_demo) values
('demo-sports-festival','Demo Sports Festival','模拟体育节',true),
('demo-inter-college-cup','Demo Inter-College Cup','模拟书院联赛',true)
on conflict (slug) do nothing;
