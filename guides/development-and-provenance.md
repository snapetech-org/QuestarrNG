[QuestarrNG](../README.md) / [Guides](README.md) / Development and provenance

# Development and provenance

- [Tech Stack](#tech-stack)
- [Roadmap](#roadmap)
- [Upstream issue and PR resolution](#upstream-issue-and-pr-resolution)
- [Contributing](#contributing)
- [Legal Disclaimer](#legal-disclaimer)
- [License](#license)
- [Acknowledgments](#acknowledgments)
- [Local security scanning](#local-security-scanning)

## Tech Stack

![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=flat&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=flat&logo=tailwind-css&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-43853D?style=flat&logo=node.js&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-07405E?style=flat&logo=sqlite&logoColor=white)
[![Node.js](https://img.shields.io/badge/Node.js-22.19%2B-339933?logo=node.js&logoColor=white)](../package.json)
[![language](https://img.shields.io/badge/language-TypeScript-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![OS](https://img.shields.io/badge/OS-linux%2C%20windows%2C%20macOS-0078D4)](installation-and-configuration.md#installation)
[![CPU](https://img.shields.io/badge/CPU-amd64%2C%20arm64-FF8C00)](installation-and-configuration.md#installation)

- **APIs**: IGDB (game metadata), Torznab/Newznab (indexer search), PCGamingWiki, NexusMods, xREL.to
- **AIs usage**:
  - Claude and Github Copilot are used for AI-Assisted coding, internal code reviews, PR cleanup. Eventually automated coding and troubleshooting for small tasks and bug reports.
  - Gemini & Codex are used for automated code reviews, and brainstorming from time to time (as well as Perplexity for this usage).
  - Google Jules is used for light periodical refactoring.

## Roadmap

The original upstream roadmap is now partly delivered and partly superseded by
fork work. Post-processing, indexer links, optional PostgreSQL, RomM import
routing, the Playnite and SeerrNG integrations, and Real-Debrid downloads are
shipped. The remaining product proposals are version-aware game upgrades,
additional direct-download providers, importing owned Steam or GOG libraries,
and possible Gameyfin or user-defined webhook integrations. The maintained
[PRD](../docs/PRD.md) marks what is shipped, what remains, and which ideas have no
delivery commitment. The [UI localization roadmap](../docs/localization-roadmap.md)
tracks current language and calendar coverage, plus the remaining screen-level
translation and RTL work.

## Upstream issue and PR resolution

QuestarrNG is reviewing the complete history of [Doezer/Questarr issues and pull
requests](../docs/upstream-resolution/README.md), including closed issues, merged
PRs, and closed unmerged PRs. The goal is to implement missing actionable
behavior in this fork, verify behavior that already exists, and record a
source-backed disposition for every item. Upstream maintainers decide whether
to accept changes or close their issues and PRs.

The [campaign overview](../docs/upstream-resolution/README.md) links to the full
[audit and evidence process](../docs/upstream-resolution/AUDIT-PROCESS.md), the
[per-item ledger](../docs/upstream-resolution/ledger.json), the generated
[1,163-item inventory](../docs/upstream-resolution/inventory.md), and each batch's
[validation evidence](../docs/upstream-resolution/evidence/). After Batch 83, the
ledger records 690 verified, 224 superseded, 14 not applicable, six
implemented-but-unverified, zero needing implementation, and 229 unreviewed
records. Batch 83 reviewed PRs #942–943, issue #944, and PRs #945–949. It
bounded recursive game-file scans and made partial results clear in the Files
tab. See the [campaign overview](../docs/upstream-resolution/README.md),
[the Batch 83 validation record](../docs/upstream-resolution/evidence/validation-batch-83.md),
and the [Batch 82 validation record](../docs/upstream-resolution/evidence/validation-batch-82.md).
QuestarrNG does not require DCO sign-off trailers. See the current
[contribution attribution policy](../DCO.md) for licensing responsibility and
AI-assisted contribution disclosure.

## Contributing

- See [.github/CONTRIBUTING.md](../.github/CONTRIBUTING.md) for guidelines on how to contribute to this project.
- See [DCO.md](../DCO.md) for the contribution attribution policy.
- See [MAINTAINERS.md](../docs/MAINTAINERS.md) for how repository access and release permissions are managed.

### Contributors

<a href="https://github.com/snapetech-org/QuestarrNG/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=snapetech/QuestarrNG" />
</a>

Made with [contrib.rocks](https://contrib.rocks).

## Legal Disclaimer

QuestarrNG is a self-hosted game manager designed solely for organizing, tracking, and automating game libraries using user-provided data and metadata APIs (such as IGDB). QuestarrNG does not host, distribute, or provide any copyrighted game content, ROMs, or download links. It is a technology-neutral tool: any indexers, download clients, or sources you configure are chosen and operated entirely by you. You are solely responsible for ensuring that your use of QuestarrNG, and any content you access or download through third-party services you configure, complies with all applicable laws and the terms of service of those third parties.

## License

GPL-3.0-only - see [COPYING](../COPYING) for the full license text.

## Acknowledgments

- Inspired by [Sonarr](https://sonarr.tv/) and [GamezServer](https://github.com/05sonicblue/GamezServer)
- Game metadata powered by [IGDB API](https://www.igdb.com/)
- UI components from [shadcn/ui](https://ui.shadcn.com/)
- Security scanning supported by [Snyk](https://snyk.io) through the Snyk Open Source program
- AI code reviews by [CodeRabbit](https://coderabbit.ai), free for open source
- This project is tested with BrowserStack

## Local security scanning

Run `./scripts/security-scan-local.sh` for local Semgrep CE and the Trivy scanners that fit this repository. The installed pre-commit hook runs Semgrep on staged source/config files only; Trivy runs on demand or in CI. See [security-scanning.md](../docs/security-scanning.md). Use `./scripts/update-security-tools.sh` to refresh local scanner data and the Trivy database.

[All guides](README.md) · [Back to QuestarrNG](../README.md)
