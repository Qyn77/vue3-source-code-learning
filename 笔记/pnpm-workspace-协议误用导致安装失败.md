# pnpm workspace 协议误用导致安装失败问题总结

## 背景
在本地多包工作区（Monorepo）项目中（路径：`c:/Users/HP/Desktop/code/vue3源码学习/`），使用 pnpm 安装工作区内包作为依赖时执行了命令：

```powershell
pnpm install @vue/shared@workspace  @vue/reactivity@workspace --filter @vue/runtime-dom
```

结果出现无法在 npm Registry 中找到对应“版本”的错误。

## 现象与报错
- 命令输出：

```
ERR_PNPM_NO_MATCHING_VERSION No matching version found for @vue/shared@workspace
```

- 伴随提示：
```
The latest release of @vue/shared is "3.5.22".
```

- pnpm 还给出了 lockfile 的提示：
```
WARN  `node_modules` is present. Lockfile only installation will make it out-of-date
```
（该警告与本次失败无直接关系。）

## 根因分析
- 你在 CLI 中写的是 `@workspace`（没有冒号）。
- pnpm 会把 `@workspace` 当成 npm 的“dist-tag 版本”去 Registry 拉取，而 Registry 上没有名为 `workspace` 的版本标签，于是报错。
- 正确的工作区协议写法是：`workspace:`（带冒号）。

换言之，`@vue/shared@workspace` 是错误的版本标识；应使用 `@vue/shared@workspace:*` 或者在 `package.json` 中使用 `"workspace:*"`。

## 环境与仓库结构（本项目）
- 工作区声明：`pnpm-workspace.yaml`

```yaml
packages:
  - "packages/*"
```

- 相关包：
  - `packages/shared/package.json` → `name: "@vue/shared"`
  - `packages/reactivity/package.json` → `name: "@vue/reactivity"`
  - `packages/runtime-dom/package.json`：

```json
{
  "name": "@vue/runtime-dom",
  "dependencies": {
    "@vue/reactivity": "workspace:*",
    "@vue/shared": "workspace:*"
  }
}
```

- `.npmrc`：

```
shamefully-hoist=true
```

未关闭工作区链接（如 `link-workspace-packages=false`），配置正常。

## 正确做法（命令与步骤）
- 为 `@vue/runtime-dom` 添加/更新本地工作区依赖，应使用带冒号的 `workspace:` 协议：

```powershell
pnpm -F @vue/runtime-dom add @vue/shared@workspace:* @vue/reactivity@workspace:*
```

或仅新增 `@vue/reactivity`：

```powershell
pnpm -F @vue/runtime-dom add @vue/reactivity@workspace:*
```

- 然后安装：

```powershell
pnpm install
```

> 说明：在 `package.json` 中使用 `"workspace:*"` 也是正确的（当前已如此配置），pnpm 会把同一工作区内满足条件的包进行软链接，无需从 Registry 下载。

## 常见坑
- 写成 `@workspace`（无冒号）会被当作“npm 版本标签”，从远端查不到。
- CLI 与 `package.json` 写法容易混淆：
  - CLI：`包名@workspace:*`
  - package.json：`"workspace:*"`
- 看到 lockfile 的警告容易误判本次失败的原因。实际根因是版本标识错误。

## 快速排查清单
- 确认 `pnpm-workspace.yaml` 覆盖到对应子包路径（已覆盖 `packages/*`）。
- 检查依赖是否写为 `workspace:*`（当前 `@vue/runtime-dom` 已包含）。
- 如果曾经用错命令导致锁文件/软链异常，可选地执行：
  1) 删除 `node_modules` 与 `pnpm-lock.yaml`
  2) 重新执行 `pnpm install`

> 一般情况下修正命令后无需清理即可恢复。

## 结论
- 本次错误的根因是将 `@workspace` 误当作版本写在 CLI 中。应改为使用工作区协议 `workspace:`（带冒号），例如：`@vue/reactivity@workspace:*`。
- 当前工作区与包配置本身是正确的，修正命令并重新安装即可。
