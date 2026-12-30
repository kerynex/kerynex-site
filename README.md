<p align="center">
  <img src="public/kerynex.svg" width="88" height="88" alt="Kerynex">
</p>

<h1 align="center">Kerynex Website</h1>

<p align="center">维护 Kerynex 中英文官网、开发指南和下载页。Next.js 渲染站点，生成脚本从 Protobuf 定义构建 API 参考。</p>

<p align="center">简体中文 · <a href="README.en.md">English</a></p>

[快速开始](#快速开始) · [更新内容](#更新内容) · [源码导览](#源码导览) · [贡献指南](CONTRIBUTING.md)

## 快速开始

**开发环境** · Node.js 24 / 26 · pnpm 10.18.3 · Buf CLI

将依赖仓库放在同级目录 `../kerynex-proto/`。在 `kerynex-site/` 下执行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm gen
pnpm dev --hostname localhost
```

打开终端显示的地址。默认端口为 3000，中文首页路径为 `/`，英文为 `/en`。如需仅监听 IPv4 回环地址，可使用 `pnpm dev --hostname 127.0.0.1`。

## 更新内容

修改文档时保持两种语言的页面路径一致。协议变更后先更新同级 `kerynex-proto`，再运行 `pnpm gen`，检查 `/api` 和 `/en/api`。生成的 JSON 来自协议定义，请在源文件中修正问题。

| 修改内容 | 文件入口 | 本地检查 |
| --- | --- | --- |
| 指南首页 | [中文](content/docs/zh-CN/index.mdx) · [English](content/docs/en/index.mdx) | `/docs` · `/en/docs` |
| 接口参考 | [`gen-api-data.ts`](scripts/gen-api-data.ts) | `/api` · `/en/api` |
| 下载清单 | [`public/releases/`](public/releases/) | `/download` · `/en/download` |

## 测试与预览

停止开发进程后执行以下命令。

```sh
pnpm exec vitest run
pnpm build
pnpm start --hostname localhost
```

若使用独立构建，将 `public/` 和 `.next/static/` 复制到 `.next/standalone/` 下的对应位置，再在该目录运行 `HOSTNAME=localhost node server.js`。

## 下载与部署

`RELEASES_BASE_URL` 指定下载清单的基地址，`RELEASE_CHANNEL` 默认为 `stable`。下载页在未配置远程地址或读取失败时使用本地清单。发布前核对站点域名、安装脚本的下载地址和实际可用的资源。

## 源码导览

| 路径 | 用途 |
| --- | --- |
| [`content/docs/zh-CN/`](content/docs/zh-CN/) | 中文指南 |
| [`content/docs/en/`](content/docs/en/) | 英文指南 |
| [`messages/`](messages/) | 界面翻译 |
| [`scripts/`](scripts/) | 协议数据和文档索引生成 |
| [`lib/install-scripts/`](lib/install-scripts/) | 安装脚本模板 |
| [`public/releases/`](public/releases/) | 本地下载清单 |

## 参与项目

[贡献指南](CONTRIBUTING.md) · [行为准则](CODE_OF_CONDUCT.md) · [安全报告](SECURITY.md)

## 许可证

项目源码和文档采用 [Mozilla Public License 2.0](LICENSE)（MPL-2.0）。第三方组件遵循各自的许可证。

许可证不授予 Kerynex 名称或标志的商标权。发布衍生版本时，请清楚标明发布者，避免暗示获得官方认可。
