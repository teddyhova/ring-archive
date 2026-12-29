# RING ARCHIVE v4.9.111 — gated staging deployment

## Current staging build

The existing Render service deploys from the private staging repository on changes to main. The new-service setup below applies to fresh installations. Keep the same password and origin when deploying an update.

Run `python event_cards.py` before `python verify_release.py` or a local app start. Docker runs both steps. The compiler unpacks `ring_archive_foundation.sqlite.gz` in a temporary directory, checks the original database checksum, then builds `event_catalog.sqlite` in a temporary directory and replaces the derived file only after validation. The foundation stays unchanged. Commit the reviewed JSON and code along with the release manifest. The generated database stays out of Git.

The 4.9.111 compiler reads source-linked additions in `records.json.gz`. This release retains every one of the 10,952 previous match routes and adds 87 matches and results across 16 cards (13 new editions and three previously empty listings). The public catalog now has 4,194 wrestler identities, 11,039 matches, 9,241 results, 1,876 editions, 118 championship guides and 7,244 reigns. Of 1,876 editions, 1,745 have matches, 19 link to shared cards and 112 are empty. A documented complete broadcast and a partial card are labeled separately from footage availability.

This release adds 59 sourced profile biographies, 33 official wrestler portrait references, 42 event-sourced wrestler identities, and 59 documented reign records. It adds 71 publisher video links (25 full-match listings and 46 highlights) and links one already-indexed recording to its exact match. New recordings carry source, type, playback review status and runtime where known in both the match viewer and catalog API. The external publishers control availability; a listed full match is not a claim of successful playback. Two time-limited NJPW listings expire on January 10, 2027 at 09:00 UTC. Search-only fallback controls across YouTube, Dailymotion and Bilibili are not counted as footage.

Watch Tonight filters by actual listed recording runtime, including entrances where present, rather than bell-to-bell duration. Untimed recordings and expired sources are excluded from the time-filtered list. Verify the 15/30/60 controls, exact route links, title history and wrestler profile sources. The staging gate and browser-local preferences are unchanged.

## Previous staging build (4.9.110)

The 4.9.110 release added 3,646 matches, 172 reign records, 119 portrait references, 26 bios, photo carousels, discovery tools and career milestones. It had 10,952 matches and 9,154 results; time filters used bell duration.

## Previous staging build (4.9.109)

This release adds 189 matches and records outcomes for 9 previously linked matches. The new card data includes WrestleMania 42, SummerSlam 2026 and Final Battle editions through 2026. The database now has 7,306 matches across 1,027 populated editions. A populated edition may still be partial. Of the matches, 21 keep their independent database identifiers and library controls for Wrestle Kingdom on January 4, 2023 and Death Before Dishonor 2021. The other 7,285 retain the site's match URL format.

The 25 WWE clips are external highlight links. The catalog also links the existing full WrestleMania recording for Lesnar and Femi. Playback and regional availability depend on the publisher. Keep results separate from reigns. No reign rows changed. The Final Battle 2026 six-woman match has conflicting reports about title status, and uncertain names remain unlinked.

## Checking a release

For release testing, verify the directory counters, the Night 2 and title filters, hidden results, watch progress, wrestler profile links, both database cards and the preserved 2023 Final Battle URLs. Run `smoke_test.py` against the gated app. Roll back by redeploying the prior commit. The foundation requires no migration or restoration.

**Not a public launch.** Do not deploy until you have reviewed redistribution rights for the published snapshot, images and publisher links. No private Studio files, research queue, credentials or personal backups should ever go in the hosting repository. This package uses a read-only published database copy with the review queue and publication log removed. The full source database remains in Studio. The staging site requires HTTP Basic authentication (username `reviewer`, your chosen non-blank password (a strong unique password is recommended)). Never commit the password. Use HTTPS for all remote access. This is a temporary reviewer gate, not an administrator account system.

## Render (recommended first staging host)
1. Create a **private** Git repository containing only the files in this deployment package; not the cumulative release archive. Run `python verify_release.py` locally. Do not run `--create` to bypass a failed check.
2. In Render, choose New > Blueprint, connect that repository and inspect the proposed free web service. Alternatively choose Docker web service, free instance, manual deployments, `/healthz` health check. Do not add a persistent disk.
3. Set `RA_STAGING_PASSWORD` in Render's secret environment settings. Choose your own password; a strong unique password is recommended. Do not reuse an account password. No other credentials required.
4. Deploy manually only after approval. Render supplies HTTPS and an onrender.com address. Open that address and enter `reviewer` and the secret. The health endpoint and robots file intentionally require no authentication, and reveal no catalog content.
5. Run `python smoke_test.py https://YOUR-SERVICE.onrender.com` with the password supplied in the local process environment. Do not paste passwords into command history. Check playback, mobile, personal-library transfer and content rights before sharing any staging access.

Free services spin down after 15 idle minutes; quotas and cold starts apply. A paid instance is optional, not selected. Cloud Run is a possible later Docker host (costs may apply); GitHub Pages cannot execute the Python/SQLite API. See https://render.com/docs/free and https://render.com/docs/blueprint-spec.

## Local equivalent
With Python and dependencies installed: set `RA_STAGING_PASSWORD` in your shell environment, then `gunicorn -c gunicorn.conf.py --bind 127.0.0.1:10000 host_app:application` on Linux/macOS/WSL. The regular Windows standalone/local preview remains separate. Docker build and execution require Docker, internet and the base image. Do not expose a local staging server on a public interface without HTTPS.

## Repeatable update / rollback
- Keep the private Studio master snapshot and publication ledgers outside the hosting repository. Run the prior release's approved publication utility locally; back up SQLite first. Never edit the hosted SQLite file.
- Produce a fresh sanitized copy using the release builder, compare stable route IDs/indexes, counts and checksums, then run tests. For future releases update the versioned filename, manifest allowlist and smoke assertions together. Manifest is a consistency check, not a digital signature.
- Commit the complete public snapshot and application together to a private repository; tag the verified commit. Manual deploy; smoke test before inviting reviewers. Never publish the private cumulative ZIP.
- On failure, redeploy the previous verified commit/image in Render; verify its manifest and repeat smoke tests. No live database mutation is needed. Preserve the same origin to retain browser-local data; export a library backup before any host change. A rollback can make newer database-only references temporarily unavailable, so retain backups.
- Deployment is password-gated only in this build. Public launch requires a later explicit change, a full security/accessibility review, content-rights review, and real-device/live-media tests. No cloud personal-library sync or server-side user accounts exist.

## QA gate
Do not remove staging authentication or deploy publicly until content rights, remote HTTPS, live playback, real-device accessibility and the documented review queue are cleared.

## v4.9.90 acceptance gate
Run `python smoke_test.py https://YOUR-SERVICE.onrender.com --report Staging_Acceptance.json` locally after manual deployment. The prompt hides the password if it is not already set in the process environment; no credentials are written into the report. The test refuses redirects and remote plaintext HTTP, verifies certificate trust using the system CA store, and checks compression, authentication, read-only boundaries and the exact catalog release. Keep the report outside the hosting repository. A successful smoke test is necessary but not sufficient for launch: review live media, actual phones, rights and accessibility separately. The Docker context allowlist was corrected to include the current HTML and the Blueprint explicitly quotes `'off'` to avoid YAML boolean parsing. Free Render is appropriate for staging only.

## v4.9.91 media content batch
The published database and original HTML snapshot are unchanged. `mass_media.js` is a checksum-verified overlay injected when the staging server starts. New records are external publisher links, not playback-verified embeds.

## v4.9.92 media batch 2
New full match, full event, interview and documentary listings extend the existing media overlay. Only direct publisher video pages are included; playback and access are not certified. Historical SQLite data is unchanged.

## v4.9.93 media batch 3
Adds publisher-listed classic WCW, ROH and ECW matches, a Nitro episode, documentaries and independent interviews. External links only; playback and access not certified. Historical SQLite and base HTML are unchanged.

## v4.9.94 media batch 4
Adds women's wrestling listings from TNA, WWE, STARDOM and independent publishers. STARDOM channel directory sources are provisional external links; playback and access remain unverified. Historical SQLite and base HTML unchanged.

## v4.9.95 media batch 5
Adds 24 official publisher-listed storyline compilations and seven curated rivalry watch timelines. The timelines distinguish full matches, other video, and historical milestones with no confirmed free recording. Playback and regional access are not certified. Historical SQLite and the base HTML are unchanged.

## v4.9.96 official photo galleries
The existing Discover hero stays intact. Adds three manual, source-credited slideshows to Discover, corresponding promotion overviews, and the WrestleMania XL and Slammiversary 2025 event editions. Images are referenced on official publisher origins and are not copied into the hosting package. Public use remains subject to the project’s content-rights review. Catalog data is unchanged.

Adds official images to all seven watch timelines, including clearly labeled publisher match covers when ringside photos weren't confirmed. Also adds two AEW images and a Final Resolution 2025 gallery on the TNA overview and event edition.

## v4.9.97 editorial front end
Discover uses a publisher-photo event lead with direct edition links and credits. Rivalry timelines lead the index with compact, photo-backed rows; older chapter guides remain available. Adds 13 publisher-hosted images across WrestleMania 41, AEW events and TNA Rebellion 2026. No changes to the historical catalog or published database.

## v4.9.98 sitewide publication redesign
Introduces a shared masthead and responsive top-level navigation, quieter type and color, restrained directory and video cards, and consistent profile, event, match and history surfaces. The mobile navigation drawer, database routes, watch links, browser-local library and spoiler mode remain in place. The separately verified theme files ship with the same gated release. No catalog or authentication changes.

Editorial rule: counts belong next to filter results or in a compact metadata row. Avoid oversized number callouts and decorative stat cards; preserve the underlying metric and any navigation action.

## v4.9.99 typography and title wrapping
Use the system sans-serif at medium or semibold weights instead of heavy serif headlines. Let headlines reflow at word boundaries; size the Discover headline to its actual column and stack the feature before the side-by-side layout gets cramped. Keep the photo, caption, source credit and carousel controls intact. Catalog and access are unchanged.

The Discover page now uses a Featured Events section instead of the standalone photo galleries. Its publisher-credited images link to existing Royal Rumble 2025, Full Gear 2025, and Bound For Glory 2025 edition pages. Existing galleries on applicable event, promotion and rivalry pages remain. No photos are copied into the release.

Featured Events now rotates a verified nine-edition pool. The three daily cards (one each for WWE, AEW, and TNA) use the America/New_York date, are shared by visitors, and never repeat an edition on consecutive days. The selection is build-time data with no extra API, database writes or scheduled hosting job; open Discover pages check for the next date every fifteen seconds and after becoming visible. Pool additions should have a populated edition, publisher-hosted image and a direct source credit.

## v4.9.100 championship card art
Adds 46 visually checked photos or publisher images of actual title belts to the Championship History cards. Uses exact archive title IDs to prevent swapping historical and modern lineages. Photo source is linked in each matching guide. Cards without verified photos or with failed image loads retain a neutral fallback. Photos are linked to publisher hosts, not copied into this release. Championship records, homepage, and access are unchanged.

## v4.9.101 expanded championship belt coverage
Adds 23 source-verified title belt images, including close crops of the actual belts in official champion photos. 69 of the 109 cards now have an image. Crops are rendered in CSS over the publisher’s original and do not store copies. Blank matches retain a neutral fallback. No catalog or access changes.

## v4.9.102 NJPW championship belt coverage
Adds NJPW’s own title-history art for all 10 NJPW cards, including separate images for the IWGP Heavyweight and IWGP World Heavyweight lineages. Each guide links directly to NJPW’s corresponding title history. Overall coverage is 79 of 109 cards. No photo copies, catalog changes, or access changes.

## v4.9.103 final championship art pass
Adds 29 title images, and includes the ten NJPW images from v4.9.102. Coverage: 108 of 109 visible cards. Publisher photographs and archival references are distinguished. Archived versions are mapped to exact titles and time periods, with credits and any applicable license links on title guides. No catalog, access, or live site changes are needed for this candidate. Publisher links and archival sources are not a public redistribution clearance.


### v4.9.104: Final AJW championship photo

All 109 visible championship cards now have sourced belt art. The All Japan Women’s AJW Tag Team Championship uses a focused in-card crop of the Tokyo Sports photograph published by Number Web, credited on the detail page. That photo documents Rie Tamada and Yumi Fukawa’s December 4, 1995 title win, and shows the actual Japanese national tag belt, not the separate WWWA World Tag Team belt. No database/catalog changes.

### v4.9.105: Recommended Matches

Adds nine sourced recommendations to 15 wrestler profiles. Does not change the catalog, spoiler-safe mode, or password-protected staging access.

### v4.9.106: Watch Hub event chapters

Adds 20 route-matched timestamp links for WWE Vault's WrestleMania III (12)
and SummerSlam 1991 (8) broadcasts in the existing Full shows & chapters
filter, separate from standalone full matches. Opens the source at its
chapter time. Does not embed, advance watch progress, or change the catalog,
release access, or previously deployed recommendations. Publisher chapters
may include entrances or introductions. YouTube controls playback.

### v4.9.107: Curated Watch Hub source expansion

Adds exact-route publisher and authorized partner links in WWE, AEW, NJPW
and ROH. Select at most one full-match listing and one official highlight
per bout. Publisher listings, tested media and external playback are
distinct. Never add a search to the viewing count or call related content
a match. Search fallback is displayed only when the scoped match has no
other recordings. External sources may reveal results or restrict access.
No catalog, profile identity, results, or access-setting changes.

### v4.9.108: Rivalry timeline order

Each of the seven timelines now shows its published video entries and
historical milestones in one stable date order. Keeps original dates,
URLs, galleries, route placements and spoiler-safe behavior.
