# 厂长看看

## 自动部署到 Cloudflare Workers

推送到 `main` 时，GitHub Actions 会检查并发布静态站点。也可以在 [Actions](https://github.com/fuzipei/vvip/actions/workflows/deploy-workers.yml) 中选择 `Run workflow`，分支选 `main`。其他分支不会发布。

### 首次配置

1. 在 `wrangler.jsonc` 中确认 Worker 名称。默认使用 `vvip`，如果已有同名 Worker，部署会更新它。
2. 在 Cloudflare 创建具有目标账户 Workers 部署权限的 API 令牌。按[官方说明](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)选择 **Edit Cloudflare Workers** 模板，并把权限范围限制到目标账户。
3. 打开 [GitHub Actions 仓库密钥](https://github.com/fuzipei/vvip/settings/secrets/actions)，分别添加 `CLOUDFLARE_API_TOKEN`（令牌）和 `CLOUDFLARE_ACCOUNT_ID`（账户 ID）。不要把令牌写进仓库。
4. 将工作流和配置推送至 `main`，查看 Actions 中的部署结果。若首次运行时未配置密钥，补齐后可重新运行。

### 域名与验证

工作流不修改 DNS。若要供已发布的厂长看看客户端取线，需让 `https://gl.vip.7758527.xyz/` 指向此 Worker 并能直接返回首页 HTML。主站使用 `vip.7758527.xyz`。在 Cloudflare 中为 Worker [配置自定义域名](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)前，请先核对现有 DNS 记录和证书覆盖范围。

部署后检查首页源码中的静态线路、`/help/` 和 `/version/update.json`。发布目录由工作流根据当前提交生成。新增顶层站点文件或目录时，请同步更新工作流中的 `git archive` 文件列表。
