-- UAP Events, update 3: a Telegram message to the admin when a club sends an event.
-- First save the bot's token in Supabase Vault with the name telegram_bot_token. Never write the token in this file.
-- Then paste all of this into Supabase > SQL Editor and press Run, once. It ends by showing a code to send to your bot.
begin;

create extension if not exists pg_net with schema extensions;

-- One row: which chat gets the messages. The token itself stays in Vault.
create table private.telegram (
  one boolean primary key default true check (one),
  code text not null default '/uap' || left(replace(gen_random_uuid()::text, '-', ''), 8),
  chat_id text,
  site text check (site ~ '^https://[^/\s]+$'), -- set this when the site is online, to add a link to each message
  asked bigint,
  asked_at timestamptz
);
insert into private.telegram default values;
alter table private.telegram enable row level security;
revoke all on private.telegram from public, anon, authenticated;

-- Call Telegram. The request leaves after the current work is saved, so it can never hold up a club.
create function private.call_telegram(method text, body jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
-- Takes only the token, in case BotFather's words or an empty line were saved with it.
declare token text := (select substring(decrypted_secret from '[0-9]{6,}:[A-Za-z0-9_-]{30,}') from vault.decrypted_secrets where name = 'telegram_bot_token');
begin
  if token is null then raise exception 'The token in Vault is not complete. Copy it again from BotFather.'; end if;
  return net.http_post(url := 'https://api.telegram.org/bot' || token || '/' || method, body := body, timeout_milliseconds := 10000);
end $$;

create function private.say(message text) returns void
language plpgsql security definer set search_path = '' as $$
declare chat text := (select chat_id from private.telegram);
begin
  if chat is null then return; end if;
  perform private.call_telegram('sendMessage', jsonb_build_object('chat_id', chat, 'text', message,
    'link_preview_options', jsonb_build_object('is_disabled', true)));
end $$;

-- Runs when a request is first sent, and when it is fixed and sent again.
-- The message never holds the organiser's name, email, faculty contact or proof.
create function private.tell_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  e public.events;
  places text;
  site text := (select t.site from private.telegram t);
begin
  select * into e from public.events where id = new.event_id;
  select string_agg((s->>'venue') || ', ' || to_char((s->>'date')::date, 'Dy, FMDD Mon') || ', '
      || to_char((s->>'start')::time, 'FMHH12:MI AM') || ' to ' || to_char((s->>'end')::time, 'FMHH12:MI AM'), E'\n' order by n)
    into places from jsonb_array_elements(e.sessions) with ordinality as x(s, n);
  perform private.say(concat_ws(E'\n',
    case when tg_op = 'INSERT' then 'New event to review' else 'Event fixed and sent again' end, '',
    e.title, e.organiser, places, '',
    case when site is null then 'Open Admin on the site to check it.' else site || '/admin/' || e.id || '?tab=waiting' end));
  return null;
exception when others then
  raise warning 'Telegram message not sent: %', sqlerrm; -- the club's request must still be saved
  return null;
end $$;
create trigger tell_admin after insert or update of submitted_at on public.event_requests
  for each row execute function private.tell_admin();

-- Finds the chat that sent the code. Run it again until it says Connected.
create function private.connect_telegram() returns text
language plpgsql security definer set search_path = '' as $$
declare
  t private.telegram := (select x from private.telegram x);
  r record;
  chat text;
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'telegram_bot_token') then
    return 'No token yet. Save it in Vault with the name telegram_bot_token, then run this again.'; end if;
  if t.chat_id is not null then
    perform private.say('Test message from UAP Events. Notifications are working.');
    return 'Connected. A test message is on its way to Telegram.';
  end if;

  select status_code, content, timed_out into r from net._http_response where id = t.asked;
  if found then
    update private.telegram set asked = null, asked_at = null;
    if r.status_code in (401, 404) then
      return 'Telegram did not accept the token. Copy it again from BotFather into Vault, then run this again.'; end if;
    if r.status_code is distinct from 200 then
      return 'Telegram could not be reached. Run this again in a minute.'; end if;
    select u->'message'->'chat'->>'id' into chat from jsonb_array_elements(r.content::jsonb->'result') u
      where split_part(btrim(u->'message'->>'text'), '@', 1) = t.code order by (u->>'update_id')::bigint desc limit 1;
    if chat is null then
      return 'Your code has not arrived. Send ' || t.code || ' to your bot in Telegram, then run this again.'; end if;
    update private.telegram set chat_id = chat;
    perform private.say('UAP Events is connected. New events will be announced here.');
    return 'Connected. Look at Telegram: a message is on its way.';
  end if;

  if t.asked is null or t.asked_at < now() - interval '30 seconds' then
    update private.telegram set asked_at = now(),
      asked = private.call_telegram('getUpdates', '{"offset": -100, "allowed_updates": ["message"]}');
  end if;
  return 'Asking Telegram. Wait 5 seconds, then run this again.';
end $$;

revoke execute on function private.call_telegram(text, jsonb), private.say(text), private.tell_admin(),
  private.connect_telegram() from public, anon, authenticated;

commit;

select 'Send this to your bot in Telegram: ' || code as next_step from private.telegram;
