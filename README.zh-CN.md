# Academic Homepage Studio

[English](README.md) · **简体中文**　|　[使用指南](docs/guide.zh-CN.md) · [贡献指南](CONTRIBUTING.zh-CN.md)

[![Node.js 22 及以上](docs/images/badge-node.svg)](https://nodejs.org/) [![MIT 许可](docs/images/badge-license.svg)](LICENSE)

用中文编辑器制作中英双语学术主页，展示个人经历、论文、教学和研究资料。所有内容在本机编辑，发布后是静态网站，无需构建、数据库或应用服务器。

**[在线演示](https://zzycccccc.github.io/academic-homepage-studio/)** · [使用此模板](https://github.com/ZZYcccccc/academic-homepage-studio/generate) · [下载完整项目](https://github.com/ZZYcccccc/academic-homepage-studio/archive/refs/heads/main.zip)

[![电脑端中文学术主页和手机端深色英文资源页](docs/images/overview-zh-CN.png)](https://zzycccccc.github.io/academic-homepage-studio/)

## 快速开始

浏览示例可直接打开[在线演示](https://zzycccccc.github.io/academic-homepage-studio/)，也可以解压完整项目后双击 `index.html`。编辑资料时，先安装 [Node.js 22 或更高版本](https://nodejs.org/)，再在项目目录运行以下命令。

```sh
node tools/launch.mjs
```

也可以在 macOS 双击 `启动编辑.command`，在 Windows 双击 `启动编辑.bat`，或在 Linux 运行 `sh 启动编辑.sh`。请保持终端窗口打开。若浏览器没有自动启动，请打开终端显示的地址，通常是 [127.0.0.1:4173/admin/](http://127.0.0.1:4173/admin/)。

1. 选择「保留现有资料」，替换示例姓名、单位和社交链接。双语字段只填一种语言时，另一种语言沿用已填内容。
2. 打开「资源 → 添加资源」，上传文件、写文章或添加外部链接。
3. 点击「保存到本机」，再打开「更多操作 → 访客视图」。检查两种语言和附件下载后即可[发布](#发布与备份)。

## 浏览网站

| 栏目 | 在演示站试一试 | 使用指南 |
| --- | --- | --- |
| [首页](https://zzycccccc.github.io/academic-homepage-studio/#home) | 切换经典和简洁布局、中英文及深浅色。 | [个人资料与栏目](docs/guide.zh-CN.md#资料在哪里填) |
| [新闻](https://zzycccccc.github.io/academic-homepage-studio/#news) | 筛选动态，打开一篇文章查看独立链接。 | [快捷添加](docs/guide.zh-CN.md#快捷添加) |
| [研究](https://zzycccccc.github.io/academic-homepage-studio/#research) | 在中文页面搜索 `处理效应`，选择 `2025` 年，将匹配的论文导出为 BibTeX。 | [论文与引用](docs/guide.zh-CN.md#维护研究页) |
| [教学](https://zzycccccc.github.io/academic-homepage-studio/#teaching)与[学生](https://zzycccccc.github.io/academic-homepage-studio/#students) | 按学校查看课程，按组浏览学生名单。 | [教学与学生资料](docs/guide.zh-CN.md#资料在哪里填) |
| [资源](https://zzycccccc.github.io/academic-homepage-studio/#resources) | 按分类和标签筛选，切换卡片和列表，再打开示例简历。 | [浏览与排序](docs/guide.zh-CN.md#浏览与排列资源) · [PDF 阅读器](docs/guide.zh-CN.md#在线阅读-pdf) · [分享](docs/guide.zh-CN.md#分享资源) |

## 本机内容管理

![本机编辑器左侧的个人资料表单和右侧的实时预览](docs/images/editor.png)

- **写作与预览。** 中英文独立编辑，实时预览 [Markdown](docs/guide.zh-CN.md#写纯文本资料) 和 [LaTeX 数学公式](docs/guide.zh-CN.md#latex-数学公式)，也可[批量上传文件](docs/guide.zh-CN.md#上传文件)。
- **整理资源。** 搜索、置顶、调整顺序，批量改[分类](docs/guide.zh-CN.md#管理资源分类)或增删[标签](docs/guide.zh-CN.md#管理资源标签)。可把资源复制为草稿，或从[回收站恢复](docs/guide.zh-CN.md#批量删除资源)。
- **维护资料库。** [查看历史版本](docs/guide.zh-CN.md#时间与版本)、恢复附件、检测重复文件、检查失效链接，也可[用 JSON 迁移资源](docs/guide.zh-CN.md#资源工具)。修改标题或替换附件后，原资源链接仍然有效。

## 发布与备份

| 目标 | 操作 | 数据范围 |
| --- | --- | --- |
| 继续编辑 | [保存到本机](docs/guide.zh-CN.md#附件备份与冲突) | 工作副本包含私有资源和本机历史。完整备份时请一并复制隐藏目录。 |
| 迁移资源 | [导出资源 JSON](docs/guide.zh-CN.md#资源工具) | 包含草稿、归档和本机附件，排除回收站和历史版本。导入后生成新草稿。请妥善保管。 |
| 手动部署 | [导出网站](docs/guide.zh-CN.md#发布静态文件) | 解压 `homepage-site.zip`，将包含 `.nojekyll` 的全部解压内容上传到静态托管平台。 |
| 从编辑器发布 | [连接 GitHub](docs/guide.zh-CN.md#从编辑器发布到-github) | 把公开网站文件同步到独立仓库。在发布分支启用 [GitHub Pages](docs/guide.zh-CN.md#首次发布到-github-pages)。 |

**请将工作副本保存在私有位置。** 网站只收录可见栏目中的已发布资源，历史版本默认私有。仍有公开条目引用的共享附件会继续提供下载。下架后请重新发布，旧提交或已经下载的副本仍可能保留原内容。

## 参与贡献

在项目根目录运行 `node --test`。[贡献指南](CONTRIBUTING.zh-CN.md)介绍了源码结构、本机测试、发布验收和使用示例资料反馈问题的方法。首个版本的下载说明见 [v1.0.0 发布记录](docs/releases/v1.0.0.md)。

## 许可与致谢

项目代码采用 [MIT 许可](LICENSE)。使用者自行添加的资料由相应权利人保留权利。页面布局参考了 [Haolei Weng 的个人主页](https://haoleiweng.github.io/)。

阅读器基于 [Mozilla PDF.js](https://github.com/mozilla/pdf.js)，采用 Apache 2.0 许可。库、字符映射、字体和图像解码器的许可随[项目一同提供](assets/pdfjs/LICENSE.txt)。

网站内置 [Marked](https://github.com/markedjs/marked)（[MIT 许可](assets/marked-LICENSE.md)）解析 Markdown，使用 [KaTeX](https://katex.org/)（[MIT 许可](assets/katex/LICENSE.txt)）排版数学公式。

二维码由 Kazuhiko Arase 的 QRCode for JavaScript 在本地生成，采用 [MIT 许可](assets/qrcode-LICENSE.txt)。

内置 Roboto 字体采用 [SIL Open Font License 1.1](assets/roboto-LICENSE.txt)。社交图标来自 [Simple Icons 11.15.0](https://github.com/simple-icons/simple-icons/tree/11.15.0)，附有 [CC0 声明](assets/simple-icons-LICENSE.md)。相关品牌名称和商标归各自权利人所有。
