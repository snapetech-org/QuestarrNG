#!/bin/sh
set -e

# ──────────────────────────────────────────────────────────────
# PUID / PGID handling (LinuxServer.io / *-arr convention)
# Allows the container to run with the host user's UID/GID
# so that mounted volumes have correct ownership.
# ──────────────────────────────────────────────────────────────

PUID=${PUID:-1000}
PGID=${PGID:-1000}
UMASK=${UMASK:-022}

echo "───────────────────────────────────────"
echo "  Questarr — Starting container"
echo "  PUID: ${PUID}"
echo "  PGID: ${PGID}"
echo "  UMASK: ${UMASK}"
echo "───────────────────────────────────────"

umask "$UMASK"

# Rootless deployments set the container UID/GID in their runtime security
# context. Keep the same data-path checks and umask, but skip account changes
# and chown operations that require root.
if [ "$(id -u)" -ne 0 ]; then
  CURRENT_UID=$(id -u)
  CURRENT_GID=$(id -g)
  if [ "$CURRENT_UID" != "$PUID" ] || [ "$CURRENT_GID" != "$PGID" ]; then
    echo "ERROR: the container is running as ${CURRENT_UID}:${CURRENT_GID}, but PUID/PGID are ${PUID}:${PGID}."
    echo "  Configure the container user to match PUID/PGID, or set those variables to the container's UID/GID."
    exit 1
  fi

  if [ -z "$SQLITE_DB_PATH" ]; then
    export SQLITE_DB_PATH="/app/data/sqlite.db"
  fi

  if [ ! -d /app/data ] || [ ! -w /app/data ]; then
    echo "ERROR: the current user cannot write to /app/data."
    echo "  Prepare the mounted data volume with the configured UID/GID before starting rootless."
    exit 1
  fi

  if [ -f "$SQLITE_DB_PATH" ] && [ ! -w "$SQLITE_DB_PATH" ]; then
    echo "ERROR: the current user cannot write to existing database file ${SQLITE_DB_PATH}."
    echo "  Fix the database file ownership or permissions on the host."
    exit 1
  fi

  # A non-root user may be unable to create the default log beside the app.
  # Keep an explicit LOG_FILE authoritative and use the writable data volume as fallback.
  if ! { [ -w /app/server.log ] || { [ ! -e /app/server.log ] && [ -w /app ]; }; }; then
    export LOG_FILE_FALLBACK="/app/data/server.log"
  fi

  exec "$@"
fi

# Adjust the questarr group GID if it differs from PGID
CURRENT_GID=$(id -g questarr)
if [ "$CURRENT_GID" != "$PGID" ]; then
  echo "Updating questarr group GID from ${CURRENT_GID} to ${PGID}"
  groupmod -o -g "$PGID" questarr
fi

# Adjust the questarr user UID if it differs from PUID
CURRENT_UID=$(id -u questarr)
if [ "$CURRENT_UID" != "$PUID" ]; then
  echo "Updating questarr user UID from ${CURRENT_UID} to ${PUID}"
  usermod -o -u "$PUID" questarr
fi

# Ensure the data directory exists and key directories are owned by the correct user
mkdir -p /app/data

QUESTARR_UID=$(id -u questarr)
QUESTARR_GID=$(id -g questarr)

# Only chown /app/data if the directory itself or any nested file/dir has wrong ownership.
# Scanning recursively catches post-restore trees where the top-level inode matches but
# inner files were created by a different host UID/GID.
# BusyBox find lacks -quit; head stops after the first mismatched path.
if find /app/data \( ! -user "$QUESTARR_UID" -o ! -group "$QUESTARR_GID" \) -print 2>/dev/null | head -n 1 | grep -q .; then
  echo "Setting ownership of /app/data to questarr:questarr"
  chown -R questarr:questarr /app/data
fi

# Verify the questarr user can actually write to /app/data before dropping privileges.
# If this fails, the DB would crash at startup with an unhelpful SQLite error.
if ! su-exec questarr test -w /app/data 2>/dev/null; then
  echo "ERROR: questarr (UID ${QUESTARR_UID}) cannot write to /app/data."
  echo "  The chown above may have failed due to filesystem restrictions (e.g. rootless Docker, NFS)."
  echo "  Fix on the host: sudo chown -R ${QUESTARR_UID}:${QUESTARR_GID} ./data"
  echo "  Or match the data directory's owner by setting PUID/PGID in your compose environment."
  exit 1
fi

# If the database file already exists, verify it is writable too.
# A recursive chown on the directory won't help if the file itself has a mode like 400.
if [ -z "$SQLITE_DB_PATH" ]; then
  export SQLITE_DB_PATH="/app/data/sqlite.db"
fi
_DB_FILE="$SQLITE_DB_PATH"
if [ -f "$_DB_FILE" ] && ! su-exec questarr test -w "$_DB_FILE" 2>/dev/null; then
  echo "ERROR: questarr (UID ${QUESTARR_UID}) cannot write to existing database file ${_DB_FILE}."
  echo "  Fix on the host: sudo chown ${QUESTARR_UID}:${QUESTARR_GID} \"${_DB_FILE}\""
  exit 1
fi

# Drop root privileges and exec the CMD as questarr
exec su-exec questarr "$@"
