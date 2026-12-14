# 参与 Academic Homepage Studio

[English](CONTRIBUTING.md) · **简体中文**　|　[项目介绍](README.zh-CN.md) · [使用指南](docs/guide.zh-CN.md)

## 反馈问题

先搜索[已有问题](https://github.com/ZZYcccccc/academic-homepage-studio/issues)。尽量用项目自带的示例复现，写明最短操作步骤、预期结果、实际结果，以及浏览器、操作系统和 Node.js 版本。说明问题发生在编辑器、访客视图、本机文件还是已部署的网站。

请用虚构资料举例。提交前检查正文和截图，移除真实个人资料、附件、数据导出包和访问令牌。

## 运行项目

使用 Node.js 22 或更高版本。保存操作会写入项目目录，建议在单独的模板副本中测试。无需安装其他依赖。

```sh
node tools/launch.mjs
```

在另一个终端进入项目根目录，运行完整测试。发布测试会模拟 GitHub 请求，无需提供个人凭据。

```sh
node --test
```

## 定位源码

| 范围 | 入口 |
| --- | --- |
| 访客网站 | [页面](index.html)、[样式](style.css)、[导航与渲染](site.js) |
| 内容与示例 | [个人资料](content.js)、[各栏目](content/)、[示例文件](tools/example/) |
| 本机编辑器 | [服务入口](tools/editor.mjs)、[管理表单](tools/admin.js)、[写作页](tools/writer.js) |
| 数据管理 | [存储](tools/store.mjs)、[版本](tools/versions.mjs)、[迁移](tools/resource-transfer.js) |
| 发布 | [静态导出](tools/export.mjs)、[分享页](tools/share.mjs)、[GitHub 同步](tools/publish-sync.mjs) |
| 验证 | [测试目录](tests/)、[备份恢复](tests/acceptance-storage.test.mjs)、[静态兼容性](tests/acceptance-static.test.mjs) |

## 兼容性验收

日常修改可按影响范围选择检查项，发布前请完整走一遍。记录实际验证过的浏览器和屏幕宽度。

| 范围 | 验证方法 |
| --- | --- |
| 原始资料 | 打开旧项目副本。保存并重启后，对比资源 ID、分类、标签及下载文件的字节内容。 |
| 旧链接 | 在改名、换分类和替换附件前后，分别访问 `#resources/ID` 和 `r/ID.html`。 |
| 其他栏目 | 访问六个栏目，打开新闻，筛选论文，导出 BibTeX，再返回。对照示例截图检查两种布局。 |
| 语言与显示 | 切换中英文、深浅色、经典和简洁布局并刷新。在 320、390、768 和 1440 像素宽度下检查内容截断和控件重叠。 |
| 本机恢复 | 保存草稿、归档附件、移入回收站，重启后恢复并核对原 ID。在额外副本中[回放备份](docs/guide.zh-CN.md#附件备份与冲突)。 |
| 公开内容 | 检查访客视图、ZIP 及分享页，确认私有条目、仅供私有条目使用的附件和私有历史均未公开。另测公开条目引用的共享附件。 |
| 静态托管 | 将 ZIP 解压到空文件夹。先离线阅读 Markdown，再用 HTTP 子目录测试 PDF、搜索、下载和直达链接。网站应能独立运行，无需后台接口、数据库或应用服务器。 |
| GitHub Pages | 核对 `.nojekyll`、资源相对路径、已下架文件清理和冲突处理。日常检查使用模拟测试。正式发布会修改目标仓库。 |

## 提交修改

每次提交聚焦同一问题。修复缺陷时补充回归测试，并写明实际执行的检查。涉及界面的修改请使用示例资料，附上窄屏和宽屏截图。操作有变化时，同步更新中英文 README 和指南，保持章节顺序及菜单名称一致。

提交前核对差异，排除个人资料、本机备份、连接设置和生成的导出包。更新第三方资源时请保留相关许可声明。
