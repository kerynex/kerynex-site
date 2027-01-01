<p align="center">
  <img src="public/kerynex.svg" width="88" height="88" alt="Kerynex">
</p>

<h1 align="center">Kerynex Website</h1>

<p align="center">维护 Kerynex 中英文官网、开发指南和下载页。Next.js 渲染站点，生成脚本从 Protobuf 定义构建 API 参考。</p>

<p align="center">简体中文 · <a href="README.en.md">English</a></p>

[快速开始](#快速开始) · [更新内容](#更新内容) · [源码导览](#源码导览) · [贡献指南](CONTRIBUTING.md)

## 快速开始

**开发环境** · Node.js 24 / 26 · pnpm 10.18.3 · Buf CLI

将 [kerynex-proto bad7afdbe4bb](https://github.com/kerynex/kerynex-proto/tree/bad7afdbe4bb55415a1af5187ba2fb81a7932a1c) 检出到同级目录 `../kerynex-proto/`。在 `kerynex-site/` 下执行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm gen
pnpm dev --hostname localhost
```

打开终端显示的地址。默认端口为 3000，默认英文首页路径为 `/`，简体中文为 `/zh-CN`，保留已有的 `/en` 英文链接。如需仅监听 IPv4 回环地址，可使用 `pnpm dev --hostname 127.0.0.1`。

## 更新内容

修改文档时保持两种语言的页面路径一致。协议变更后先更新同级 `kerynex-proto`，再运行 `pnpm gen`，检查 `/api` 和 `/zh-CN/api`。生成的 JSON 来自协议定义，请在源文件中修正问题。

| 修改内容 | 文件入口 | 本地检查 |
| --- | --- | --- |
| 指南首页 | [中文](content/docs/zh-CN/index.mdx) · [English](content/docs/en/index.mdx) | `/docs` · `/zh-CN/docs` |
| 接口参考 | [`gen-api-data.ts`](scripts/gen-api-data.ts) | `/api` · `/zh-CN/api` |
| 下载清单 | [`lib/release-source.ts`](lib/release-source.ts) | `/download` · `/zh-CN/download` |

## 测试与预览

停止开发进程后执行以下命令。

```sh
pnpm exec vitest run
pnpm build
pnpm start --hostname localhost
```

若使用独立构建，将 `public/` 和 `.next/static/` 复制到 `.next/standalone/` 下的对应位置，再在该目录运行 `HOSTNAME=localhost node server.js`。

## 下载与部署

生产站点启动时和运行期间约每五分钟检查 Android、桌面端、CLI 与服务端的 GitHub 最新正式版。发布工作流将附件上传完毕并把稳定版设为 Latest 后，下载页与更新接口会自动切换，无需修改官网或重启。发布时请遵循 [文件命名与平台列表](lib/releases.ts)，并附上 `SHA256SUMS`。

站点按产品核对版本、平台、附件地址、大小及 SHA-256。草稿、预发布、附件不全或版本倒退时保留已验证版本。下载页与 `/releases/<product>/channels/stable/<product>.json` 和 `/releases/<product>.json` 共用数据。CLI 安装脚本使用稳定版接口。

允许站点进程写入 `.next/cache/kerynex-releases/`，部署新站点时保留该目录。GitHub 暂不可用时，站点可在重启后恢复已验证的版本。首次启动尚无可用数据时，下载页保留 GitHub 发布入口。自建客户端清单服务可设置 `RELEASES_BASE_URL` 和 `RELEASE_CHANNEL`（默认 `stable`），基地址应指向独立服务。

## 源码导览

| 路径 | 用途 |
| --- | --- |
| [`content/docs/zh-CN/`](content/docs/zh-CN/) | 中文指南 |
| [`content/docs/en/`](content/docs/en/) | 英文指南 |
| [`messages/`](messages/) | 界面翻译 |
| [`scripts/`](scripts/) | 协议数据和文档索引生成 |
| [`lib/install-scripts/`](lib/install-scripts/) | 安装脚本模板 |
| [`lib/available-release.ts`](lib/available-release.ts) | 自动刷新和故障回退 |

## 版本发布

维护者推送新的稳定标签 `vMAJOR.MINOR.PATCH` 后，[工作流](.github/workflows/verify.yml)会在检查通过后创建 [GitHub Release](https://github.com/kerynex/kerynex-site/releases)。发布站点源码。部署与打标签相互独立。

## 参与项目

[贡献指南](CONTRIBUTING.md) · [行为准则](CODE_OF_CONDUCT.md) · [安全报告](SECURITY.md)

## 许可证

项目源码和文档采用 [Mozilla Public License 2.0](LICENSE)（MPL-2.0）。第三方组件遵循各自的许可证。

许可证不授予 Kerynex 名称或标志的商标权。发布衍生版本时，请清楚标明发布者，避免暗示获得官方认可。

## 用户支持入口验收

生产构建完成后执行 `node scripts/check-support.mjs`。脚本临时启动本地站点，检查默认、英文和简体中文路径下的注销表单、私密求助、支持文档和隐私政策，并核对表单初始模式与安全响应头。CI 使用同一检查。正式站点切换后用 `node scripts/check-support.mjs --public` 只读检查默认域名。脚本不会提交表单。验证码收发、回执和处置通知需要另用获授权的测试账号核对。
