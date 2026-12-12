# Academic Homepage Studio

[![版本 1.0.0](docs/images/badge-version.svg)](docs/releases/v1.0.0.md) [![Node.js 22 及以上](docs/images/badge-node.svg)](https://nodejs.org/) [![MIT 许可](docs/images/badge-license.svg)](LICENSE)

[English](README.md) · **简体中文** · [使用指南](docs/guide.zh-CN.md)

用中文表单制作中英双语学术主页。在电脑上管理个人资料、论文、课程和简历，实时预览手机与电脑上的效果，最后导出可发布到 GitHub Pages 的静态网站。

**[查看在线演示 ↗](https://zzycccccc.github.io/academic-homepage-studio/)** · [使用此模板](https://github.com/ZZYcccccc/academic-homepage-studio/generate) · [下载完整模板](https://github.com/ZZYcccccc/academic-homepage-studio/archive/refs/heads/main.zip)

[![电脑端中文学术主页和手机端深色英文资源页](docs/images/overview-zh-CN.png)](https://zzycccccc.github.io/academic-homepage-studio/)

*截图中的人物、论文和简历均为示例。社交图标默认指向各平台首页，请换成自己的个人链接。*

## 先试用

可以先去[研究页](https://zzycccccc.github.io/academic-homepage-studio/#research)筛选论文，或从[资源页](https://zzycccccc.github.io/academic-homepage-studio/#resources)下载示例简历。想离线浏览时，解压完整模板，双击 `index.html` 即可。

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
3. 点击「保存到本机」，再打开「访客视图」检查已保存的版本。管理后台会在 `.homepage-backups/` 中备份修改前的数据文件。

![中文管理后台左侧的个人资料表单和右侧的实时预览](docs/images/editor.png)

## 访客能看到什么

- **首页**展示单位、职位、职业经历、教育经历和学术社交链接。
- **新闻**按时间展示博客和研究动态，每篇文章都可以单独分享。
- **研究**将已发表论文和工作论文按年份分组。访客可以按作者、关键词、年份和发表状态筛选，并导出匹配论文的 BibTeX。
- **教学与学生**按学校介绍课程和教学大纲，按组展示学生名单。
- **资源**提供简历和资料下载，可以按关键词、分类和格式查找。

在示例研究页输入 `treatment`，再选择 `2025` 年，可以看到标题和摘要中的匹配词。

![组合筛选后剩下一篇论文，标题和摘要中的关键词被高亮显示](docs/images/research.png)

## 发布个人网站

点击「导出网站」下载 `homepage-site.zip`。将它解压到空文件夹，检查链接和附件，再把包含 `index.html`、`.nojekyll` 和许可文件的全部解压内容上传到发布目录。[查看 GitHub Pages 设置步骤](docs/guide.zh-CN.md#首次发布到-github-pages)。

**请单独保留自己的工作副本。** 导出包只包含对外展示的内容和需要的文件，后台、备份、隐藏栏目的条目和未引用的附件都会被排除。导出过程不会自动上传到 GitHub。

## 常用文件

| 想修改的内容 | 对应文件 |
| --- | --- |
| 个人资料、职业与教育经历、教学、学生 | [content.js](content.js) |
| 论文、新闻、下载资源 | [论文](content/publications.js) · [新闻](content/news.js) · [资源](content/resources.js) |
| 字体、布局、页面功能 | [style.css](style.css) · [index.html](index.html) · [site.js](site.js) |
| 恢复示例、找回备份、手动修改字段 | [完整使用指南](docs/guide.zh-CN.md) |

开发者可在项目根目录运行 `node --test` 检查保存、恢复和导出功能。测试使用临时文件夹。

## 许可与致谢

项目代码采用 [MIT 许可](LICENSE)。使用者自行添加的资料由相应权利人保留权利。页面布局参考了 [Haolei Weng 的个人主页](https://haoleiweng.github.io/)。

内置 Roboto 字体采用 [SIL Open Font License 1.1](assets/roboto-LICENSE.txt)。社交图标来自 [Simple Icons 11.15.0](https://github.com/simple-icons/simple-icons/tree/11.15.0)，附有 [CC0 声明](assets/simple-icons-LICENSE.md)。相关品牌名称和商标归各自权利人所有。
