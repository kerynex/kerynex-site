<p align="center">
  <img src="public/kerynex.svg" width="88" height="88" alt="Kerynex">
</p>

<h1 align="center">Kerynex Website</h1>

<p align="center">Maintain the Chinese and English website, developer guides and downloads. Next.js serves the site and the build scripts generate API reference data from Protobuf.</p>

<p align="center"><a href="README.md">简体中文</a> · English</p>

[Quick start](#quick-start) · [Edit content](#edit-content) · [Repository guide](#repository-guide) · [Contributing](CONTRIBUTING.md)

## Quick start

**Toolchain** · Node.js 24 / 26 · pnpm 10.18.3 · Buf CLI

Check out [kerynex-proto v0.1.1](https://github.com/kerynex/kerynex-proto/tree/v0.1.1) at `../kerynex-proto/`. Run these commands from `kerynex-site/`.

```sh
pnpm install --frozen-lockfile
pnpm gen
pnpm dev --hostname localhost
```

Open the printed URL, normally on port 3000. Chinese starts at `/` and English at `/en`. To bind to IPv4 loopback, use `pnpm dev --hostname 127.0.0.1`.

## Edit content

Keep page paths aligned across both languages. After protocol changes, update the sibling `kerynex-proto` directory, run `pnpm gen` and check `/api` and `/en/api`. Fix API data at its source in the protocol definitions.

| Change | Source | Local preview |
| --- | --- | --- |
| Guide home | [中文](content/docs/zh-CN/index.mdx) · [English](content/docs/en/index.mdx) | `/docs` · `/en/docs` |
| API reference | [`gen-api-data.ts`](scripts/gen-api-data.ts) | `/api` · `/en/api` |
| Release manifests | [`public/releases/`](public/releases/) | `/download` · `/en/download` |

## Test and preview

Stop the development server before running the production build.

```sh
pnpm exec vitest run
pnpm build
pnpm start --hostname localhost
```

For standalone deployment, copy `public/` and `.next/static/` into the matching paths under `.next/standalone/`. Run `HOSTNAME=localhost node server.js` from that directory.

## Downloads and deployment

The download page and stable update endpoints read `cli.json`, `desktop.json` and `android.json` from the corresponding GitHub Releases. The cache revalidates every five minutes. Downloads link directly to versioned GitHub assets. If a manifest is unavailable, the site falls back to local metadata and keeps the GitHub Releases links. To use a separate manifest service, set `RELEASES_BASE_URL` and `RELEASE_CHANNEL` (default `stable`). Avoid pointing the base URL back at this site.

## Repository guide

| Path | Purpose |
| --- | --- |
| [`content/docs/zh-CN/`](content/docs/zh-CN/) | Chinese guides |
| [`content/docs/en/`](content/docs/en/) | English guides |
| [`messages/`](messages/) | Interface strings |
| [`scripts/`](scripts/) | Protocol data and documentation generators |
| [`lib/install-scripts/`](lib/install-scripts/) | Installer templates |
| [`public/releases/`](public/releases/) | Local release manifests |

## Releases

Push a new stable `vMAJOR.MINOR.PATCH` tag to publish a [GitHub Release](https://github.com/kerynex/kerynex-site/releases) after the [workflow](.github/workflows/verify.yml) passes. This publishes the website source. Deployments are managed separately.

## Community

Project policies and issue forms are in Simplified Chinese.

[Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security reporting](SECURITY.md)

## License

The source code and documentation are licensed under the [Mozilla Public License 2.0](LICENSE) (MPL-2.0). Third-party components retain their own licenses.

The license grants no trademark rights to the Kerynex name or logo. Please identify the publisher of any derivative distribution and avoid implying official endorsement.
