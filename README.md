# QuestarrNG

Discover PC games, track what you own and follow requests from discovery to import in a self-hosted library.

> Keep the service on a trusted network during setup. Back up the database and check folder permissions before enabling automatic processing.

[Install](guides/installation-and-configuration.md#installation) · [First game](#first-game) · [Releases](https://github.com/snapetech-org/QuestarrNG/releases) · [Configuration](guides/installation-and-configuration.md#configuration) · [Security](docs/SECURITY.md) · [Help](guides/installation-and-configuration.md#troubleshooting) · [All guides](guides/README.md)

## Why this fork?

QuestarrNG builds on [Questarr](https://github.com/Doezer/Questarr). It adds platform-aware library views, play tracking, post-processing, RomM imports and connections to Playnite and SeerrNG. For requests from SeerrNG, use the QuestarrNG image that includes its provider routes. Review the [fork changes](docs/FORK_CHANGES.md) for the full comparison.

<a href="docs/readme/library.webp"><img src="docs/readme/library.webp" width="100%" alt="QuestarrNG game covers filtered by PC platform with ratings, years and play status" /></a>

[Notification preferences on mobile](docs/screenshots/notification-preferences-mobile.png)

## Install or upgrade

| Platform or task | Instructions |
| --- | --- |
| Docker on x86-64 or ARM64 Linux | [Image and Compose setup](guides/installation-and-configuration.md#installation) · [Configuration](guides/installation-and-configuration.md#configuration) |
| Windows | [Windows installer](guides/installation-and-configuration.md#windows-installer) · [Published files](https://github.com/snapetech-org/QuestarrNG/releases) |
| Existing setup | [Backups](docs/BACKUPS.md) · [Migration](docs/MIGRATION.md) · [Database choices](docs/DATABASE.md) |
| Other deployments | [Installation reference](docs/INSTALLATION.md) · [Release classification](docs/RELEASE_CLASSIFICATION.md) |

For a reproducible deployment, pin a release. The `dev` image follows development. Check the [release history](docs/CHANGELOG.md) before changing an existing database. Older PostgreSQL installations have their own migration requirements.

## First game

Open the Web UI at `http://localhost:5000` if using the default local port. Configure the metadata provider and verify the platform for one known title. Check whether you already own the selected edition before connecting an indexer or requesting a download.

| Task | Guide |
| --- | --- |
| Explore a platform | [Discovery](docs/DISCOVER.md) and [screenshots](guides/discovery-and-library.md#screenshots) |
| Connect services | [SeerrNG](guides/discovery-and-library.md#seerrng-integration) and [client compatibility](docs/DOWNLOADERS_COMPATIBILITY.md) |
| Check imported files | [Import processing and file safety](guides/discovery-and-library.md#import-processing-and-file-safety) |
| Find a failed request | [Troubleshooting](guides/installation-and-configuration.md#troubleshooting) and [diagnostics](docs/DIAGNOSTICS.md) |
| Build an integration | [API](docs/API.md) and [architecture](docs/ARCHITECTURE.md) |

## Support and development

Include the build version, integration and failing step when reporting an issue. Redact private URLs, provider keys and account details. See the [roadmap](guides/development-and-provenance.md#roadmap) for planned work and [upstream resolution notes](guides/development-and-provenance.md#upstream-issue-and-pr-resolution) for the origin of inherited changes. [Acknowledgments](guides/development-and-provenance.md#acknowledgments) · [Contributing](guides/development-and-provenance.md#contributing)

<a id="table-of-contents"></a>

## Guides

<a id="choosing-a-release-and-its-extras"></a><a id="discover-games"></a><a id="downloads-queue"></a><a id="import-processing-and-file-safety"></a><a id="library"></a><a id="list-of-features"></a><a id="rss--xrelto-feeds"></a><a id="screenshots"></a><a id="seerrng-integration"></a><a id="settings"></a><a id="snapetech-questarrng-fork"></a><a id="statistics"></a><a id="supported-indexersdownloaders"></a><a id="what-this-fork-adds"></a><a id="wishlist--release-calendar"></a>

**[Discovery and library](guides/discovery-and-library.md)**

<a id="casaos"></a><a id="configuration"></a><a id="cosmos-cloud"></a><a id="docker-compose"></a><a id="getting-help"></a><a id="home-assistant-add-on"></a><a id="installation"></a><a id="kubernetes-helm"></a><a id="option-1-quick-start-direct-docker"></a><a id="option-2-docker-compose-more-detailed"></a><a id="project-security--documentation"></a><a id="proxmox-ve-lxc"></a><a id="publish-a-docker-image-on-demand"></a><a id="reverse-proxy--subdirectory-deployment"></a><a id="troubleshooting"></a><a id="umbrel"></a><a id="unraid"></a><a id="update-to-latest-version-for-docker"></a><a id="windows-installer"></a>

**[Installation and configuration](guides/installation-and-configuration.md)**

<a id="acknowledgments"></a><a id="contributing"></a><a id="contributors"></a><a id="legal-disclaimer"></a><a id="license"></a><a id="local-security-scanning"></a><a id="roadmap"></a><a id="tech-stack"></a><a id="upstream-issue-and-pr-resolution"></a>

**[Development and provenance](guides/development-and-provenance.md)**

[Changelog](docs/CHANGELOG.md) · [Attribution](UPSTREAM_ATTRIBUTION.md) · [License](LICENSE) · [Issues](https://github.com/snapetech-org/QuestarrNG/issues)
