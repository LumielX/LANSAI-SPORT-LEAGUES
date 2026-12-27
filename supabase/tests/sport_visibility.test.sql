select * from no_plan();
insert into public.admins (email, role) values ('visibility-test@yorsor.ac.th', 'admin');
select pg_temp.as_anon();
select isnt_empty('select show_futsal, show_basketball from public.settings', 'public can read switches');
select throws_ok('update public.settings set show_futsal = false where id = 1', '42501', null, 'anon cannot hide sports');

select pg_temp.as_user('visibility-test@yorsor.ac.th');
select lives_ok('update public.settings set show_played = not show_played where id = 1', 'admin retains played switch');
select throws_ok('update public.settings set show_futsal = false where id = 1', 'P0001', 'forbidden', 'admin cannot hide futsal');
select throws_ok('update public.settings set show_basketball = false, show_played = true where id = 1', 'P0001', 'forbidden', 'admin cannot bundle sport changes');

select pg_temp.as_service();
create temporary table before_versions as
  select division_id, version from public.division_versions join public.seasons on seasons.id = season_id where is_current;
grant select on before_versions to authenticated;
select pg_temp.as_user('narawit_lue2@yorsor.ac.th');
update public.settings set show_futsal = true, show_basketball = true where id = 1;
update public.settings set show_futsal = false where id = 1;
select results_eq('select show_futsal, show_basketball from public.settings', 'values (false, true)', 'hide only futsal');
select is((select count(*)::int from public.division_versions v join public.seasons s on s.id = v.season_id
  join before_versions b using (division_id) where s.is_current and v.version = b.version + 2), 5, 'all divisions notified');
select is((select count(*)::int from public.divisions), 5, 'super admin still sees every division');
select pg_temp.as_anon();
select is((select count(*)::int from public.divisions), 3, 'only basketball visible to viewers');
select is_empty($$select * from public.points_rules where division_id = 'futsal-lower'$$, 'hidden rules not public');
select pg_temp.as_user('visibility-test@yorsor.ac.th');
select is((select count(*)::int from public.divisions), 3, 'only basketball visible to admin');
select is_empty($$update public.points_rules set win = 7 where division_id = 'futsal-lower' returning win$$, 'admin cannot edit hidden rules');
select throws_ok($$insert into public.teams (season_id, division_id, name, color, logo_path)
  values ((select id from public.seasons where is_current), 'futsal-lower', 'hidden test', '#103D7A', 'test.webp')$$,
  '42501', null, 'admin cannot add team from a stale form');
select pg_temp.as_user('narawit_lue2@yorsor.ac.th');
update public.settings set show_basketball = false where id = 1;
select results_eq('select show_futsal, show_basketball from public.settings', 'values (false, false)', 'hide both');
select pg_temp.as_anon();
select is_empty('select * from public.divisions', 'no sports shown');
select pg_temp.as_user('narawit_lue2@yorsor.ac.th');
update public.settings set show_futsal = true where id = 1;
select results_eq('select show_futsal, show_basketball from public.settings', 'values (true, false)', 'restore futsal alone');
select pg_temp.as_user('visibility-test@yorsor.ac.th');
select is((select count(*)::int from public.divisions), 2, 'only futsal visible to admin');
select pg_temp.as_service();
select * from finish();
