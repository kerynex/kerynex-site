<p align="center">
  <img src="public/kerynex.svg" width="88" height="88" alt="Kerynex">
</p>

<h1 align="center">Kerynex Website</h1>

<p align="center">Maintain the Chinese and English website, developer guides and downloads. Next.js serves the site and the build scripts generate API reference data from Protobuf.</p>

<p align="center"><a href="README.md">简体中文</a> · English</p>

[Quick start](#quick-start) · [Edit content](#edit-content) · [Repository guide](#repository-guide) · [Contributing](CONTRIBUTING.md)

## Quick start

**Toolchain** · Node.js 24 / 26 · pnpm 10.18.3 · Buf CLI

Check out [kerynex-proto 268ee07fa046](https://github.com/kerynex/kerynex-proto/tree/268ee07fa046ddcdb1750790311e5fd52986e2d9) at `../kerynex-proto/`. Run these commands from `kerynex-site/`.

```sh
pnpm install --frozen-lockfile
pnpm gen
pnpm dev --hostname localhost
```

Open the printed URL, normally on port 3000. English starts at `/` and Simplified Chinese at `/zh-CN`. Existing English links under `/en` stay valid. To bind to IPv4 loopback, use `pnpm dev --hostname 127.0.0.1`.

## Edit content

Keep page paths aligned across both languages. After protocol changes, update the sibling `kerynex-proto` directory, run `pnpm gen` and check `/api` and `/zh-CN/api`. Fix API data at its source in the protocol definitions.

| Change | Source | Local preview |
| --- | --- | --- |
| Guide home | [中文](content/docs/zh-CN/index.mdx) · [English](content/docs/en/index.mdx) | `/docs` · `/zh-CN/docs` |
| API reference | [`gen-api-data.ts`](scripts/gen-api-data.ts) | `/api` · `/zh-CN/api` |
| Release manifests | [`lib/release-source.ts`](lib/release-source.ts) | `/download` · `/zh-CN/download` |

## Test and preview

Stop the development server before running the production build.

```sh
pnpm exec vitest run
pnpm build
pnpm start --hostname localhost
```

For standalone deployment, copy `public/` and `.next/static/` into the matching paths under `.next/standalone/`. Run `HOSTNAME=localhost node server.js` from that directory.

## Downloads and deployment

The production site checks GitHub for stable Android, desktop, CLI and server releases at startup and about every five minutes. When the publishing workflow finishes uploading the assets and marks a stable release as Latest, the downloads page and update endpoints pick it up automatically. No website edit or restart is needed. Follow the [file naming and target list](lib/releases.ts) and include `SHA256SUMS`.

The site checks the version, targets, asset URLs, sizes and SHA-256 digests per product. Drafts, prereleases, incomplete uploads and older versions cannot replace a verified release. Both `/releases/<product>/channels/stable/<product>.json` and `/releases/<product>.json` serve the same data as the download page. CLI installers use the stable endpoint.

Make `.next/cache/kerynex-releases/` writable by the site process and preserve it across website deployments. It restores verified releases after a restart during a GitHub outage. On a cold start without verified data, the page still links to GitHub Releases. To use a separate client manifest service, set `RELEASES_BASE_URL` and `RELEASE_CHANNEL` (default `stable`). Avoid pointing the base URL back at this site.

## Repository guide

| Path | Purpose |
| --- | --- |
| [`content/docs/zh-CN/`](content/docs/zh-CN/) | Chinese guides |
| [`content/docs/en/`](content/docs/en/) | English guides |
| [`messages/`](messages/) | Interface strings |
| [`scripts/`](scripts/) | Protocol data and documentation generators |
| [`lib/install-scripts/`](lib/install-scripts/) | Installer templates |
| [`lib/available-release.ts`](lib/available-release.ts) | Refresh schedule and fallback cache |

## Releases

Push a new stable `vMAJOR.MINOR.PATCH` tag to publish a [GitHub Release](https://github.com/kerynex/kerynex-site/releases) after the [workflow](.github/workflows/verify.yml) passes. This publishes the website source. Deployments are managed separately.

## Community

Project policies and issue forms are in Simplified Chinese.

[Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security reporting](SECURITY.md)

## License

The source code and documentation are licensed under the [Mozilla Public License 2.0](LICENSE) (MPL-2.0). Third-party components retain their own licenses.

The license grants no trademark rights to the Kerynex name or logo. Please identify the publisher of any derivative distribution and avoid implying official endorsement.

## Support page checks

After the production build, run `node scripts/check-support.mjs` to start a temporary local server and check the English and Chinese forms, support guide, privacy policy and form headers. CI runs the same check. After deployment, use `node scripts/check-support.mjs --public` to check the default domain without submitting forms. Verify email delivery, receipts and moderation notices separately with authorized test accounts.
