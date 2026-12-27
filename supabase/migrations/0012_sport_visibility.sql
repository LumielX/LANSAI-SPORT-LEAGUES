-- Both switches are global. Existing settings triggers audit the change and
-- notify every division of the current season, including newly hidden ones.
alter table public.settings
  add column show_futsal boolean not null default true,
  add column show_basketball boolean not null default true;

-- Settings RLS still lets ordinary admins edit show_played only.
create function private.guard_sport_visibility() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if not public.is_super_admin() then
    raise exception using errcode = 'P0001', message = 'forbidden';
  end if;
  return new;
end $$;
revoke all on function private.guard_sport_visibility() from public, anon, authenticated;

create trigger guard_sport_visibility
before update of show_futsal, show_basketball on public.settings
for each row execute function private.guard_sport_visibility();

-- Use the same filtered catalogue for menus, direct reads and writes. Keep
-- division_versions available so open tabs also learn when a sport returns.
create policy "visible sports for viewers" on public.divisions as restrictive
for select to anon using (
  case sport when 'futsal' then (select show_futsal from public.settings where id = 1)
             when 'basketball' then (select show_basketball from public.settings where id = 1)
             else false end
);
create policy "visible sports for admins" on public.divisions as restrictive
for select to authenticated using (
  (select public.is_super_admin()) or
  case sport when 'futsal' then (select show_futsal from public.settings where id = 1)
             when 'basketball' then (select show_basketball from public.settings where id = 1)
             else false end
);

-- FOR ALL also applies the USING expression as WITH CHECK for new rows.
create policy "visible divisions" on public.teams as restrictive for all to anon, authenticated
  using (division_id in (select id from public.divisions));
create policy "visible divisions" on public.matches as restrictive for all to anon, authenticated
  using (division_id in (select id from public.divisions));
create policy "visible divisions" on public.groups as restrictive for all to anon, authenticated
  using (division_id in (select id from public.divisions));
create policy "visible divisions" on public.brackets as restrictive for all to anon, authenticated
  using (division_id in (select id from public.divisions));
create policy "visible divisions" on public.points_rules as restrictive for all to anon, authenticated
  using (division_id in (select id from public.divisions));
