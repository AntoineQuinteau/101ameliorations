-- Transmission log (spec §3, §4, §5, §6.6, §9 step 11): forwarding a set of
-- reports to an authority, and every later reminder.
--
--   transmission_batches  one forwarding: recipient, author, note, channel.
--                         Readable by staff only (the recipient is never
--                         public).
--   report_transmissions  one row per report per forwarding, first time or
--                         reminder. Public (dates only).
--
-- Both are written only by transmit_reports(), which is also the only way a
-- report reaches `transmitted` (spec §3, decision of 30/12/2026):
-- change_report_status(), and so change_reports_status(), now refuse that
-- status. Every transmitted report therefore has a transmission date, which
-- the 30-day reminder rule needs.

create table public.transmission_batches (
  id          uuid primary key default gen_random_uuid(),
  created_by  uuid not null references public.profiles (id),
  recipient   text not null check (char_length(recipient) between 2 and 200),
  note        text check (char_length(note) <= 500),
  channel     text not null default 'manual_csv' check (channel in ('manual_csv')),
  created_at  timestamptz not null default now()
);

create table public.report_transmissions (
  id              uuid primary key default gen_random_uuid(),
  report_id       uuid not null references public.reports (id) on delete cascade,
  -- null: a transmission backfilled from status_changes, before this log.
  batch_id        uuid references public.transmission_batches (id),
  is_reminder     boolean not null,
  transmitted_at  timestamptz not null default now(),
  unique (report_id, batch_id)
);
create index report_transmissions_report_idx
  on public.report_transmissions (report_id, transmitted_at desc);
create index report_transmissions_batch_idx on public.report_transmissions (batch_id);

-- RLS: reads only. No insert/update/delete policy on either table, so a
-- client can never write them; transmit_reports() (SECURITY DEFINER) does.
alter table public.transmission_batches enable row level security;
alter table public.report_transmissions enable row level security;

create policy transmission_batches_select_staff on public.transmission_batches
  for select using (public.current_user_role() in ('moderator', 'authority', 'admin'));

create policy report_transmissions_select_all on public.report_transmissions
  for select using (true);

-- History: one row per status change to `transmitted` already recorded.
insert into public.report_transmissions (report_id, batch_id, is_reminder, transmitted_at)
select sc.report_id, null, false, sc.created_at
  from public.status_changes sc
 where sc.to_status = 'transmitted';

-- change_report_status: as in 20261219090000_rename_klash_to_report.sql,
-- plus the refusal of `transmitted` outside transmit_reports(), which sets
-- `app.transmission` for the duration of its own calls.
create or replace function public.change_report_status(
  report_id uuid,
  to_status public.report_status,
  note text default null
)
 returns public.reports_public
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  actor      uuid := auth.uid();
  actor_role public.user_role;
  from_state public.report_status;
  result     public.reports_public;
begin
  if actor is null then
    raise exception 'authentication required to change a report status';
  end if;

  if to_status = 'transmitted'
     and coalesce(current_setting('app.transmission', true), '') <> 'on' then
    raise exception 'a report reaches transmitted only through transmit_reports()';
  end if;

  actor_role := public.current_user_role();

  select k.status into from_state
    from public.reports k
   where k.id = change_report_status.report_id
   for update; -- serialises two concurrent moderator/authority clicks

  if from_state is null then
    raise exception 'report % not found', change_report_status.report_id;
  end if;

  if not public.can_change_report_status(actor_role, from_state, to_status) then
    raise exception 'role % cannot change a report status from % to %',
      coalesce(actor_role::text, 'anonymous'), from_state, to_status;
  end if;

  if note is not null and char_length(note) > 500 then
    raise exception 'a status note is limited to 500 characters';
  end if;

  perform set_config('app.status_change', 'on', true);

  update public.reports k
     set status = to_status
   where k.id = change_report_status.report_id;

  perform set_config('app.status_change', 'off', true);

  insert into public.status_changes (report_id, changed_by, from_status, to_status, note)
  values (change_report_status.report_id, actor, from_state, to_status,
          nullif(btrim(note), ''));

  select * into result from public.reports_public v
   where v.id = change_report_status.report_id;
  return result;
end;
$function$;

-- Minimum delay between two transmissions of the same report (spec §3).
create or replace function public.transmission_reminder_delay()
 returns interval
 language sql
 immutable
 set search_path to ''
as $function$ select interval '30 days' $function$;

-- transmit_reports: forwards a selection to an authority (spec §4, §6.6).
-- `new` reports move to `transmitted` (through change_report_status, so they
-- get their status_changes row); `transmitted` ones get a reminder. All or
-- nothing: a report in any other status, a reminder sooner than
-- transmission_reminder_delay() after the report's last transmission, an
-- unknown report or a bad recipient/note refuses the whole call.
--
-- The note is the batch's own, staff-only: it is not copied into the public
-- status_changes note, and neither is the recipient.
create or replace function public.transmit_reports(
  report_ids uuid[],
  recipient text,
  note text default null
)
 returns table (batch_id uuid, transmitted_count integer, reminder_count integer)
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  actor        uuid := auth.uid();
  clean_note   text := nullif(btrim(transmit_reports.note), '');
  clean_recip  text := btrim(transmit_reports.recipient);
  new_batch    uuid;
  target       record;
  last_sent    timestamptz;
  n_new        integer := 0;
  n_reminders  integer := 0;
begin
  if actor is null then
    raise exception 'authentication required to transmit reports';
  end if;

  if coalesce(public.current_user_role()::text, 'user') not in ('moderator', 'admin') then
    raise exception 'only a moderator or an admin can transmit reports';
  end if;

  if report_ids is null or cardinality(report_ids) = 0 then
    raise exception 'a transmission needs at least one report';
  end if;

  if cardinality(report_ids) > 1000 then
    raise exception 'a transmission is limited to 1000 reports';
  end if;

  if (select count(distinct id) from unnest(report_ids) as t (id))
     <> cardinality(report_ids) then
    raise exception 'a transmission cannot list a report twice, or a null report';
  end if;

  if clean_recip is null or char_length(clean_recip) not between 2 and 200 then
    raise exception 'a transmission needs a recipient of 2 to 200 characters';
  end if;

  if clean_note is not null and char_length(clean_note) > 500 then
    raise exception 'a transmission note is limited to 500 characters';
  end if;

  -- Locks every report first, in id order (no deadlock with an overlapping
  -- transmission or batch change), then checks them all before writing.
  perform 1 from public.reports r
   where r.id = any (report_ids)
   order by r.id
     for update;

  if (select count(*) from public.reports r where r.id = any (report_ids))
     <> cardinality(report_ids) then
    raise exception 'a transmission lists a report that does not exist';
  end if;

  for target in
    select r.id, r.status from public.reports r where r.id = any (report_ids) order by r.id
  loop
    if target.status = 'transmitted' then
      select max(t.transmitted_at) into last_sent
        from public.report_transmissions t
       where t.report_id = target.id;
      if last_sent is not null
         and last_sent > now() - public.transmission_reminder_delay() then
        raise exception 'report % was transmitted less than % ago', target.id,
          public.transmission_reminder_delay();
      end if;
    elsif target.status <> 'new' then
      raise exception 'report % is %, only new or transmitted reports can be transmitted',
        target.id, target.status;
    end if;
  end loop;

  insert into public.transmission_batches (created_by, recipient, note)
  values (actor, clean_recip, clean_note)
  returning id into new_batch;

  for target in
    select r.id, r.status from public.reports r where r.id = any (report_ids) order by r.id
  loop
    if target.status = 'new' then
      perform set_config('app.transmission', 'on', true);
      perform public.change_report_status(target.id, 'transmitted', null);
      perform set_config('app.transmission', 'off', true);
      n_new := n_new + 1;
    else
      n_reminders := n_reminders + 1;
    end if;

    insert into public.report_transmissions (report_id, batch_id, is_reminder)
    values (target.id, new_batch, target.status = 'transmitted');
  end loop;

  return query select new_batch, n_new, n_reminders;
end;
$function$;

revoke all on function public.transmit_reports(uuid[], text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.transmit_reports(uuid[], text, text)
  to authenticated, service_role;

-- The recipients already used for reports of a commune, most recent first:
-- the suggestions of the transmission dialog's "Destinataire" field (spec
-- §6.6). SECURITY INVOKER: transmission_batches' RLS keeps them to staff.
create or replace function public.transmission_recipients(insee_code text)
 returns table (recipient text, last_used_at timestamptz)
 language sql
 stable
 security invoker
 set search_path to ''
as $function$
  select b.recipient, max(b.created_at) as last_used_at
    from public.transmission_batches b
    join public.report_transmissions t on t.batch_id = b.id
    join public.reports r on r.id = t.report_id
   where r.insee_code = transmission_recipients.insee_code
   group by b.recipient
   order by last_used_at desc
   limit 20;
$function$;

revoke all on function public.transmission_recipients(text)
  from public, anon, authenticated, service_role;
grant execute on function public.transmission_recipients(text) to authenticated, service_role;
