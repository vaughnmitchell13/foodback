begin;

alter table foodback_private.offering_comments
  drop constraint offering_comments_identity_notice_version_check,
  add check (identity_notice_version in (1, 2)),
  add column screening_reason text check (screening_reason in ('contact', 'content', 'spam')),
  add column next_screen_at timestamptz not null default now(),
  add column screening_lease uuid,
  add column screening_attempts smallint not null default 0,
  add column note_score smallint check (note_score between 0 and 2),
  add column note_evidence text;

create index comment_screening_due_idx on foodback_private.offering_comments (next_screen_at, id)
  where review_status = 'pending' and identity_notice_version = 2;
create index comment_author_recent_idx on foodback_private.offering_comments (author_id, created_at desc, id desc);
create index comment_notes_idx on foodback_private.offering_comments (offering_id, created_at desc, id desc)
  where review_status = 'published' and note_score = 2;

-- Score locally on publication, including manual changes. A scoring failure can
-- withhold a highlight but must never undo a valid moderation decision.
create function foodback_private.score_published_comment()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.note_score := null;
  new.note_evidence := null;
  if new.review_status = 'published' then
    begin
      select rating.usefulness, rating.evidence into new.note_score, new.note_evidence
      from public.menu_offerings o join public.recipes r on r.recipe_id = o.recipe_id
      cross join lateral foodback_private.rate_comment_note(new.body, r.name) rating
      where o.offering_id = new.offering_id
        and (rating.usefulness < 2 or strpos(new.body, nullif(rating.evidence, '')) > 0);
    exception when others then
      raise warning 'Student note scoring failed for comment % (SQLSTATE %)', new.id, sqlstate;
    end;
  end if;
  return new;
end;
$$;
revoke all on function foodback_private.score_published_comment() from public, anon, authenticated;
create trigger score_published_comment before insert or update of review_status, body, offering_id
  on foodback_private.offering_comments for each row execute function foodback_private.score_published_comment();

-- Previously published quotes can be featured without sending their text off-site.
update foodback_private.offering_comments set review_status = 'published' where review_status = 'published';

create or replace function public.submit_offering_comment(
  p_offering_id text, p_body text, p_acknowledged_version integer, p_submission_id uuid
)
returns void language plpgsql volatile security definer set search_path = ''
as $$
declare
  author uuid := auth.uid();
  cleaned text := btrim(p_body);
  duplicate_body boolean;
begin
  if not foodback_private.is_verified_wm_user() then
    raise exception 'A verified W&M account is required' using errcode = '42501';
  end if;
  if p_acknowledged_version is distinct from 2 then
    raise exception 'Acknowledge the automated screening notice before posting' using errcode = '22023';
  end if;
  if p_submission_id is null or cleaned is null or char_length(cleaned) not between 1 and 500
      or cleaned !~ '[^[:space:]]' then
    raise exception 'A submission ID and a comment of 1 to 500 characters are required' using errcode = '22023';
  end if;

  -- Concurrent tabs must see one another's submissions before testing the limits.
  perform pg_advisory_xact_lock(hashtextextended(author::text, 730));
  if exists (select 1 from foodback_private.offering_comments c
             where c.author_id = author and c.submission_id = p_submission_id) then
    return;
  end if;
  if (select count(*) from foodback_private.offering_comments c
      where c.author_id = author and c.identity_notice_version = 2
        and c.created_at > statement_timestamp() - interval '10 minutes') >= 5 then
    raise exception 'Please wait before submitting another comment' using errcode = 'PT429';
  end if;
  select exists (
    select 1 from foodback_private.offering_comments c
    where c.author_id = author and c.offering_id = p_offering_id
      and (c.identity_notice_version = 2 or c.review_status = 'published')
      and c.created_at > statement_timestamp() - interval '1 hour'
      and lower(btrim(regexp_replace(c.body, '[[:space:]]+', ' ', 'g')))
        = lower(btrim(regexp_replace(cleaned, '[[:space:]]+', ' ', 'g')))
  ) into duplicate_body;
  insert into foodback_private.offering_comments
    (offering_id, author_id, body, identity_notice_version, submission_id, review_status, screening_reason)
  values (p_offering_id, author, cleaned, 2, p_submission_id,
    case when duplicate_body then 'rejected' else 'pending' end,
    case when duplicate_body then 'spam' end);
end;
$$;

create table foodback_private.comment_screening_state (
  singleton boolean primary key check (singleton),
  resume_at timestamptz not null default '-infinity'
);
insert into foodback_private.comment_screening_state (singleton) values (true);
alter table foodback_private.comment_screening_state enable row level security;
revoke all on foodback_private.comment_screening_state from public, anon, authenticated;

create function foodback_private.comment_screening_due()
returns boolean language sql stable set search_path = ''
as $$
  select exists (select 1 from foodback_private.comment_screening_state s where s.resume_at <= statement_timestamp())
    and exists (select 1 from foodback_private.offering_comments c where c.review_status = 'pending'
      and c.identity_notice_version = 2 and c.next_screen_at <= statement_timestamp());
$$;
revoke all on function foodback_private.comment_screening_due() from public, anon, authenticated;

-- next_screen_at doubles as a lease expiry, so abandoned work is recoverable even
-- if the worker exits before it can record a retry. Repeated attempts slow to daily.
create function public.claim_comment_screening()
returns table (comment_id text, body text, lease_token uuid)
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not foodback_private.comment_screening_due() then return; end if;
  return query
    with candidate as (
      select c.id from foodback_private.offering_comments c
      where c.review_status = 'pending' and c.identity_notice_version = 2 and c.next_screen_at <= statement_timestamp()
      order by c.next_screen_at, c.id limit 1 for update skip locked
    )
    update foodback_private.offering_comments c set
      screening_lease = gen_random_uuid(),
      next_screen_at = statement_timestamp() + (array[interval '2 minutes', interval '5 minutes',
        interval '15 minutes', interval '1 hour', interval '6 hours', interval '1 day'])[least(c.screening_attempts + 1, 6)],
      screening_attempts = least(c.screening_attempts + 1, 6)
    from candidate where c.id = candidate.id
    returning c.id::text, c.body, c.screening_lease;
end;
$$;

create function public.finish_comment_screening(p_comment_id text, p_lease_token uuid, p_outcome text)
returns void language plpgsql volatile security definer set search_path = ''
as $$
begin
  if p_outcome is null or p_outcome not in ('publish', 'content', 'contact', 'spam', 'retry') then
    raise exception 'Invalid screening outcome' using errcode = '22023';
  end if;
  update foodback_private.offering_comments c set
    review_status = case p_outcome when 'publish' then 'published' when 'retry' then 'pending' else 'rejected' end,
    screening_reason = case when p_outcome in ('content', 'contact', 'spam') then p_outcome end,
    screening_lease = null
  where c.id = p_comment_id::bigint and c.review_status = 'pending' and c.identity_notice_version = 2
    and c.screening_lease = p_lease_token and c.next_screen_at > statement_timestamp();
  if found and p_outcome = 'retry' then
    update foodback_private.comment_screening_state
    set resume_at = greatest(resume_at, statement_timestamp() + interval '5 minutes') where singleton;
  end if;
end;
$$;
revoke all on function public.claim_comment_screening(), public.finish_comment_screening(text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.claim_comment_screening(), public.finish_comment_screening(text, uuid, text)
  to service_role;

create function public.read_my_comment_status(p_offering_id text)
returns table (status text, reason text, body text) language sql stable security definer set search_path = ''
as $$
  select c.review_status, case when c.identity_notice_version = 1 and c.review_status = 'pending'
    then 'legacy' when c.review_status = 'rejected' then c.screening_reason end,
    case when c.review_status = 'rejected' then c.body end
  from foodback_private.offering_comments c
  where c.author_id = (select auth.uid()) and c.offering_id = p_offering_id
    and (select foodback_private.is_verified_wm_user())
  order by c.created_at desc, c.id desc limit 1;
$$;

create function public.read_student_notes(p_location text, p_date date, p_meal_id integer)
returns table (comment_id text, offering_id text, dish_name text, station_name text, body text)
language sql stable security definer set search_path = ''
as $$
  select note.id::text, o.offering_id, r.name, o.station_name, note.body
  from public.menu_offerings o join public.recipes r on r.recipe_id = o.recipe_id
  cross join lateral (
    select c.id, c.created_at, c.body from foodback_private.offering_comments c
    where c.offering_id = o.offering_id and c.review_status = 'published' and c.note_score = 2
    order by c.created_at desc, c.id desc limit 1
  ) note
  where o.location_key = p_location and o.date = p_date and o.meal_period_id = p_meal_id
    and (select foodback_private.is_verified_wm_user())
  order by note.created_at desc, note.id desc limit 3;
$$;
revoke all on function public.read_my_comment_status(text), public.read_student_notes(text, date, integer)
  from public, anon;
grant execute on function public.read_my_comment_status(text), public.read_student_notes(text, date, integer)
  to authenticated;
notify pgrst, 'reload schema';
commit;
