# UAP Events (demo)

Shows what is on in the auditorium and plaza today. Organisers submit events with a poster and proof, and admins check them before students see them.

## Run it

    npm install
    npm run dev      # http://localhost:5180
    npm test         # checks the rules
    npm run build    # makes the files to put online

## Where things are

- `src/lib/events.js`: departments, central clubs, places and all the rules
- `src/lib/store.js`: picks where data is saved: `liveStore.js` (Supabase) or `demoStore.js` (this browser only)
- `supabase/setup.sql`: the database and its privacy rules, tested by `setup.test.js`
- `src/lib/samples.js`: the invented sample events
- `src/components/samplePosters.jsx`: the drawn sample posters
- `src/styles.css`: colours, fonts and layout
- `src/pages/`: home, event, submit, request and admin screens

Run `npm run demo` for a version with sample events that never touches the real database (port 5182).

## Design

The site is a theatre: curtains, tickets, a timeline and rows of seats. Colours and type are at the top of `src/styles.css`. Teal always means the auditorium and brick red always means the plaza.

## Go live

1. Supabase > SQL Editor: paste all of `supabase/setup.sql` and press Run, once. Then do the same with `supabase/update-1.sql` (several sessions per event, and event photos), and then `supabase/update-2.sql` (hide or delete finished events) and `supabase/update-4.sql` (central clubs and whole-university events).
2. Supabase > Authentication: turn off new user sign-ups, then add a user for each admin.
3. Put each admin's email in `supabase/add-admin.sql` and run it in the SQL Editor. Admins sign in at `/admin`; the Admin link only shows once they are signed in.
4. Put the publishable key in `.env`. The demo switches to the real site. Never use the secret key here.
5. Test the full journey, then put the site online.
6. Telegram messages for new requests (optional): see below.

## Telegram messages

The admin gets a message when a club sends an event, or fixes one and sends it again. It holds the event name, club, place and time, never the organiser's contact details or proof.

1. In Telegram, open @BotFather, send `/newbot` and follow the steps. It gives you a token. Anyone with the token controls the bot, so never share it.
2. Supabase > Integrations > Vault: add a secret named `telegram_bot_token` and paste only the token, without "HTTP API:" or any other words from BotFather.
3. SQL Editor: run all of `supabase/update-3.sql`, once. It shows a code that starts with `/uap`.
4. Open your bot, press Start and send it the code. For a group, add the bot to the group and send the code there, followed by `@` and the bot's username.
5. SQL Editor: run `select private.connect_telegram();`, wait 5 seconds, and run it again. It says Connected, and a message arrives.

- Once the site is online, add a link to each message: `update private.telegram set site = 'https://your-address';` (no slash at the end).
- Send a test message: run `select private.connect_telegram();` again.
- Use another chat: `update private.telegram set chat_id = null;`, then repeat steps 4 and 5.
- Stop the messages: `update private.telegram set chat_id = null;`
- If the token leaks: send `/revoke` to @BotFather, then put the new token in Vault.

## Still to decide

- Get the university's permission to use its name.
- How long to keep organisers' contact details and proof after an event.
- Backups: the free Supabase plan has none.
