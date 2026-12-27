# dsh-theme-triptych

DeepSeek Harness（DSH）外观主题插件包 —— 把 [keyshub.top](https://keyshub.top) 的三种主题色调与壁纸带进 DSH Web GUI，并支持用户自定义配色与设置持久化。

三套主题逐字取自参考工程 `isolo-news/web/src/config/themes.ts`，三张壁纸与线上 Hero 背景图（`image_0/2/4_yi19x4.jpg`）SHA-256 完全一致。

| 主题 | 氛围 | 主色 / 次色 | 色系 |
| --- | --- | --- | --- |
| **NEXUS** | 赛博霓虹（暗色） | `#00f0ff` 青 / `#ff2d95` 品红 | 深蓝底 + 荧光点缀 |
| **COMIKET** | 温暖纸感（亮色） | `#ff6b2b` 橙 / `#3b9eff` 蓝 | 暖纸白底 |
| **IRONCORE** | 机械工业（暗色） | `#f0a030` 琥珀 / `#4ecdc4` 青绿 | 铁灰底 + 警示橙 |
| **自定义配色** | 由你决定 | 主色 / 次色 | 背景色 / 面板色 / 文字色 |

## 特性

- 三套主题与一个 **自定义配色（CUSTOM）** 主题通过 `ThemeRuntime.overrideTokens` 叠加到 DSH 内置浅色/深色基座上，不占用内置主题 id；进入浅色或深色基座由 `theme.setTheme` 选择，与 DSH 内置 Light / Dark / System 外观并存。
- 每套主题自带壁纸：自定义 token `--dsw-theme-wallpaper` 由主题 presenter 自动写入 `<body>` 内联变量，表面色（`bg-base / layer-1 / layer-2 / overlay / sidebar-fill`）改为半透明同色系，壁纸从底层透出，形成毛玻璃观感。
- **自定义配色**：在“外观主题 / Theme”行点 **自定义配色**，可调整 **主色、次色、背景色、面板色、文字色** 五项颜色；编辑器内带实时预览、“应用配色”和“恢复默认配色”。自定义主题自动按背景明暗选择浅色/深色语义，并保证选中态描边可读；它使用纯色背景，不使用壁纸。
- **唯一的切换入口**：**设置 → 通用设置 → 常规 → “外观主题 / Theme”**（order 11，紧跟内置 Appearance 与字号行）：三张壁纸预览卡片 + “自定义配色” + “默认 System”。
- **不在左侧栏新增入口**：安装后不会出现“主题外观”或任何其它侧边栏按钮。
- **设置持久化**：选中的主题（`preference`）与自定义配色（`customPalette`）保存在插件的 Host 配置中，通过 DSH 的 settings 服务写入 profile 的 `cordis.patch.yml`；刷新页面、重启 DSH、停用后再启用都能恢复。旧版用户的内置外观偏好会被 `auto` 默认值继承，不会丢失。
- **标准 DSH 组合包（bundle）**：`package.json` 的 `dsh.bundle.patch` 指向包内 `cordis.patch.yml`；安装后出现在 **插件 → 已安装插件 → “主题三联画”**，带有本地化标题、描述、图标与详情页，可直接停用、启用或卸载。
- 卸载即还原：插件停用/更新时主题、样式与设置行全部自动清理（若正在使用自定义主题，DSH 会把偏好重置为默认值）。

## 工作原理（DSH 组合包）

这是一个带组合包层的**双面 `dsh.client` 包**：

- `package.json` 声明：
  - `dsh.bundle.patch: "./cordis.patch.yml"` —— 组合包层，向 profile 插入一行 `dsh-theme-triptych`；
  - `dsh.client: { platform: "web" }` 与 `exports["./client"]` —— 浏览器半部；
  - `exports["./locale/*.json"]`、`exports["./icon"]` —— 插件管理页读取的显示元数据；
  - `engines.dsh: "^0.3.0-rc.5 || ^0.4.0-rc.1"` —— 声明支持带组合包插件管理页的 DSH 0.3.0-rc.5 与 0.4.0-rc.1。
- **Node 半部**（`lib/index.js`）：用 `webServer` 注册三条精确路由（`/dsh-theme-triptych/*.jpg`），从包内 `assets/` 提供壁纸；导出 Host `Config`，其中 `preference` 与 `customPalette` 是 `.volatile()` 字段，供 DSH 的配置表单与浏览器同步。
- **浏览器半部**（`lib/client.js`）：`__ModuleLoader__.load` 工厂包，注入壁纸与编辑器样式，读取同步后的 volatile Config（`apply(ctx, config)`），用 `theme.overrideTokens('dsh-theme-triptych', …)` 叠加所选主题/自定义配色的 token，通过 `ctx.configForms.get('dsh-theme-triptych')` 写回设置，并只挂载一个 **设置 → 通用设置 → 常规** 行。
- 安装（`dsh plugin add` 或插件管理页）会把这个包加入 profile 的 `dsh.profile.bundles`，由 DSH 自动组合，**无需重新构建 DSH Web 产物**。
- 元数据：`locale/zh.json` / `locale/en.json` 的 `meta.title`、`meta.description` 是插件管理页的标题与说明；`icon.svg` 是 36×36 的三联画图标。详情页回退显示本 README。

## 安装

要求：DSH `^0.3.0-rc.5 || ^0.4.0-rc.1`（带组合包插件管理页的 DSH 0.3.0-rc.5 或 0.4.0-rc.1）以及可用的 DSH profile。

### 方式 A：插件页（图形界面，推荐）

1. 左侧栏点 **插件** → **添加插件**；
2. 输入包名 `dsh-theme-triptych`（npm 上的当前版本 `0.4.0`），或输入本仓库的**绝对路径**（例如 `D:\code\github\dsh-solo-plugins\dsh-theme-triptych`）从源码目录安装；
3. 确认安装。完成后在 **已安装插件** 中出现 **“主题三联画 / Theme Triptych”**，可展开详情、切换开关或卸载。

> 也可以直接输入本仓库的绝对路径，从本地 checkout 安装（DSH 会链接到这份源码）。

### 方式 B：DSH CLI

```bash
# 从 npm 安装
dsh plugin --profile web add dsh-theme-triptych
# 或从本地源码目录安装（链接这份 checkout）
dsh plugin --profile web add D:/code/github/dsh-solo-plugins/dsh-theme-triptych
```

`dsh plugin add` 会安装依赖、把组合包追加到 `dsh.profile.bundles`，并自动触发热重载。仓库里的 `install/install.sh` / `install/install.ps1` 只是对该命令的薄封装（会把本地相对路径转成绝对路径）：

```bash
bash install/install.sh web
bash install/install.sh web .            # 安装当前 checkout
powershell -ExecutionPolicy Bypass -File install/install.ps1 -Profile web
powershell -ExecutionPolicy Bypass -File install/install.ps1 -Profile web -Source .
```

### 从 0.1.x 升级（重要）

0.1.0 **不是组合包**：它没有 `dsh.bundle.patch`，旧安装方式是手工 `pnpm add` + 往 profile 的 `cordis.patch.yml` 里追加 `- insert:` 块。新版插件管理页只把声明了 `dsh.bundle` 的依赖当作插件，所以 0.1.0 既不会出现在 **已安装插件**，也无法在页面里卸载，并且它手工插入的插件会注册侧边栏“主题外观”按钮。

升级到 0.2.0 前请先移除旧的**手工安装**：

1. 从 `$DSH_HOME/profiles/<profile>/cordis.patch.yml` 中删除下面这段（旧安装脚本追加的块）：

   ```yaml
   # dsh-theme-triptych — appearance themes (added by installer)
   - insert:
       - id: dsh-theme-triptych
         name: dsh-theme-triptych
   ```

2. 移除旧依赖（在 profile 目录执行 `pnpm remove dsh-theme-triptych`，或 `dsh plugin --profile <profile> remove dsh-theme-triptych`）；
3. 按上面的“方式 A / B”安装 0.2.0 或更新版本。

0.2.0 起，安装由 **插件管理** 自己维护：组合包层在包内 `cordis.patch.yml`，`dsh.profile.bundles` 的增删由 `dsh plugin add/remove` 或插件页负责，不要再往个人 `cordis.patch.yml` 里手写 `insert`。

0.2.x 用户可直接升级到 0.3.0（重新安装或插件页更新）；新增的两个配置字段都有默认值，原有选中的内置外观不受影响。

0.3.0 用户升级到 0.4.0：同时支持 DSH `0.4.0-rc.1`，使用 DSH 0.4 的 `@deepseek-ai/schemastery ~3.21.0`；`preference` 与 `customPalette` 的配置结构不变，已保存的主题与配色会保留。

## 使用

安装并启用后，打开 **设置 → 通用设置 → 常规**，在 **“外观主题 / Theme”** 行选择 NEXUS / COMIKET / IRONCORE，或点 **自定义配色** 后在行内调整五项颜色并点 **应用配色**，点 **默认 System** 回到 DSH 内置外观。选择即时生效，所选卡片以主题的选中色描边标示。

在自定义编辑器里，颜色修改先作为草稿显示在预览中；只有点 **应用配色** 才会写入并持久保存。**恢复默认配色** 只把默认色填入草稿，仍需点应用。保存失败时按钮下方会显示 **保存失败，请重试**。

插件的 **停用 / 启用 / 卸载** 都在 **插件 → 已安装插件 → 主题三联画** 的详情页里操作。停用后三套主题、壁纸样式、自定义主题与设置行一起消失；重新启用时会恢复上次保存的主题与配色。

### 设置持久化

- `preference`：`auto`（默认，使用 DSH 内置外观，不再叠加本插件的 token）/ `nexus` / `comiket` / `ironcore` / `custom`。在 DSH 内置 Appearance 里切换浅色、深色或跟随系统时，本插件的覆盖层会自动撤下并把本字段写回 `auto`，不会在下次加载时用旧的自定义选择覆盖内置外观。
- `customPalette`：`primary`、`secondary`、`background`、`surface`、`text` 五个 `#rrggbb` 颜色字段；Host schema 会校验颜色格式，不合法的值会被拒绝。
- 写入经过 `ctx.configForms` 与 DSH 的 config editor：持久结果在 profile 的 `cordis.patch.yml` 中 `dsh-theme-triptych` 行的 `config` 下（由 DSH 自己写入，不要手改）。由于这两个字段是 volatile，保存后会即时应用到当前页面，无需重启。所选主题的浅/深色基座继续由 DSH 自己的 `ui-theme.preference` 保存，因此任何设置更新都不会把主题弹回内置外观。
- 在 DSH 的 **外观** 里点选与当前覆盖主题同色系、且已经被选中的内置项时，DSH 的 `setTheme` 会提前返回、不发切换事件，覆盖层不会自动撤下；要点 **默认 System** 或选择另一个内置外观才能退出当前覆盖主题。
- 0.3.0 的 `dsh-theme-triptych` 配置示例：

  ```yaml
  - id: dsh-theme-triptych
    config:
      preference: custom
      customPalette:
        primary: '#aa3300'
        secondary: '#00aaff'
        background: '#fafafa'
        surface: '#ffffff'
        text: '#202020'
  ```

### 验证

- 在 **插件 → 已安装插件** 中能看到 “主题三联画”，详情页有说明与图标；
- **设置 → 通用设置 → 常规** 中出现“外观主题 / Theme”行，**左侧栏没有** “主题外观” 或调色板按钮；
- 点 **自定义配色** 出现行内编辑器；改色并点 **应用配色** 后切换主题/刷新页面/重启 DSH，颜色和所选主题仍然保留；
- 壁纸加载：在已登录的 Web GUI 中选择任意主题，壁纸会从 `/dsh-theme-triptych/nexus.jpg` 等同源路径加载。该路由沿用部署自身的鉴权，所以在需要登录的部署上直接 `curl` 可能得到 `401`，并不代表路由失效。

## 卸载

- **插件 → 已安装插件 → 主题三联画 → 卸载**（确认后自动卸载依赖、移除组合包选择并热卸载插件）；
- 或 CLI：`dsh plugin --profile <profile> remove dsh-theme-triptych`（同时移除依赖与 `dsh.profile.bundles` 中的选择）。

不需要、也不要再手工编辑 `cordis.patch.yml`。

## 从源码构建与测试

```bash
node scripts/build.mjs   # 生成 lib/client.js（__ModuleLoader__ 工厂包装）与 lib/index.js
node test/smoke.mjs      # 无 DSH 运行时依赖的冒烟测试
```

冒烟测试覆盖：组合包清单（`dsh.bundle.patch`、locale、icon、engines）、Host `Config` 的 volatile 字段与颜色校验、自定义配色派生、通过 settings form 持久化主题与配色、`apply()` 只注册一个 `settings.general.item` 槽位且**不注册** `sidebar.footer.action`、卸载清理不覆盖已保存设置、三条壁纸路由。

> 从本地目录安装时 DSH 链接的是这份 checkout，改完源码后先 `node scripts/build.mjs`，再在插件页重新触发一次启用/重载或重启 DSH。

## 发布（维护者）

DSH 插件没有独立的“提交审核”市场 —— 官方分发渠道就是 **npm**（见 deepseek-ai 官方文档 [`docs/user/develop/basic/publish.zh.md`](https://github.com/deepseek-ai/DeepSeek-Harness/blob/master/docs/user/develop/basic/publish.zh.md)），“能被搜到”取决于 npm 元数据与 GitHub 主题：

1. **发布到 npm**（官方渠道，`npm search` / `pnpm add` 可发现）：
   - 本地：`npm ci`、`node scripts/build.mjs` 后 `npm publish --access public`（需 npm 账号）。
   - 自动：打 tag 触发 `.github/workflows/release.yml`（需在仓库 Secrets 配置 `NPM_TOKEN`）：
   ```bash
   git tag v0.4.0 && git push origin v0.4.0
   ```
2. **优化 npm 可搜索性**：`description` 含 “DeepSeek Harness”，`keywords` 含 `deepseek-harness` / `dsh` / `dsh-plugin`（本包已配置）；补全 `repository` / `homepage` 字段让 npm 页面展示 GitHub 链接。
3. **让社区插件市场收录**（非官方，但覆盖面最广）：多数社区市场实时同步 GitHub **`dsh-plugin` topic** 下的仓库，或索引 npm 上 `dsh-plugin-*` 名称的包。在 GitHub 仓库页 **About → Topics** 添加 `dsh-plugin`（以及 `deepseek-harness`、`dsh`、`theme`）即可被这些市场自动收录。
4. 可选：向社区维护的 awesome 列表提交 PR。

## 许可

MIT。壁纸图片来自 keyshub.top 项目（`isolo-news/web/public/images`），版权归原作者所有。

---

# English

`dsh-theme-triptych` brings the three appearance themes of [keyshub.top](https://keyshub.top) — **NEXUS** (neon cyan/pink, dark), **COMIKET** (warm paper, light) and **IRONCORE** (industrial amber/teal, dark) — to the DeepSeek Harness Web GUI, wallpapers included, plus a **custom palette** theme you can color yourself. The selected theme and custom colors persist across reloads and restarts.

It is a dual-face **DSH bundle** (`dsh.bundle.patch` → `cordis.patch.yml`) with a single additive switcher row: **Settings → General → Preferences → “外观主题 / Theme”**. The plugin intentionally adds **no sidebar entry**. Its `dsh.client` browser half layers the chosen theme or custom palette over DSH's built-in light/dark palette with `theme.overrideTokens(...)` and renders the Settings row; its Node half serves the three wallpapers over `webServer` routes (`/dsh-theme-triptych/*.jpg`) and exports a Host `Config` with volatile `preference` and `customPalette` fields. The browser reads the synced config and writes edits through `ctx.configForms`, which stores them in the profile via DSH's settings service. No web rebuild is required — the host serves the client bundle from disk (`/plugins/<id>/client.js`).

After installation the bundle appears under **Plugins → Installed plugins → Theme Triptych** (主题三联画), with localized title/description from `locale/*.json`, the `icon.svg` icon and this README as its detail page. It can be switched off or uninstalled there without editing config files.

**Compatibility:** `engines.dsh: "^0.3.0-rc.5 || ^0.4.0-rc.1"` (DSH 0.3.0-rc.5 and DSH 0.4.0-rc.1, including their `@deepseek-ai/schemastery` 3.20/3.21 lines).

**Custom palette:** click **自定义配色** in the theme row; the inline editor offers primary, secondary, background, surface and text color pickers with a live preview. **应用配色** saves and applies the palette; **恢复默认配色** only fills the defaults into the draft. Custom is a solid-color theme (no wallpaper).

**Install:** in the sidebar open **Plugins → Add plugin** and enter `dsh-theme-triptych` (current npm version `0.4.0`) or the absolute path of this checkout; or run `dsh plugin --profile <profile> add <source>`, where `<source>` is the npm name or this checkout directory. `install/install.sh` and `install/install.ps1` wrap that CLI command.

**Upgrading from 0.1.x:** 0.1.0 was not a bundle — it was installed with a manual `pnpm add` plus a hand-written `- insert: dsh-theme-triptych` block in `cordis.patch.yml`. Delete that block, remove the old dependency (`dsh plugin --profile <profile> remove dsh-theme-triptych`), then install 0.2.0 through the Plugins page or the CLI. From 0.2.0 on, only the plugin manager maintains the bundle selection; do not hand-edit `cordis.patch.yml`.

**Uninstall:** **Plugins → Installed plugins → Theme Triptych → Uninstall**, or `dsh plugin --profile <profile> remove dsh-theme-triptych`.

**Persistence:** `preference` (`auto` default for DSH's built-in appearance, or `nexus` / `comiket` / `ironcore` / `custom`) and the five-color `customPalette` (`#rrggbb`, validated by the Host schema) live in the plugin's Host Config and are written through DSH's settings/config editor into the profile `cordis.patch.yml`. The light/dark base scheme stays in DSH's own `ui-theme.preference`, so settings mirror refreshes never reset the chosen theme. Picking a built-in appearance clears our override and writes `auto`. Because both fields are volatile, saves apply live without a restart. Note: clicking the already-selected built-in cube of the same color scheme emits no DSH `setTheme` event, so use **默认 System** or another built-in option to leave the overridden theme.

**Develop:** `npm ci`, `node scripts/build.mjs` builds `lib/`; `node test/smoke.mjs` checks the bundle manifest, Host Config/palette validation, live custom theme derivation, persisted preference and palette writes, teardown behavior, that the only slot contribution is `settings.general.item` (no `sidebar.footer.action`), and all three wallpaper routes.
