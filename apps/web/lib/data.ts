// Server-side reads for the public site. Each view is cached per data version: a change in the
// database bumps `division_versions`, which changes the cache key, so readers never see stale data
// for longer than the version poll (~5 s) while the database is read once per change (spec §11).
import { createClient } from '@supabase/supabase-js';
import {
  DIVISIONS, SPORTS, availableDivisions, availableSports, selectDivision, type SportKey, buildBracket, computeGroupTables, groupFixtures, homeSections, showDrawColumn,
  toGroup, toMatch, toRule, toTeam, type GroupRow, type MatchRow, type RuleRow, type TeamRow,
  type BracketSize, type DivisionId, type GroupTable, type Match, type PointsRule, type Team,
} from '@yorsor/core';
import { cacheLife } from 'next/cache';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './env';
import { homeKey } from './versioning';

const MATCH_COLS = 'id, division_id, number, kickoff_at, home_team_id, away_team_id, home_score, away_score, status, kind, forfeit_team_id, stage, round, slot, home_penalties, away_penalties, home_label, away_label';
const TEAM_COLS = 'id, name, color, logo_path, group_id, eliminated_override, division_id';

function db() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    // a hung Supabase must surface as the error page, not an endless skeleton
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8_000) }) },
  });
}

function must<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(`โหลดข้อมูลไม่สำเร็จ: ${res.error.message}`);
  return res.data as T;
}

export interface Versions {
  divisions: DivisionId[];
  season: { id: string; name: string } | null;
  versions: Partial<Record<DivisionId, number>>;
  /** when each division last changed */
  updatedAt: Partial<Record<DivisionId, string>>;
}

/** Current season and each division's data version. Cached very briefly; this is what readers poll. */
export async function getVersions(): Promise<Versions> {
  'use cache';
  cacheLife({ stale: 5, revalidate: 5, expire: 10 }); // idle >10 s → next read waits for fresh data (lone pollers never lag a cycle)
  return readVersions();
}

async function readVersions(): Promise<Versions> {
  const client = db();
  // Read the catalogue after the version snapshot. A hide bumps all versions,
  // so a new version can never be paired with an older list of visible sports.
  const current = must<{
    id: string; name: string; division_versions: { division_id: string; version: number; updated_at: string }[];
  } | null>(await client.from('seasons').select('id, name, division_versions(division_id, version, updated_at)').eq('is_current', true).maybeSingle());
  const divisions = availableDivisions(must<{ id: string }[]>(await client.from('divisions').select('id')));
  const rows = current?.division_versions ?? [];
  return {
    divisions,
    season: current ? { id: current.id, name: current.name } : null,
    versions: Object.fromEntries(rows.map((r) => [r.division_id, Number(r.version)])),
    updatedAt: Object.fromEntries(rows.map((r) => [r.division_id, r.updated_at])),
  };
}

export interface PublicDivision {
  divisionId: DivisionId;
  seasonId: string | null;
  version: number;
  sports: SportKey[];
  view: DivisionView | null;
}

/** Shared by server pages and realtime refreshes. Never read a hidden division. */
export async function getPublicDivision(v: Versions, requested: DivisionId): Promise<PublicDivision> {
  const selected = selectDivision(v.divisions, requested);
  // When both sports are hidden, keep listening for the next settings change.
  const divisionId = selected ?? requested;
  const version = v.versions[divisionId] ?? 0;
  return {
    divisionId, version, seasonId: v.season?.id ?? null, sports: availableSports(v.divisions),
    view: selected ? await getDivisionView(v.season, selected, version, v.updatedAt[selected] ?? null) : null,
  };
}

export interface DivisionView {
  divisionId: DivisionId;
  sportLabel: string;
  divisionLabel: string;
  seasonId: string | null;
  season: string | null;
  version: number;
  /** when this division last changed */
  updatedAt: string | null;
  rule: PointsRule;
  showPlayed: boolean;
  showDraw: boolean;
  teams: Record<string, Team>;
  /** team id → name of its group, for match meta lines */
  teamGroup: Record<string, string>;
  tables: GroupTable[];
  ungrouped: Team[];
  fixtures: ReturnType<typeof groupFixtures>;
  bracket: ReturnType<typeof buildBracket> | null;
}

const labelsOf = (id: DivisionId) => {
  const d = DIVISIONS.find((x) => x.id === id)!;
  return { sportLabel: SPORTS.find((s) => s.key === d.sport)!.label, divisionLabel: d.label };
};

/** Everything a division page needs, computed once per (season, division, version). */
async function getDivisionView(
  season: { id: string; name: string } | null, id: DivisionId, version: number, updatedAt: string | null,
): Promise<DivisionView> {
  'use cache';
  cacheLife({ stale: 30, revalidate: 3600, expire: 86400 });
  const empty: DivisionView = {
    divisionId: id, ...labelsOf(id), seasonId: season?.id ?? null, season: season?.name ?? null, version, updatedAt, rule: { win: 3, draw: 1, loss: 0 },
    showPlayed: true, showDraw: true, teams: {}, teamGroup: {}, tables: [], ungrouped: [],
    fixtures: groupFixtures([]), bracket: null,
  };
  if (!season) return empty;

  const client = db();
  const [teamsRes, groupsRes, matchesRes, ruleRes, bracketRes, settingsRes] = await Promise.all([
    client.from('teams').select(TEAM_COLS).eq('season_id', season.id).eq('division_id', id),
    client.from('groups').select('id, name, qualifiers, tiebreak_order, sort').eq('season_id', season.id).eq('division_id', id).order('sort').order('name'),
    client.from('matches').select(MATCH_COLS).eq('season_id', season.id).eq('division_id', id),
    client.from('points_rules').select('win, draw, loss').eq('season_id', season.id).eq('division_id', id).maybeSingle(),
    client.from('brackets').select('size').eq('season_id', season.id).eq('division_id', id).maybeSingle(),
    client.from('settings').select('show_played').maybeSingle(),
  ]);

  const teams = must<TeamRow[]>(teamsRes).map((r) => toTeam(r, SUPABASE_URL));
  const groupRows = must<GroupRow[]>(groupsRes);
  const groups = groupRows.map(toGroup);
  const matches = must<MatchRow[]>(matchesRes).map(toMatch);
  const ruleRow = must<RuleRow | null>(ruleRes);
  const rule = ruleRow ? toRule(ruleRow) : empty.rule;
  const size = must<{ size: number } | null>(bracketRes)?.size ?? null;
  const settings = must<{ show_played: boolean } | null>(settingsRes);

  const tables = computeGroupTables(groups, teams, matches, rule);
  const groupName = Object.fromEntries(groups.map((g) => [g.id, g.name]));
  return {
    ...empty,
    rule,
    showPlayed: settings?.show_played ?? true,
    showDraw: showDrawColumn(rule, tables.flatMap((t) => t.rows)),
    teams: Object.fromEntries(teams.map((t) => [t.id, t])),
    teamGroup: Object.fromEntries(teams.filter((t) => t.groupId).map((t) => [t.id, groupName[t.groupId!] ?? ''])),
    tables,
    ungrouped: teams.filter((t) => !t.groupId).sort((a, b) => a.name.localeCompare(b.name, 'th')),
    fixtures: groupFixtures(matches),
    bracket: size ? buildBracket(size as BracketSize, matches) : null,
  };
}

export interface CardMatch { match: Match; home: Team | null; away: Team | null; divisionId: DivisionId; groupName: string | null }
export interface HomeView { sports: SportKey[]; key: string; live: CardMatch[]; dayKey: string | null; today: CardMatch[]; latest: CardMatch[] }

/** Home page lists across every division; cached per (home key = season + all versions, Bangkok day). */
export async function getHomeView(season: { id: string; name: string } | null, key: string, todayKey: string, divisions: DivisionId[]): Promise<HomeView> {
  'use cache';
  cacheLife({ stale: 30, revalidate: 3600, expire: 86400 });
  const sports = availableSports(divisions);
  if (!season || !sports.length) return { key, sports, live: [], dayKey: null, today: [], latest: [] };
  const client = db();
  const [teamsRes, matchesRes, groupsRes] = await Promise.all([
    client.from('teams').select(TEAM_COLS).eq('season_id', season.id).in('division_id', divisions),
    client.from('matches').select(MATCH_COLS).eq('season_id', season.id).in('division_id', divisions),
    client.from('groups').select('id, name').eq('season_id', season.id).in('division_id', divisions),
  ]);
  const teamRows = must<(TeamRow & { division_id: string })[]>(teamsRes);
  const teams = new Map(teamRows.map((r) => [r.id, toTeam(r, SUPABASE_URL)]));
  const groupName = new Map(must<{ id: string; name: string }[]>(groupsRes).map((g) => [g.id, g.name]));
  const matches = must<MatchRow[]>(matchesRes).map(toMatch);
  const card = (m: Match): CardMatch => {
    const home = m.homeTeamId ? teams.get(m.homeTeamId) ?? null : null;
    return { match: m, home, away: m.awayTeamId ? teams.get(m.awayTeamId) ?? null : null, divisionId: m.divisionId,
      groupName: m.stage === 'group' && home?.groupId ? groupName.get(home.groupId) ?? null : null };
  };
  const s = homeSections(matches, `${todayKey}T00:00:00+07:00`, 8);
  return { key, sports, live: s.live.map(card), dayKey: s.dayKey, today: s.today.map(card), latest: s.latest.map(card) };
}

export function versionKeyOf(v: Versions): string {
  return homeKey(v.season?.id ?? null, v.versions);
}

/** All versions, cached ~1 s: consulted only when a client reports a key ahead of the 5 s cache. */
export async function getVersionsNow(): Promise<Versions> {
  'use cache';
  cacheLife({ stale: 1, revalidate: 1, expire: 2 });
  return readVersions();
}
