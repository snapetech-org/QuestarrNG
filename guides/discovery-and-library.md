[QuestarrNG](../README.md) / [Guides](README.md) / Discovery and library

# Discovery and library

- [Snapetech QuestarrNG fork](#snapetech-questarrng-fork)
- [What this fork adds](#what-this-fork-adds)
- [List of features](#list-of-features)
- [Screenshots](#screenshots)

## Snapetech QuestarrNG fork

QuestarrNG is Snapetech's maintained fork of
[Doezer/Questarr](https://github.com/Doezer/Questarr). It keeps the upstream
game-management foundation and adds a substantial set of fork-maintained
features: platform-aware discovery and library views, richer play tracking,
post-processing and RomM imports, Playnite and SeerrNG integrations, optional
PostgreSQL, and hardened multi-architecture releases. See
[What changed in QuestarrNG](../docs/FORK_CHANGES.md) for the overview and
[the changelog](../docs/CHANGELOG.md) for the release-by-release history.

Use `ghcr.io/snapetech-org/questarrng:latest` or the Compose file in this
repository for the latest published release. The `main`, `master`,
`latest`, and `stable` tags all point to the same most recently
published stable image. The `dev` tag tracks main-branch builds. Semantic-version
tags pin one exact release.
The upstream Questarr image does not contain the SeerrNG provider routes. The
fork image is published for `linux/amd64` and `linux/arm64`.

Support QuestarrNG on [Ko-fi](https://ko-fi.com/snapetech).

![Questarr Logo](../images/Questarr_Logo-nobg.png)

A video game management application inspired by the -Arr apps (Sonarr, Radarr, Prowlarr...) and GamezServer. Track and organize your video game collection with automated discovery and download management.

[![Library screenshot](../images/Screenshots/library.png)](../images/Screenshots/library.png)

[![GHCR](https://img.shields.io/badge/container-ghcr.io%2Fsnapetech-org%2Fquestarrng-blue?logo=github&logoColor=white)](https://github.com/orgs/snapetech-org/packages/container/package/questarrng)
[![GitHub release](https://img.shields.io/github/v/release/snapetech/QuestarrNG)](https://github.com/snapetech-org/QuestarrNG/releases)
[![License](https://img.shields.io/github/license/snapetech/QuestarrNG)](https://github.com/snapetech-org/QuestarrNG/blob/main/COPYING)
[![CI](https://github.com/snapetech-org/QuestarrNG/actions/workflows/ci.yml/badge.svg)](https://github.com/snapetech-org/QuestarrNG/actions/workflows/ci.yml)
[![Code Scanning](https://github.com/snapetech-org/QuestarrNG/actions/workflows/sast.yml/badge.svg)](https://github.com/snapetech-org/QuestarrNG/security/code-scanning)
[![Last commit](https://img.shields.io/github/last-commit/snapetech/QuestarrNG)](https://github.com/snapetech-org/QuestarrNG/commits/main)

⭐ Star us on GitHub — your support motivates us a lot! 🙏😊

[![Discord](https://img.shields.io/badge/Discord-Join%20Us-7289da?logo=discord&logoColor=white)](https://discord.gg/STkp86wP9F)
[![Share](https://img.shields.io/badge/share-000000?logo=x&logoColor=white)](https://x.com/intent/tweet?text=Check%20out%20QuestarrNG%20on%20GitHub:%20https://github.com/snapetech-org/QuestarrNG%20%23gaming%20%23selfhosted)

## What this fork adds

QuestarrNG continues to share its foundation with upstream Questarr. We
maintain a separate fork for the versioned SeerrNG provider and the standalone
library, acquisition, and deployment capabilities described in the
[fork guide](../docs/FORK_CHANGES.md).
[What Questarr needs before QuestarrNG can disappear](../docs/FORK_RETIREMENT.md)
lists what is left before this fork can retire.

- **A richer game library:** platform-scoped discovery and filters, local
  library scanning, a Playing page with journal entries, milestones, screenshots
  and Steam achievements, personal game lists, update availability, and DLC and
  expansion details.
- **A complete acquisition path:** Prowlarr and Torznab/Newznab search,
  Hydra-format JSON catalogs, optional RAWG discovery, file-type filtering,
  release scoring, direct torrent/NZB downloads, configurable release
  selection, download monitoring, automated post-processing, safer archive
  extraction, and optional VirusTotal or ClamAV checks before import.
- **External library workflows:** mapped RomM imports, a Playnite extension
  for library sync and request-to-download, and a versioned SeerrNG catalog and
  PC acquisition API.
- **More deployment choices:** optional PostgreSQL alongside the default
  SQLite setup, multi-architecture images, a Windows service installer, and
  rootless container configurations with release attestations.
- **A more accessible interface:** English plus 35 translated locales,
  regional date and number formats, and right-to-left layout support.

The [fork changes guide](../docs/FORK_CHANGES.md) summarizes these additions and
their release history. The [documentation map](../docs/GITHUB_DOCUMENTATION.md)
links to setup, integration, API, database, and security guides.

## List of features

| Feature                     | Description                                                                                                                                                                                                                                                                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Backlog management**      | Track collection status, ratings, and notes; make private game lists; and distinguish available updates from ordinary search results. The **Playing** page adds journal notes, milestones, screenshots, and Steam achievements, with crack status, DLC, and expansion details on each game.                                                 |
| **Game Discovery**          | Browse popular, new, and upcoming titles via IGDB or optional RAWG, follow RSS and xREL.to feeds, or sync a Steam wishlist. Per-platform **Root folder / Scan Disk** discovers games already on disk. Game details can show HowLongToBeat estimates for close title matches.                                                                |
| **Search & Filter**         | Search by genre, platform, and keyword; filter torrent results by verified file extensions; and use public Hydra-format catalogs. Release scoring, preferred groups/platforms, and blacklists help narrow results. A Platforms setting scopes discovery, library views, downloads, and imports, with optional visibility filters.           |
| **Download Management**     | Send releases to a configured downloader or download torrent/NZB files directly. Choose updates and small extras, rank results with saved scoring profiles, then monitor and post-process downloads. Includes password-protected archive handling, optional VirusTotal/ClamAV scanning, and experimental BYOK matching with TypeSafe's Jev. |
| **Real-time Notifications** | In-app alerts for releases and downloads, plus external notifications to 100+ providers via [Apprise](https://github.com/caronc/apprise).                                                                                                                                                                                                   |
| **Rich Game Metadata**      | Details enriched with IGDB, optional RAWG, Steam, HowLongToBeat, PCGamingWiki, and NexusMods, including trending mods where available.                                                                                                                                                                                                      |
| **Localization**            | Use the interface in English or one of 35 translated locales, with regional date and number formatting and right-to-left layout support.                                                                                                                                                                                                    |
| **Statistics**              | Review collection and download statistics, with sharing to Discord where supported.                                                                                                                                                                                                                                                         |
| **Security Focused**        | General security hardening and SSL support — see [SECURITY.md](../docs/SECURITY.md) for the reporting and deployment hardening process.                                                                                                                                                                                                        |
| **Deployment**              | Install through Unraid, CasaOS, Umbrel, Cosmos Cloud, Home Assistant, Windows, or Kubernetes; use published amd64/arm64 images and optional rootless container settings.                                                                                                                                                                    |
| **Integrations**            | Connect Playnite, RomM, and SeerrNG using the documented integration paths.                                                                                                                                                                                                                                                                 |
| **Design**                  | Clean, minimalist, dark-first UI built with mobile usage in mind.                                                                                                                                                                                                                                                                           |

Can't decide what to play? Click **Pick a game** in your Library for
[Backlog roulette](../docs/BACKLOG_ROULETTE.md): draw a game, roll again, or mark it as Playing.

### Choosing a release and its extras

When a main release has updates, Questarr opens a bundle choice with updates
selected by default. Smaller extras are shown as optional, unchecked choices
when their measured size is no more than 25% of the main release. Larger extras
and extras with unknown sizes are not suggested, and **Download game only**
remains available. See [the release-selection guide](../docs/DOWNLOAD_RECOMMENDATIONS.md)
for the full behavior and the reason for the size cutoff.

### Supported Indexers/Downloaders

- Sync indexers from [Prowlarr](../docs/INDEXERS.md).
- G4u.to: the site offers an API to VIP members, which can be used in Questarr.

| Indexers                   | Downloaders                                                                             |
| -------------------------- | --------------------------------------------------------------------------------------- |
| Torznab protocol (Torrent) | - qBittorent<br>- Transmission<br>- rTorrent<br>- Deluge<br>- Synology Download Station |
| Newznab protocol (Usenet)  | - Sabnzbd<br>- Nzbget                                                                   |
| G4U.to                     | Same as Newznab                                                                         |

### SeerrNG integration

QuestarrNG provides SeerrNG with an IGDB catalog and request-scoped PC-game
acquisition through a versioned, authenticated integration API. The contract
keeps SeerrNG's request ID and selected OS/architecture attached to QuestarrNG's
tracked game and download records. See [docs/API.md](../docs/API.md) for the
catalog, status, retry, cancellation, and imported-file streaming routes.
Cancellation stops only downloads safely correlated to the SeerrNG request;
completed files remain on disk, and ambiguous active downloads are refused. If
Questarr restarts during a handoff before recording its download, it pauses the
request for a duplicate-download check before retrying or cancelling. The retry
or cancel endpoint returns `409` with `confirmationRequired` until the caller
checks the download queue/history and sends `confirmNoExistingDownload: true`.
QuestarrNG 2.1.1's provider advertises contract v2 and preserves exact IGDB
request identity, verified Steam ownership, and community play-time estimates.
It supports authenticated multi-file bundles and can stage Real-Debrid
downloads locally before import. The wider interface is available in English
and 35 translated locales with regional date and number formatting.
Emulation acquisition remains unsupported. See the
[compatibility guide](../docs/SEERRNG-INTEGRATION.md#current-capability-status).

**Editions, selected content, and discovery.** The same API now lets SeerrNG
list a game's editions and the content each links, request only the expansions
or add-ons a person selected (or a complete edition), and find games by theme,
game mode, perspective, genre, and language. Content IGDB does not describe is
reported as unknown instead of guessed, an edition request is met only by
releases that name that edition, and an add-on request only by releases that
name it or a complete bundle. For a game already in your library the selected
content is searched for without changing what you own. Handshake flags:
`editions`, `discover`, `wantedContent`. Routes and the request `selection`
field are in [docs/API.md](../docs/API.md#seerrng-content-selection-contract-v2).

### Import processing and file safety

Post-processing can move, copy, hardlink, or symlink completed downloads into
your PC library, unpack supported archives, or route matched ROM imports into
RomM folders. Optional VirusTotal hash checks and ClamAV scans run before
unpacking or import. The [import guide](../docs/IMPORTS.md) explains RomM routing
and scanner setup; [Library Import](../docs/LIBRARY_IMPORT.md) covers folder
discovery, import history, and recovery. Pending-import recovery stays with the
account that owned the original game: other accounts cannot see, skip, or relink
that download, and a relink target must belong to the same account.

## Screenshots

<details closed>
<summary><b>👀 See the app in action</b></summary>

### Library

Your central hub for recent activity, collection overview and downloading available games. Manage your owned and wanted games.

<a href="../images/Screenshots/library.png"><img src="../images/Screenshots/library.png" /></a>

<p float="left">
  <a href="../images/Screenshots/game_details.png"><img src="../images/Screenshots/game_details.png" width="49%" /></a>
  <a href="../images/Screenshots/download_modal.png"><img src="../images/Screenshots/download_modal.png" width="49%" /></a>
</p>

### Wishlist & Release calendar

Manage your wanted games and when they release.

<p float="left">
  <a href="../images/Screenshots/wishlist.png"><img src="../images/Screenshots/wishlist.png" width="49%" /></a>
  <a href="../images/Screenshots/calendar.png"><img src="../images/Screenshots/calendar.png" width="49%" /></a>
</p>

### Discover Games

Browse and find new games to add to your collection. Download from a game’s details to add it as Wanted and send a release to your downloader.

<a href="../images/Screenshots/discover.png"><img src="../images/Screenshots/discover.png" /></a>

#### RSS & xRel.to feeds

Discover releases through [RSS feeds](../docs/RSS.md) and xREL.to, with IGDB matching.

<p float="left">
  <a href="../images/Screenshots/rss.png"><img src="../images/Screenshots/rss.png" width="49%" /></a>
  <a href="../images/Screenshots/xrelto.png"><img src="../images/Screenshots/xrelto.png" width="49%" /></a>
</p>

### Downloads Queue

Monitor your downloaders' active downloads and history.

<a href="../images/Screenshots/downloads.png"><img src="../images/Screenshots/downloads.png" /></a>

### Statistics

Check out your library statistics.

<a href="../images/Screenshots/stats.png"><img src="../images/Screenshots/stats.png" /></a>

### Settings

Configure indexers, downloaders, and application preferences.

<p float="left">
  <a href="../images/Screenshots/indexers.png"><img src="../images/Screenshots/indexers.png" width="49%" /></a>
  <a href="../images/Screenshots/downloaders.png"><img src="../images/Screenshots/downloaders.png" width="49%" /></a>
</p>

<a href="../images/Screenshots/settings.png"><img src="../images/Screenshots/settings.png" /></a>

</details>

[All guides](README.md) · [Back to QuestarrNG](../README.md)
