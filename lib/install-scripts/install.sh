#!/usr/bin/env bash
# Kerynex CLI installer
# Usage: curl -fsSL https://kerynex.codectn.com/install.sh | bash
#
# Environment variables:
#   KERYNEX_INSTALL_DIR  — override install directory (default: ~/.local/bin)
#   KERYNEX_RELEASES_URL — override the HTTPS release manifest URL

set -euo pipefail

RELEASES_URL="${KERYNEX_RELEASES_URL:-__RELEASES_URL_PLACEHOLDER__}"
INSTALL_DIR="${KERYNEX_INSTALL_DIR:-$HOME/.local/bin}"
BINARY_NAME="kerynex-cli"

# ── Helpers ──

info()  { printf '\033[1;34m%s\033[0m\n' "$*"; }
ok()    { printf '\033[1;32m%s\033[0m\n' "$*"; }
err()   { printf '\033[1;31mError: %s\033[0m\n' "$*" >&2; exit 1; }

need_cmd() {
  command -v "$1" >/dev/null 2>&1 || err "Required command not found: $1"
}

# Validate that the releases URL was injected at build time.
validate_releases_url() {
  case "$RELEASES_URL" in
    *PLACEHOLDER*|"")
      err "This install script was not built correctly (missing releases URL)."
      ;;
  esac
}

# ── Detect OS / Arch ──

detect_platform() {
  local os arch

  case "$(uname -s)" in
    Linux*)  os="linux" ;;
    Darwin*) os="macos" ;;
    MINGW*|MSYS*|CYGWIN*) os="windows" ;;
    *) err "Unsupported OS: $(uname -s)" ;;
  esac

  case "$(uname -m)" in
    x86_64|amd64)  arch="x86_64" ;;
    arm64|aarch64) arch="arm64" ;;
    *) err "Unsupported architecture: $(uname -m)" ;;
  esac

  PLATFORM="${os}"
  ARCH="${arch}"
}

# ── Fetch release metadata ──

fetch_release() {
  need_cmd curl
  need_cmd python3
  case "$RELEASES_URL" in https://*) ;; *) err "Expected HTTPS metadata." ;; esac
  local details
  details=$(curl --proto '=https' --proto-redir '=https' --max-time 30 -fsSL "$RELEASES_URL" |
    python3 -c '
import json, re, sys
from urllib.parse import urlsplit
raw = sys.stdin.buffer.read(1048577)
if len(raw) > 1048576:
    sys.exit("Release metadata too large.")
release = json.loads(raw)
version = release.get("version", "")
if version == "0.0.0" or not re.fullmatch(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}", version):
    sys.exit("No valid release available.")
matches = [a for a in release["assets"] if a["platform"] == sys.argv[1]
           and a["arch"] == sys.argv[2]]
if len(matches) != 1 or matches[0].get("available") is not True:
    sys.exit("Expected one matching archive.")
asset = matches[0]
size = asset.get("size_bytes")
if type(size) is not int or not 0 < size <= 128 * 1024 * 1024:
    sys.exit("Invalid archive size.")
checksum = asset.get("checksum_sha256", "")
url = asset["download_url"]
parsed = urlsplit(url)
if not re.fullmatch(r"[a-fA-F0-9]{64}", checksum):
    sys.exit("Missing or invalid SHA-256.")
if not (parsed.scheme == "https" and parsed.hostname and parsed.username is None and not parsed.query and not parsed.fragment
        and not re.search(r"[\s\x00-\x1f]", url) and parsed.path.endswith(".zip" if sys.argv[1] == "windows" else ".tar.gz")):
    sys.exit("Invalid archive URL.")
print(version, checksum.lower(), size, url)
' "$PLATFORM" "$ARCH") || err "Cannot load a verified release for $PLATFORM/$ARCH."
  read -r VERSION CHECKSUM SIZE DOWNLOAD_URL <<< "$details"
}

install() {
  mkdir -p "$INSTALL_DIR"
  tmpdir=$(mktemp -d "$INSTALL_DIR/.kerynex-install.XXXXXXXX")
  trap 'rm -rf -- "$tmpdir"' EXIT
  if [ "$PLATFORM" = windows ]; then BINARY_NAME=kerynex-cli.exe; fi
  local archive_path="$tmpdir/package" bin_path="$tmpdir/$BINARY_NAME"
  curl --proto '=https' --proto-redir '=https' -fsSL --max-time 300 --max-filesize "$SIZE" -o "$archive_path" "$DOWNLOAD_URL"
  python3 - "$archive_path" "$CHECKSUM" "$bin_path" "$SIZE" "$PLATFORM" "$ARCH" <<'CHECK'
import hashlib, hmac, os, shutil, sys, tarfile, zipfile
archive, checksum, output, size, platform, arch = sys.argv[1:]
if os.path.getsize(archive) != int(size):
    sys.exit("Archive size mismatch.")
with open(archive, "rb") as file:
    digest = hashlib.sha256()
    for chunk in iter(lambda: file.read(1024 * 1024), b""):
        digest.update(chunk)
if not hmac.compare_digest(digest.hexdigest(), checksum):
    sys.exit("Checksum mismatch.")

name = os.path.basename(output)
with open(output, "xb") as binary:
    if name.endswith(".exe"):
        with zipfile.ZipFile(archive) as bundle:
            entries = [e for e in bundle.infolist() if e.filename == name]
            if len(entries) != 1 or not 0 < entries[0].file_size <= 256 * 1024 * 1024:
                sys.exit("Expected one CLI executable.")
            with bundle.open(entries[0]) as source:
                shutil.copyfileobj(source, binary)
    else:
        with tarfile.open(archive, "r:gz") as bundle:
            entries = [e for e in bundle if e.name == name]
            if len(entries) != 1 or not entries[0].isfile() or not 0 < entries[0].size <= 256 * 1024 * 1024:
                sys.exit("Expected one CLI executable.")
            with bundle.extractfile(entries[0]) as source:
                shutil.copyfileobj(source, binary)
    binary.flush()
    os.fsync(binary.fileno())
# Reject a correctly hashed archive built for the wrong CPU or OS.
with open(output, "rb") as binary:
    header = binary.read(64)
    arm = arch == "arm64"
    if platform == "macos":
        valid = header[:4] == b"\xcf\xfa\xed\xfe" and int.from_bytes(header[4:8], "little") == (0x100000c if arm else 0x1000007)
    elif platform == "linux":
        valid = header[:6] == b"\x7fELF\x02\x01" and int.from_bytes(header[18:20], "little") == (183 if arm else 62)
    else:
        binary.seek(int.from_bytes(header[60:64], "little"))
        pe = binary.read(6)
        valid = header[:2] == b"MZ" and pe[:4] == b"PE\0\0" and int.from_bytes(pe[4:6], "little") == (0xaa64 if arm else 0x8664)
    if len(header) != 64 or not valid:
        sys.exit("Executable architecture mismatch.")
os.chmod(output, 0o755)
os.replace(output, os.path.join(os.path.dirname(os.path.dirname(output)), name))
CHECK

  ok "Installed Kerynex CLI v${VERSION} to ${INSTALL_DIR}/${BINARY_NAME}"

  # Ensure INSTALL_DIR is in PATH — auto-add to shell profile if needed.
  case ":$PATH:" in
    *":${INSTALL_DIR}:"*)
      # Already in PATH, nothing to do.
      ;;
    *)
      local line="export PATH=\"${INSTALL_DIR}:\$PATH\""
      local profile=""

      # Detect the right profile file.
      if [ -n "${ZSH_VERSION:-}" ] || [ "$(basename "${SHELL:-}")" = "zsh" ]; then
        profile="$HOME/.zshrc"
      elif [ -n "${BASH_VERSION:-}" ] || [ "$(basename "${SHELL:-}")" = "bash" ]; then
        # Prefer .bashrc on Linux, .bash_profile on macOS.
        if [ -f "$HOME/.bash_profile" ]; then
          profile="$HOME/.bash_profile"
        else
          profile="$HOME/.bashrc"
        fi
      elif [ -f "$HOME/.profile" ]; then
        profile="$HOME/.profile"
      fi

      if [ -n "$profile" ]; then
        # Only append if not already present.
        if ! grep -qF "$INSTALL_DIR" "$profile" 2>/dev/null; then
          echo "" >> "$profile"
          echo "# Added by Kerynex CLI installer" >> "$profile"
          echo "$line" >> "$profile"
          info "Added ${INSTALL_DIR} to PATH in ${profile}"
          info "Restart your terminal or run: source ${profile}"
        fi
        # Also export for the current session.
        export PATH="${INSTALL_DIR}:$PATH"
      else
        echo ""
        info "Could not detect shell profile. Add this to your shell config manually:"
        echo ""
        echo "  $line"
      fi
      ;;
  esac
}

# ── Main ──

main() {
  info "Kerynex CLI Installer"
  echo ""
  detect_platform
  validate_releases_url
  fetch_release
  install
  echo ""
  ok "Done! Run 'kerynex-cli --version' to verify."
}

main
