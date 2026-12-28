# What Questarr needs before QuestarrNG can disappear

**Last checked: December 28, 2026.**

QuestarrNG is a fork of [Questarr](https://github.com/Doezer/Questarr). It began because [SeerrNG](https://github.com/snapetech-org/seerrng) needed a PC game
library it could request from. Questarr has since built that connection itself,
using the same contract, and has taken in some of our work.

**This is the fork closest to retiring.** The original reason for it is almost gone.
The biggest thing in the way is moving existing data, which doesn't work today.

## How this was checked

We compared QuestarrNG [`b3cf014`](https://github.com/snapetech-org/QuestarrNG/commit/b3cf014af468) with Questarr
[`91f917f`](https://github.com/Doezer/Questarr/commit/91f917f450f6) (December 28, 2026), including their database tables and
API addresses. We also ran the official Questarr 1.7.3 container and connected
SeerrNG's own client to it, with no changes to either.

We then opened a copy of a QuestarrNG data folder with that same Questarr release.

We had no IGDB login for the test, so searches came back empty and no real game was
downloaded.

## The gates

| What a replacement must provide                                                                             | Does Questarr have it?                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SeerrNG can connect,** with a key limited to requests.                                                    | **Yes.** SeerrNG connected with a request-only key and accepted contract version 2.                                                                                                                                                                                               |
| **Follow and cancel a request.**                                                                            | **Yes.** Status, the failure reason, and cancelling all worked from SeerrNG.                                                                                                                                                                                                      |
| **Search, request, retry, and deliver files.**                                                              | **Partly.** All are built, and the addresses answered. A complete request through to a delivered file still needs a run with IGDB and a downloader.                                                                                                                               |
| **Choose the operating system and processor type.**                                                         | **Partly.** The operating system guides the search. The processor type is saved but not used.                                                                                                                                                                                     |
| **Browse deep into the catalog.**                                                                           | **Partly.** Browsing stops after 100 results.                                                                                                                                                                                                                                     |
| **Match games by Steam ID.**                                                                                | **No.** Library checks use IGDB IDs only.                                                                                                                                                                                                                                         |
| **Private game lists.**                                                                                     | **No.** No lists.                                                                                                                                                                                                                                                                 |
| **RAWG and HowLongToBeat.**                                                                                 | **Partly.** Play-time estimates come from IGDB. Neither service is connected.                                                                                                                                                                                                     |
| **OpenID Connect sign-in.**                                                                                 | **No.** Not present.                                                                                                                                                                                                                                                              |
| **A translated interface.**                                                                                 | **No.** English only. See below.                                                                                                                                                                                                                                                  |
| **PostgreSQL, Real-Debrid, TorBox, AllDebrid, Hydra, Playnite, RomM, malware scanning, Proxmox, and Helm.** | **Yes.** All present in its code.                                                                                                                                                                                                                                                 |
| **A Windows service.**                                                                                      | **Yes.** Its Windows installer sets one up.                                                                                                                                                                                                                                       |
| **A way to move over.**                                                                                     | **No.** **Don't try this yet.** Questarr 1.7.3 won't start on QuestarrNG 2.4.4's database. It stops on a missing `notes` column, after already changing the file. Both apps changed the same tables in different ways. An importer, or a matching database upgrade, would fix it. |

### What QuestarrNG is missing

Questarr has moved ahead in places. It stores game manuals, notes, soundtracks,
hardware profiles, and planned play sessions, none of which
QuestarrNG has.

## Languages

Questarr is English only and has no translation system. QuestarrNG offers English
and 35 translations, including Latin American Spanish, Canadian French, both
Chinese scripts, European and Brazilian Portuguese, and right-to-left Arabic,
Persian, and Hebrew. All 3,601 messages have an entry in each one; a few technical
names stay in English on purpose. The translations are machine-drafted and have
not been reviewed by native speakers.

Along with moving data, this is the clearest reason to keep the fork.

## Keeping this page current

Check each gate against the parent's current code or release before changing its
answer, and update the date, revision, and language counts at the same time.
