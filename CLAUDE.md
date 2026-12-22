# Family jigsaw: one shared live table

Static site, plain HTML/CSS/JS, no build step, no npm, no database. UI text is Dutch. Up to 13 family members solve one 88-piece puzzle together before Christmas Eve (24 December 2026).

## State at handover

- Supabase project `gtnmyqfuanroxdstdiny` (eu-west-1). Only Realtime broadcast and presence are used, on the public channel `tafel-<kamer>`. `config.js` already holds the URL and publishable key. That key is meant to be public. Never add a secret or service_role key.
- The table `public.puzzel_stukjes` in that project belongs to an earlier version and is unused. Ask Martijn before dropping it.
- Not done yet: names of players 1 to 11, Vercel deployment, custom domain, and a test against the real Realtime service. The live part was tested only with a mock that adds delay and drops some messages.

## To do

1. Ask Martijn for the eleven missing first names (`config.js`) and for the domain he wants.
2. Deploy to production on Vercel, team `martijn-2451s-projects`: framework "Other", no build command, output is the root. The URL must open without a Vercel login (Deployment Protection).
3. Add the domain and show him the DNS record to set.
4. Test on the deployed URL with `?kamer=test` in two separate browsers:
   - dragging in one shows the piece moving with a name tag in the other
   - a dropped loose piece ends up in the same spot in both; a correct piece clicks into the frame in both
   - a browser that joins later gets the current table
   - `?kamer=test&scherm=1` shows the whole table without controls
5. Leave the default room `kerstavond` untouched. Devices remember the state of a room and will bring it back.

## How it works (`app.js`)

- Coordinates: (0,0) is the top left of the finished puzzle (2808 x 1986 in table units), which lies on a larger table (`TAFEL`). Shapes and start positions use fixed seeds, so every device starts identical.
- Each piece has a version `v`; the highest version wins (`neemOver`). A correct placement adds 1000, so it always beats a loose move.
- Messages: `sleep` (position while dragging), `laat` (dropped), `hallo` (newcomer asks for the table), `stand` (full state). The first session in presence answers `hallo` and repeats `stand` now and then to repair lost messages.
- `zendPauze()` slows position updates as more people drag, to stay under the free plan's 100 messages per second, sent and received combined. Keep it.
- `ronde` is the game number; "Opnieuw voor iedereen" raises it and resets everyone.
- Empty Supabase values in `config.js` give a demo mode between tabs on one device.
- The blackout at the halfway point is a joke about power cuts in Malawi, not a bug.
