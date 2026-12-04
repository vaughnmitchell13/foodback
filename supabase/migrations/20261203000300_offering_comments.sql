begin;

create table foodback_private.offering_comments (
  id bigint generated always as identity primary key,
  offering_id text not null references public.menu_offerings(offering_id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  submission_id uuid not null,
  body text not null check (char_length(body) between 1 and 500 and body ~ '[^[:space:]]'),
  created_at timestamptz not null default now(),
  identity_notice_version smallint not null check (identity_notice_version = 1),
  review_status text not null default 'pending' check (review_status in ('pending', 'published', 'rejected')),
  unique (author_id, submission_id)
);
create index offering_comments_published_idx on foodback_private.offering_comments (offering_id, id desc)
  where review_status = 'published';
alter table foodback_private.offering_comments enable row level security;
revoke all on foodback_private.offering_comments from public, anon, authenticated;

-- The write records acceptance of the displayed identity notice with this submission.
-- Students cannot set review_status or choose an author.
create function public.submit_offering_comment(
  p_offering_id text, p_body text, p_acknowledged_version integer, p_submission_id uuid
)
returns void language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not foodback_private.is_verified_wm_user() then
    raise exception 'A verified W&M account is required' using errcode = '42501';
  end if;
  if p_acknowledged_version is distinct from 1 then
    raise exception 'Acknowledge the identity notice before posting' using errcode = '22023';
  end if;
  insert into foodback_private.offering_comments
    (offering_id, author_id, body, identity_notice_version, submission_id)
    values (p_offering_id, auth.uid(), btrim(p_body), p_acknowledged_version, p_submission_id)
    on conflict (author_id, submission_id) do nothing;
end;
$$;

-- A narrow result type keeps author IDs, submission IDs and moderation records private.
create function public.read_offering_comments(p_offering_id text, p_before_id bigint default null)
returns table (comment_id text, body text, posted_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select c.id::text, c.body, c.created_at
  from foodback_private.offering_comments c
  where (select foodback_private.is_verified_wm_user())
    and c.offering_id = p_offering_id and c.review_status = 'published'
    and (p_before_id is null or c.id < p_before_id)
  order by c.id desc limit 21;
$$;

revoke all on function public.submit_offering_comment(text, text, integer, uuid) from public, anon;
revoke all on function public.read_offering_comments(text, bigint) from public, anon;
grant execute on function public.submit_offering_comment(text, text, integer, uuid) to authenticated;
grant execute on function public.read_offering_comments(text, bigint) to authenticated;
notify pgrst, 'reload schema';

commit;
