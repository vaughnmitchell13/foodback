-- Run once in the linked project after setting the Vault and Edge Function secrets.
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'foodback_project_url'
                 and decrypted_secret ~ '^https://[^/[:space:]]+/?$')
     or not exists (select 1 from vault.decrypted_secrets where name = 'foodback_moderation_worker_token'
                    and length(decrypted_secret) >= 32) then
    raise exception 'Set foodback_project_url and foodback_moderation_worker_token in Vault before enabling screening.';
  end if;
end;
$$;

-- One scheduled invocation per minute at most. An empty queue makes no HTTP request.
select cron.schedule('foodback-screen-comments', '* * * * *', $job$
  select net.http_post(
    url := rtrim(project.decrypted_secret, '/') || '/functions/v1/screen-comments',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-foodback-worker-token', token.decrypted_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  )
  from vault.decrypted_secrets project, vault.decrypted_secrets token
  where project.name = 'foodback_project_url' and token.name = 'foodback_moderation_worker_token'
    and foodback_private.comment_screening_due();
$job$);
commit;
