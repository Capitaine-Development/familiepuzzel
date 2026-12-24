# Family jigsaw: one shared live table

Static site, plain HTML/CSS/JS, no build step, no npm, no database. UI text is Dutch. Up to 14 family members solve one 50-piece puzzle together before Christmas Eve (24 December 2026).

## State at handover

- Supabase project `gtnmyqfuanroxdstdiny` (eu-west-1). Only Realtime broadcast and presence are used, on the public channel `tafel50-<kamer>`. `config.js` already holds the URL and publishable key. That key is meant to be public. Never add a secret or service_role key.
- The table `public.puzzel_stukjes` in that project belongs to an earlier version and is unused. Ask Martijn before dropping it.
- Live at https://waarisdekerstmisgebleven.be (DNS at TransIP) and https://familiepuzzel.vercel.app (Vercel project `familiepuzzel`, team `martijn-2451s-projects`). Every push to `main` deploys to production.
- The repo is public because Vercel's Hobby plan does not deploy private repos owned by an organization. If it becomes private, the site stays up but new pushes no longer deploy.
- Tested on 22 December 2026 against the real Realtime service with two separate browsers plus a big-screen view: presence, name tags while dragging, loose and correct drops in both directions, late joiner.

## To do

1. Supabase is temporarily on Pro (since 22 December 2026). Before Martijn downgrades, first set `zendPauze()` back to a minimum of 200 ms and a budget of 20/s, and push.
2. Test only in other rooms (`?kamer=test`). Leave the default room `kerstavond` untouched: devices remember the state of a room and will bring it back.

## How it works (`app.js`)

- Coordinates: (0,0) is the top left of the finished puzzle (2808 x 1986 in table units), which lies on a larger table (`TAFEL`). Shapes and start positions use fixed seeds, so every device starts identical.
- Each piece has a version `v`; the highest version wins (`neemOver`). A correct placement adds 1000, so it always beats a loose move.
- Messages: `sleep` (position while dragging), `laat` (dropped), `hallo` (newcomer asks for the table), `stand` (full state). The first session in presence answers `hallo` and repeats `stand` now and then to repair lost messages.
- Small screens (`klein`) use another view of the same table: the board shows only the puzzle, and loose pieces lying outside the frame (`inKader` is false) appear in a tray (`toonBak`). Every piece has a fixed slot there and all slots fit without scrolling. Keep `touch-action: none`: when the tray could scroll, the browser cancelled drags and pieces jumped back. State and messages are identical to the big view.
- `KOL` x `RIJ` sets the number of pieces. If you change it, also change the `tafel50-` prefix (old and new versions must not share a channel), the texts in `index.html` and the start slots in `beginStand`.
- `poppetjes.webp` holds the fourteen avatars side by side (176 px each), drawn after family photos, in the order of `namen`. The count is `SPELERS` in `app.js` and `background-size` (100% per avatar) in `style.css`. Arthur (14) is not in the drawing.
- Supabase Pro: 500 messages per second (free: 100), sent and received combined, so one broadcast in a room of 14 connections costs 14. `zendPauze()` therefore spaces out positions while dragging (budget 250/s, minimum 60 ms) and leaves the rest for picking up, dropping and joining. Measured with 13 simulated players dragging nonstop plus a big screen: 272/s on average, peak 322. Do not raise the budget without measuring again.
- The name is asked on every load (unless `?wie=` is set) and can be changed by tapping the avatars.
- `ronde` is the game number; "Opnieuw voor iedereen" and `?reset=1` raise it (time based, see `volgendeRonde`) and reset everyone.
- Empty Supabase values in `config.js` give a demo mode between tabs on one device.
- The "Spiek" button only shows on the viewing screen (`?scherm=1`), never for players.
- The blackout at the halfway point is a joke about power cuts in Malawi, not a bug.
