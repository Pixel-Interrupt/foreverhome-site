# Foreverhome's brochure site

One static page for Foreverhome, a medieval village simulator for Android phones: what it is, a few
screenshots, and a button that downloads the latest release.

Everything is in `site/`: `index.html`, `style.css`, the game's own typefaces, its icon, and a
few pictures. It loads nothing from any other site, and it has no scripts, analytics, trackers,
or cookies.

## The Download button

The button links to `https://get.pixelinterrupt.nz/?apk`, the counter below, which passes everyone on to
`https://github.com/Pixel-Interrupt/foreverhome/releases/latest/download/foreverhome.apk`,
so neither ever needs editing for a new release. **Every release must upload its APK under
exactly that name, `foreverhome.apk`**, or the button breaks.

## The download counter

`counter/` is a small Cloudflare Worker with its own database. It answers one question: roughly how
many people does the game reach?

- **What it keeps:** for each day, how many internet addresses downloaded the game that hadn't yet that
  month, and the same for each version. The same address downloading again is not counted again. An address isn't a person: a household shares one, and so can many
  phones on one mobile network, so the number is a rough one.
- **What isn't counted:** robots. Only the button's own link counts (`?apk`), followed by a web browser.
- **How:** it makes a mark from the address and a random key (HMAC-SHA-256), and looks whether it has
  that mark already. Our code never stores or logs the address. While the key exists, whoever holds
  the database could work an address back out, so the marks and the key are deleted at the start of
  each month, and the host's own copies of them are gone within a week after.
- **Who else sees an address:** Cloudflare, which runs the counter, and GitHub, which holds the file.
- **What it doesn't do:** cookies, scripts, advertising, or noting anything else about who is asking.
  The game itself sends nothing.
- **If the counting fails,** the download goes ahead uncounted. If the counter's address ever answers
  with an error, use the page's link straight to GitHub, which is also there for anyone who'd rather
  not be counted.

To look after it: `counter/counts.sh` prints the counts for each month, which are kept for good. Never run `wrangler tail` on it, which would
show addresses. A rate limit on its address, set at the host, keeps a flood from using up the day's
requests. The database's id is never committed.

```sh
node --test counter/counter.test.mjs
```

## Screenshots

The screenshots are of the designer's own long-lived world, at their request (2026-12-24): a
village at dusk, a summer morning at home, and a winter village. They're made from a copy of the
save, never the save itself. The copy's clock is moved on to the season and hour, its fires
are lit, and the player stands in the village. Nothing is lived through, and nothing goes back
to the phone. The captions name no places.

They're taken in the game's repository (`--from` is a folder holding a copy of `world.json`):

```sh
godot --headless --path game --script res://tools/site_world.gd -- \
    --from COPY --dir DIR --jump autumn --hour 18 --sky fair --place homestead [--revive 1] [--homes 1]
xvfb-run -a godot --path game --rendering-driver opengl3 --resolution 411x888 \
    --script res://tools/site_shot.gd -- --world-dir DIR --no-title --shot site/img/shots/dusk.png --frames 600
```

Without `--from`, the tool founds a fresh world instead (`--seed`, `--days`, `--hour`).

## Before every push

```sh
python3 scripts/check_site.py --strip
```

This strips each PNG down to its picture (no metadata), and fails if the page loads anything
from another site, has a script, or names a file that isn't there. After that comes the public
release gate.

## Previewing

Open `site/index.html` in a browser. No build step is needed.

## Licences

- The page itself (HTML and CSS): GPLv3, like the game.
- The name "Foreverhome" and its icon are reserved, as in the game's TRADEMARKS.md.
- Typefaces Jersey 15 and Jersey 25 by Sarah Cadigan-Fried: SIL Open Font License 1.1 (the
  licence files are in `site/fonts/`).
- Pines and meadow by Luis Zuno (ansimuz), and item pictures by Henrique Lazarini (7Soul1): CC0.
