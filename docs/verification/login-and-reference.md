# Login, cache and reference verification

Tested main at `980a745`. The deployed app.js matched the Git blob byte for byte.

## Live login and update

- Fresh Chromium and Firefox sessions opened the profile picker. Before selection, the sampled animation frames showed no signed-in shell. The three profile buttons had identical background and border colors, and focus was on main. Linux WebKit also opened the picker and reached Home. Its frame sample was too sparse for a flash assessment.
- An isolated persistent Chromium profile first ran a local replay of release `b0bb6e2` under the production origin. The actual version 16 service worker installed its cache. Using the lesson controls, the test completed INTRO01 and saved a note under Bhavana, then closed the browser.
- The same profile reopened against live GitHub Pages with the old worker controlling the first navigation. The picker remained neutral. The live version 17 worker installed, the version 16 cache disappeared, and the lesson still displayed the saved note and completion after reload. Sainath had no corresponding completion.
- A separate failure test held the app script and then failed its download. While stalled, the live shell stayed hidden. On failure, the deployed handler exposed the header and main. The proposed change keeps a neutral recovery screen, with Retry. The local regression test interrupts app.js and profiles.js separately and successfully retries both.

## Other checks

- One cold Chromium run through the test proxy with 4× CPU slowdown, 150 ms added latency and 1.6 Mbps download reached the first sampled visible picker at 9.73 s. The click-to-Home-and-transition-complete interval was 2.53 s. Two sampled frame intervals exceeded 50 ms, with a maximum of 117 ms. These are end-to-end lab observations. Network, JS and animation time are included.
- Automated axe checks found inaccessible naming on the greeting and mobile profile control. After the changes, the same checks found no violations on the picker or Home at 390 CSS pixels. Native screen-reader announcements require separate testing.
- Followed all 14 distinct external source links in the introduction and curriculum data. Thirteen returned a documentation shell with HTTP 200. The IBM destination returned HTTP 403 from this environment. Full article content was not validated.
- The reader regression exercised the lesson, diagram, simulator, SQL verification, return, sign-out and profile selection paths at four viewport widths.

## Reference data

Compared the first 12 distinct read tokens and first 12 distinct write tokens shown for each recovered SQL candidate with all 1,713 restored base-table names, ignoring case. The dictionary catalog and restored manifest contained the same set of base-table names.

The [820-name inventory](inferred-names.csv) lists every original unmatched display token, the number of distinct source candidates displaying it, and one example candidate ID. None matched a base table verbatim. Of those tokens, 68 start with a temporary-table marker, 41 with a variable marker and 35 also occur as names in recovered CREATE VIEW declarations. The remaining 676 lack a base-table match. A recovered declaration alone does not establish that a view was installed. In object 3811 the source specifically reads V$SESSION, previously truncated to V. The complete identifier matches the restored catalog and the corrected link was opened successfully.

The detailed dictionary omits 32 tables. The restored EAM116_VAN export has column and key metadata for all 32, sourced by scripts/export_eam_backup.py from INFORMATION_SCHEMA and sys catalog views. The 31 invoice sequence tables have seq_nextvalue and seq_dummy. sysdiagrams has five columns. All 32 have recorded primary keys and zero outbound foreign keys. The browser check opened each table from dictionary search and verified the displayed column names and primary key against the full manifest. This establishes the restored snapshot only.

## Outstanding

Native Safari, physical phones and tablets, native screen-reader testing, live two-client sync and offline reconciliation, on-device performance measurements, remaining control combinations and an independent check of external article content are outstanding. The live build examined had no configured Supabase endpoint. Recheck interrupted startup on Pages after the fix deploys.
