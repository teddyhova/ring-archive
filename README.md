# RING ARCHIVE

Start with a wrestler, find an opponent or event, and follow the match through to a recording, a result, or a championship change. Full matches and highlights are labeled separately from historical cards. Publishers control playback and regional availability.

Version **4.9.111** covers 4,194 wrestlers, 11,039 matches and 1,876 event editions across 16 promotions. The championship archive tracks 7,244 reigns across 118 titles. Some cards are incomplete.

## Run locally with Docker

From the repository root, build the image and start the viewer on your computer.

```sh
docker build -t ring-archive .
docker run --rm -p 127.0.0.1:10000:10000 -e RA_STAGING_PASSWORD ring-archive
```

Before running the second command, set `RA_STAGING_PASSWORD` in the same terminal to a password you choose for local use. In PowerShell, use `$env:RA_STAGING_PASSWORD = Read-Host "Local viewer password"`. In Bash, use `read -rs -p "Local viewer password " RA_STAGING_PASSWORD && export RA_STAGING_PASSWORD`. Keep it out of version control.

Open [the local viewer](http://127.0.0.1:10000) and sign in as `reviewer` with that password. The viewer stores preferences in your browser. To stop it, press Ctrl+C in the terminal.

## Check the catalog

Docker builds and verifies the catalog automatically. To check the data separately, use Python 3.13 with SQLite FTS5 support.

```sh
python event_cards.py
python verify_release.py
```

The compiler unpacks the compressed SQLite foundation in a temporary directory and checks its original SHA-256 digest before applying the reviewed event and archive records. The verifier checks file hashes, database integrity, row counts and match routes against [the release manifest](release_manifest.json). The generated `event_catalog.sqlite` stays local.

To test a running viewer, run `python smoke_test.py http://127.0.0.1:10000` in another terminal. The script prompts for the password if needed.

The HTML file is a base template. The Python application adds the current data, interface and search API. See [deployment notes and release history](DEPLOYMENT.md) for the password-protected staging configuration.
