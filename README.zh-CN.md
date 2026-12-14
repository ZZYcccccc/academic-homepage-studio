# Academic Homepage Studio

[![Node.js 22 及以上](docs/images/badge-node.svg)](https://nodejs.org/) [![MIT 许可](docs/images/badge-license.svg)](LICENSE)

[English](README.md) · **简体中文** · [使用指南](docs/guide.zh-CN.md)

用中文表单制作中英双语学术主页。在本机编辑资料，预览手机和电脑上的效果，再直接发布到自己的 GitHub 仓库，或导出静态网站 ZIP。

**[查看在线演示 ↗](https://zzycccccc.github.io/academic-homepage-studio/)** · [使用此模板](https://github.com/ZZYcccccc/academic-homepage-studio/generate) · [下载 main 分支完整模板](https://github.com/ZZYcccccc/academic-homepage-studio/archive/refs/heads/main.zip)

[![电脑端中文学术主页和手机端深色英文资源页](docs/images/overview-zh-CN.png)](https://zzycccccc.github.io/academic-homepage-studio/)

*截图中的人物、论文和简历均为示例。社交图标默认指向各平台首页，请换成自己的个人链接。*

## 先试用

可以先去[研究页](https://zzycccccc.github.io/academic-homepage-studio/#research)筛选论文，或从[资源页](https://zzycccccc.github.io/academic-homepage-studio/#resources)预览和下载示例简历。想离线浏览时，解压完整模板，双击 `index.html` 即可。

使用表单编辑时，先安装 [Node.js](https://nodejs.org/) 22 或更高版本。编辑器只在本机运行，无需安装其他依赖。

| 系统 | 启动方式 |
| --- | --- |
| macOS | 双击 `启动编辑.command` |
| Windows | 双击 `启动编辑.bat` |
| Linux | 在项目目录运行 `sh 启动编辑.sh` |

如果解压后启动文件缺少执行权限，或想直接用终端启动，三种系统都可以在项目目录运行 `node tools/launch.mjs`。编辑时请保持终端窗口打开。如果浏览器没有自动弹出，请打开终端里显示的管理地址。

## 换成自己的资料

1. 选择「保留现有资料」逐项替换示例，或选「从空白开始」清空草稿。
2. 填写姓名和单位，切换中英文、电脑和手机预览。只填一种语言时，另一种语言会沿用已填内容。
3. 在「资源 → 添加资源」中选择[批量上传文件](docs/guide.zh-CN.md#上传文件)、[添加外部链接](docs/guide.zh-CN.md#添加外部链接)或[写纯文本和 Markdown](docs/guide.zh-CN.md#写纯文本资料)。每份资源可归入一个[分类](docs/guide.zh-CN.md#管理资源分类)，也可添加多个[标签](docs/guide.zh-CN.md#管理资源标签)。
4. 点击「保存到本机」，再打开「更多操作 → 访客视图」检查已保存的版本。管理后台会在 `.homepage-backups/` 中备份修改前的数据文件。

![中文管理后台左侧的个人资料表单和右侧的实时预览](docs/images/editor.png)

## 访客能看到什么

网站默认使用「简洁」风格。顶栏有两个布局图标，左边是「经典」，右边是「简洁」，蓝色表示当前风格。浏览器会分别记住风格、语言和深浅色选择。

- **首页**展示单位、职位、职业经历、教育经历和学术社交链接。教育经历可选填学校所在地和辅修专业。年份和地点在电脑上靠右对齐，在手机上排到专业下方。
- **新闻**可置顶多篇博客或研究动态，每篇文章都可以单独分享。
- **研究**将已发表论文和工作论文按年份分组。访客可以按作者、关键词、年份和发表状态筛选，并导出匹配论文的 BibTeX。
- **教学与学生**按学校介绍课程和教学大纲，按组展示学生名单。
- **资源**可切换列表和卡片视图，按名称、时间或文件大小排序。搜索结果高亮关键词，可结合分类、类型和多标签筛选。阅读后返回原位置。在后台可置顶多份资源，拖动调整默认顺序。
- **[资源管理](docs/guide.zh-CN.md#后台资源管理)** 可搜索和批量改分类、增删标签，把资源复制为草稿，或从回收站恢复。资源工具支持文件查重、外链检查和 JSON 导入导出。草稿、归档和回收站仅保存在本机。
- 访客能打开链接，预览文档、代码和音视频，阅读 Markdown，复制原文或下载文件。
- **[LaTeX 数学公式](docs/guide.zh-CN.md#latex-数学公式)** 支持在 Markdown 中实时预览和离线阅读，点击公式即可复制源码。
- **[分享资源](docs/guide.zh-CN.md#分享资源)** 时，点标题打开详情页，可复制分享链接或下载二维码。修改标题、调整分类或更换附件后，原链接和二维码仍然有效。
- **[时间与版本](docs/guide.zh-CN.md#时间与版本)** 自动记录创建和更新时间。可按时间排序、填写发布日期和版本说明、恢复旧版文件或正文。历史版本默认仅保存在本机。
- **[PDF 阅读器](docs/guide.zh-CN.md#在线阅读-pdf)** 支持跳页、全文搜索和高亮、缩放、全屏阅读及原件下载。关闭后保留列表筛选和阅读前的位置。

在示例研究页输入 `treatment`，再选择 `2025` 年，可以看到标题和摘要中的匹配词。

![组合筛选后剩下一篇论文，标题和摘要中的关键词被高亮显示](docs/images/research.png)

## 发布个人网站

- **一键发布。** 用 `main` 分支的编辑器，在「GitHub 发布设置」中连接自己的公开主页仓库。以后点击「发布到 GitHub」即可更新网站。[查看首次连接步骤](docs/guide.zh-CN.md#从编辑器发布到-github)。
- **手动上传。** 点击「更多操作 → 导出网站」下载 `homepage-site.zip`。解压到空文件夹，再将包含 `index.html`、`.nojekyll` 和许可文件的全部解压内容上传到发布目录。[查看 GitHub Pages 设置步骤](docs/guide.zh-CN.md#首次发布到-github-pages)。

**请单独保留自己的工作副本。** 两种方式都只发布公开内容和需要的文件，排除后台、令牌、备份、隐藏栏目的条目和未引用的附件。仅保存到本机或导出 ZIP 不会更新线上网站。

## 常用文件

| 想修改的内容 | 对应文件 |
| --- | --- |
| 个人资料、职业与教育经历、教学、学生 | [content.js](content.js) |
| 论文、新闻、资源 | [论文](content/publications.js) · [新闻](content/news.js) · [资源](content/resources.js) |
| 字体、布局、页面功能 | [style.css](style.css) · [index.html](index.html) · [site.js](site.js) |
| 恢复示例、找回备份、手动修改字段 | [完整使用指南](docs/guide.zh-CN.md) |

在项目根目录运行 `node --test` 可检查保存、恢复、导出和发布功能。发布测试使用模拟的 GitHub 请求。[查看早期版本说明](docs/releases/v1.0.0.md)。

## 许可与致谢

项目代码采用 [MIT 许可](LICENSE)。使用者自行添加的资料由相应权利人保留权利。页面布局参考了 [Haolei Weng 的个人主页](https://haoleiweng.github.io/)。

阅读器基于 [Mozilla PDF.js](https://github.com/mozilla/pdf.js)，采用 Apache 2.0 许可。库、字符映射、字体和图像解码器的许可随[项目一同提供](assets/pdfjs/LICENSE.txt)。

网站内置 [Marked](https://github.com/markedjs/marked)（[MIT 许可](assets/marked-LICENSE.md)）解析 Markdown，使用 [KaTeX](https://katex.org/)（[MIT 许可](assets/katex/LICENSE.txt)）排版数学公式。

二维码由 Kazuhiko Arase 的 QRCode for JavaScript 在本地生成，采用 [MIT 许可](assets/qrcode-LICENSE.txt)。

内置 Roboto 字体采用 [SIL Open Font License 1.1](assets/roboto-LICENSE.txt)。社交图标来自 [Simple Icons 11.15.0](https://github.com/simple-icons/simple-icons/tree/11.15.0)，附有 [CC0 声明](assets/simple-icons-LICENSE.md)。相关品牌名称和商标归各自权利人所有。
