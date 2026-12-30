[QuestarrNG](../README.md) / [Guides](README.md) / Installation and configuration

# Installation and configuration

- [Installation](#installation)
  - [Option 1: Quick start (direct Docker)](#option-1-quick-start-direct-docker)
  - [Option 2: Docker Compose (more detailed)](#option-2-docker-compose-more-detailed)
  - [Publish a Docker image on demand](#publish-a-docker-image-on-demand)
  - [Windows (installer)](#windows-installer)
  - [Proxmox VE (LXC)](#proxmox-ve-lxc)
  - [UNRAID](#unraid)
  - [CasaOS](#casaos)
  - [Umbrel](#umbrel)
  - [Cosmos Cloud](#cosmos-cloud)
  - [Kubernetes (Helm)](#kubernetes-helm)
  - [Home Assistant Add-on](#home-assistant-add-on)
- [Configuration](#configuration)
  - [Docker compose](#docker-compose)
  - [Update to latest version for Docker](#update-to-latest-version-for-docker)
  - [Reverse proxy / subdirectory deployment](#reverse-proxy--subdirectory-deployment)
- [Troubleshooting](#troubleshooting)
  - [Getting Help](#getting-help)
- [Project Security & Documentation](#project-security--documentation)

## Installation

Docker is the easiest way to deploy QuestarrNG with all dependencies included.
SQLite is the default database; PostgreSQL is available as an optional backend.
See [docs/DATABASE.md](../docs/DATABASE.md) before configuring PostgreSQL.

The optional Windows installer runs QuestarrNG as a Windows service and bundles
its service host as a self-contained .NET 10 LTS executable. QuestarrNG itself is
a Node.js application; the installer does not require a separate .NET runtime.
Version-tag releases include the Windows x64 installer and a SHA-256
checksum on the GitHub release page.

**Supported architectures:** released QuestarrNG Docker images are published for
`linux/amd64` and `linux/arm64`, so the app runs on a Raspberry Pi 4/5 with a
64-bit OS, other 64-bit ARM SBCs, and ARM-based NAS boxes as well as on x86
hardware. Docker selects the right architecture automatically — the commands
below are identical on every platform. Both images build a native RARLAB UnRAR
7.23 executable, so RAR/RAR5 and multi-volume imports work on ARM64 as well as
amd64. (32-bit ARM, e.g. `armv7`/a 32-bit OS on Raspberry Pi 3 and earlier, is
not supported. The [Home Assistant add-on](#home-assistant-add-on) is
`amd64`-only.)

### Option 1: Quick start (direct Docker)

```bash
mkdir -p ./data
docker run -d -p 5000:5000 --user "$(id -u):$(id -g)" \
  -e PUID="$(id -u)" -e PGID="$(id -g)" \
  -v ./data:/app/data --name questarrng ghcr.io/snapetech-org/questarrng:latest
```

The `main`, `master`, `latest`, and
`stable` production aliases move together when a validated versioned release
is published. A push to `main` does not publish a release image. Each release
also keeps its exact semantic-version tag, such as `2.1.1`. To update a Compose install,
run `docker compose pull && docker compose up -d`.

### Option 2: Docker Compose (more detailed)

1. **Use the [`docker-compose.yml`](https://github.com/snapetech-org/QuestarrNG/blob/main/docker-compose.yml) file from the repo or create a minimal one.** It pulls the published GHCR image and does not need a `.env` file for the default SQLite setup:

   ```yaml
   services:
     app:
       image: ghcr.io/snapetech-org/questarrng:latest
       user: "${PUID:-1000}:${PGID:-1000}"
       ports:
         - "5000:5000"
       volumes:
         - ./data:/app/data
       environment:
         - SQLITE_DB_PATH=/app/data/sqlite.db
       restart: unless-stopped
   ```

2. **Start the application:**

   ```bash
   mkdir -p ./data
   PUID="$(id -u)" PGID="$(id -g)" docker compose up -d
   ```

3. **Access the application:**
   Open your browser to `http://localhost:5000`

If port `5000` is already in use, the repository Compose file lets you change
the host-side port while keeping the app on its internal port:

```bash
HOST_SIDE_PORT=5100 docker compose up -d
```

Then open `http://localhost:5100`. If you use the minimal Compose example
above, change its port mapping from `5000:5000` to `5100:5000`; the left side
is the host port and the right side is the port inside the container.

For compatibility, a `PORT` value in the Compose `.env` file sets both sides
when neither split variable is set. For example, `PORT=5201` maps
`5201:5201` and makes the app listen on `5201`. Explicit
`HOST_SIDE_PORT` and `CONTAINER_INTERNAL_SIDE_PORT` values take precedence,
so you can still expose a different host port without changing the port inside
the container.

The image runs as a non-root user by default. Set `PUID` and `PGID` to the
owner of the mounted data directory; the Compose file uses those values as the
container user. Existing installs keep their data and should set these values
to the current owner. For a read-only container filesystem, drop all Linux
capabilities, and block privilege escalation, use the
[`docker-compose.hardened.yml`](../docker-compose.hardened.yml) overlay. It runs
the app as the configured `PUID:PGID` directly, so prepare the bind-mounted
`./data` directory with that ownership before starting it.

4. **Optional — use Postgres instead of SQLite:**

   Questarr uses SQLite by default and needs no database configuration. If you
   would rather run it against Postgres, use the bundled compose file:

   ```bash
   ./scripts/deploy-postgres.sh
   ```

   The helper creates a URL-safe password on first run, saves it privately in
   the git-ignored `.env.postgres` file, and reuses it on later deploys. The
   database is created by Compose and Questarr applies schema migrations during
   startup, so no manual migration step is needed for normal installs/upgrades.

   Questarr automatically creates and persists its credentials-encryption key
   under `./data/secrets/credentials.key`; the bundled Compose setup does not
   need a separate key value. Keep `./data` mounted and include that key file in
   protected backups. See [docs/DATABASE.md](../docs/DATABASE.md) for multi-instance
   PostgreSQL setups.

   Switching an existing SQLite install to Postgres does not move your data —
   run `scripts/sqlite-to-pg.ts` to bring your library across. See
   [docs/DATABASE.md](../docs/DATABASE.md).

   To switch a current optional-Postgres install back to SQLite, the database
   guide also includes a safe copy command. The old pre-v1.1 PostgreSQL
   migration procedure remains separate because it handles a different schema.

### Publish a Docker image on demand

Maintainers can publish a fresh image without waiting for the scheduled build:
open **Actions → [Deploy Web App](../.github/workflows/deploy.yml) → Run workflow**
and choose `production`, `dev`, or `test`. A custom image tag is optional; the
workflow summary lists the tags it created and prints a matching `docker pull`
command. Production builds include ARM64; for other environments, ARM64 and the
Windows installer are optional builds. The workflow runs its dependency and
license checks before publishing.

GitHub Actions supplies the `GITHUB_TOKEN` used to publish to GHCR. Application
credentials belong in the runtime environment where the container is deployed,
not in repository workflow secrets; see [Environment variables](../docs/SECRETS.md).
`HOST` defaults to `0.0.0.0` for container networking. For a bare-metal install
with a reverse proxy on the same host, set `HOST=127.0.0.1` to restrict access.

### Windows (installer)

<details>
<summary><b>Install via the Windows installer (.exe)</b></summary>

Prefer running Questarr as a native Windows service instead of Docker? Download
`QuestarrSetup-<version>-windows-x64.exe` from the
[latest QuestarrNG release](https://github.com/snapetech-org/QuestarrNG/releases/latest) and
run it. The installer bundles Node.js, installs Questarr as a Windows service
(`Questarr.Service.exe`), and starts it automatically — open
`http://localhost:5000` once it finishes.

</details>

### Proxmox VE (LXC)

<details>
<summary><b>Deploy as a Proxmox LXC container — no Docker</b></summary>

Run this **on your Proxmox VE host**, as `root`, to create an LXC container with Questarr installed
and running as a `systemd` service:

```bash
bash -c "$(curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' https://raw.githubusercontent.com/snapetech/QuestarrNG/main/scripts/proxmox/questarr-lxc.sh)"
```

The script picks the next free container ID, downloads a Debian template if needed, creates an
unprivileged container, builds Questarr from source, and prints the URL to open. Every prompt has a
default, so you can accept them all and be done in a few minutes.

Update later with `pct exec <ctid> -- update`.

See [docs/PROXMOX.md](../docs/PROXMOX.md) for non-interactive installs, sizing guidance, configuration,
and troubleshooting.

</details>

### UNRAID

<details>
<summary><b>Install via an Unraid user template</b></summary>

The upstream **Questarr** Community Apps entry uses the upstream image and
does not include this fork's SeerrNG integration routes. Use the
[QuestarrNG fork template](../unraid/questarr.xml)
for `ghcr.io/snapetech-org/questarrng:latest`. QuestarrNG works as a standalone
game manager; SeerrNG integration is optional. For package or integration
support, use the [SeerrNG issue tracker](https://github.com/snapetech-org/seerrng/issues).

Unraid 6.10 and later no longer has the **Template repositories** field. Add
the local user template from the Unraid terminal:

```bash
wget -O /boot/config/plugins/dockerMan/templates-user/questarrng.xml \
  https://raw.githubusercontent.com/snapetech-org/QuestarrNG/main/unraid/questarr.xml
```

1. In Docker, choose **Add Container** and select the **QuestarrNG** user template.
2. Set your **Data Path** (default `/mnt/user/appdata/questarrng`), **PUID**/**PGID**, and HTTP port (default `5000`).
3. Set the **Game Library** and **Downloads** paths to the folders shared with your download client. The game
   library is mounted at `/data` inside the container. Under **Settings → Path
   Mappings**, set **Local Path** to `/data` and **Remote Path** to the exact
   path reported by the download client.
4. Apply, then open `http://<unraid-host>:5000` to access the UI.

The image runs as a non-root user. The template maps that user to `99:100` by
default; make sure the mounted folders are writable by that ID. If you change
PUID/PGID, update the template's **Extra Parameters** `--user` value to match.

</details>

### CasaOS

<details>
<summary><b>Install via Custom Install (AppFile)</b></summary>

1. Open the **App Store** and click **Custom Install**.
2. Click the **import** icon (top right) and paste this URL:
   `https://raw.githubusercontent.com/snapetech/QuestarrNG/main/casaos/docker-compose.yml`
3. Review the mounts — by default `/DATA/AppData/questarr` holds Questarr's data and
   `/DATA/Downloads` is mounted at `/data` so Questarr can import finished downloads. If you keep
   that second mount, add a matching entry under **Settings → Path Mappings**.
4. Click **Install**, then open Questarr from the CasaOS dashboard (port `5000`).

</details>

### Umbrel

<details>
<summary><b>Install via Community App Store</b></summary>

1. In umbrelOS, open the **App Store**.
2. Click the **⋮** menu (top right) → **Community App Stores**.
3. Add this repository URL: `https://github.com/snapetech-org/QuestarrNG`
4. Open the **Snapetech** store and install **QuestarrNG** (app ID `doezer-questarr`, retained for existing installs), then open it from
   your dashboard (`http://umbrel.local:5000`).

</details>

### Cosmos Cloud

<details>
<summary><b>Install as a ServApp</b></summary>

1. Open **Market Place → Custom Install** (or **Servapps → Add**).
2. Paste this URL:
   `https://raw.githubusercontent.com/snapetech/QuestarrNG/main/cosmos/questarr.cosmos-compose.json`
3. Fill in the install form: **Data folder**, optional **Library folder** (the root your download
   client writes into, mounted at `/data`), and `PUID`/`PGID`.
4. Install. Cosmos creates the route `questarr.<your-server-hostname>` and handles HTTPS for you.

</details>

### Kubernetes (Helm)

<details>
<summary><b>Install with the bundled Helm chart</b></summary>

A Helm chart lives in [`charts/questarr`](../charts/questarr). Each version-tag
release attaches a packaged chart and SHA-256 checksum to its GitHub release.
There is no Helm repository yet; you can install from a repository clone:

```bash
git clone https://github.com/snapetech-org/QuestarrNG.git
cd QuestarrNG
helm install questarr charts/questarr --namespace questarr --create-namespace
```

Then port-forward (or enable the Ingress) and open the UI:

```bash
kubectl port-forward -n questarr svc/questarr 5000:5000
```

Questarr keeps its state in a single SQLite database on a ReadWriteOnce volume, so the
chart never runs more than one replica. See [`charts/questarr/README.md`](../charts/questarr/README.md)
for the full option reference — persistence, media mounts, secrets, Ingress and
subdirectory deployments.

</details>

### Home Assistant Add-on

<details>
<summary><b>Install as a Home Assistant add-on</b></summary>

You can install Questarr as a Home Assistant add-on from this repository:

1. In Home Assistant, open **Settings → Add-ons → Add-on Store**.
2. Click the menu (⋮) and choose **Repositories**.
3. Add this repository URL: `https://github.com/snapetech-org/QuestarrNG`
4. Install the **Questarr** add-on and start it.
5. Open `http://<home-assistant-host>:5000` to access the UI.

The add-on stores its application state in Home Assistant's persistent `/data`
volume and runs as UID/GID `1000:1000`; it does not expose PUID/PGID settings or
a separate media-library mount. On startup, a narrowly scoped helper corrects
ownership inside `/data` and checks that it is writable. A wrong or read-only
volume binding still needs to be corrected in the host configuration. See the
[add-on operations notes](../questarr/README.md).

</details>

Platform definitions live in the repository; mount and port behavior varies by installer. See
[docs/HOME_SERVER_APPS.md](../docs/HOME_SERVER_APPS.md) for platform-specific details.

## Configuration

1. **First-time setup:**

- Create your admin account
- Configure the IGDB credentials

Once logged-in:

- Configure indexers
- Add downloaders
- Add games!

See the upstream [Configuration Wiki](https://github.com/Doezer/Questarr/wiki/Configuring-the-application#configure-app-behavior-in-settings--general) for more detailed info.

<details>
<summary><b>Getting IGDB API Credentials</b></summary>

IGDB provides game metadata (covers, descriptions, ratings, release dates, etc.).

1. Go to [Twitch Developer Console](https://dev.twitch.tv/console)
2. Log in with your Twitch account (create one if needed)
3. Click "Register Your Application"
4. Fill in:
   - **Name**: Questarr (or any name)
   - **OAuth Redirect URLs**: `http://localhost` (not used, but required)
   - **Category**: Application Integration
5. Click "Create"
6. Copy your **Client ID** and **Client Secret**
7. Add them to your `.env` file

</details>

<details>
<summary><b>Upgrading from v1.0 (PostgreSQL)</b></summary>

If you are upgrading from an older version that used PostgreSQL, you need to migrate your data.

The migration tooling was removed in v1.5.0 and is now run from the archived
**v1.4.2** release. Follow [docs/MIGRATION.md](../docs/MIGRATION.md), which inlines
the pinned compose file and links the sources by tag permalink.

> This is only for **pre-v1.1 PostgreSQL** installations. Running Questarr _on_
> PostgreSQL as an opt-in backend is a separate feature — see
> `docs/DATABASE.md`.

See [docs/MIGRATION.md](../docs/MIGRATION.md) for more details.

</details>

<details>
<summary><b>Advanced usage</b></summary>

### Docker compose

This is mainly for users who want the latest commit (e.g when trying out fixes for an issue) or contributing users.

1. **Clone the repository:**

```bash
git clone https://github.com/snapetech-org/QuestarrNG.git
cd QuestarrNG
```

1. **Configure the application:**
   Edit `docker-compose.yml` directly if you need to setup a specific environment.

1. **Build and start the containers:**

```bash
docker-compose up -d
```

1. **Access the application:**
   Open your browser to `http://localhost:5000`

### Update to latest version for Docker

Your database content will be kept.

```bash
git pull
docker-compose down
docker-compose build --no-cache
docker-compose up -d
```

### Reverse proxy / subdirectory deployment

Want to serve Questarr from a path like `https://xxx.domain.com/Questarr`
instead of its own subdomain? Set `QUESTARR_BASE_PATH=/Questarr` on the
container (or in `.env` for npm installs) and point your reverse proxy at it
— no rebuild required. See [docs/REVERSE_PROXY.md](../docs/REVERSE_PROXY.md) for
full setup instructions (nginx, Traefik, Caddy).

Behind any reverse proxy, also set `TRUST_PROXY=1` so rate limits see real
client IPs (see the same doc).

</details>

## Troubleshooting

See the upstream [Troubleshooting Wiki](https://github.com/Doezer/Questarr/wiki/Troubleshooting)

If you lose the local account password, an operator can reset it from the
QuestarrNG host or container with the [password-recovery CLI](../docs/PASSWORD_RECOVERY.md).

If you run into an issue, go to the **Logs** page and click **Send Logs** before reporting it — it makes diagnosing the problem much easier.

### Getting Help

- **Issues**: [GitHub Issues](https://github.com/snapetech-org/QuestarrNG/issues)
- **Discussions**: [GitHub Discussions](https://github.com/snapetech-org/QuestarrNG/discussions)
- **Discord**: [Join our Server](https://discord.gg/STkp86wP9F)

## Project Security & Documentation

- [OIDC sign-in setup, account admission, and recovery](../docs/oidc-authentication.md)
- [Shared OIDC provider catalog and setup links](https://github.com/snapetech-org/seerrng/blob/main/docs/maintainers/oidc-provider-catalog.md) · [cross-project contract](https://github.com/snapetech-org/seerrng/blob/main/docs/maintainers/oidc-cross-project-template.md)
- [What changed in the fork](../docs/FORK_CHANGES.md) summarizes the maintained additions since the upstream baseline.
- [Import processing and security scans](../docs/IMPORTS.md) explains RomM routing, archive handling, and optional malware checks.
- Start with [docs/GITHUB_DOCUMENTATION.md](../docs/GITHUB_DOCUMENTATION.md) for the full documentation map.

[All guides](README.md) · [Back to QuestarrNG](../README.md)
