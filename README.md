# Academic Homepage Studio

[![Node.js 22 or later](docs/images/badge-node.svg)](https://nodejs.org/) [![MIT license](docs/images/badge-license.svg)](LICENSE)

**English** · [简体中文](README.zh-CN.md) · [User guide](docs/guide.en.md)

Build a personal academic website in English and Chinese. Edit and preview your site locally, then publish directly to your own GitHub repository or export a static ZIP.

**[Explore the live demo ↗](https://zzycccccc.github.io/academic-homepage-studio/)** · [Use this template](https://github.com/ZZYcccccc/academic-homepage-studio/generate) · [Download ZIP from main](https://github.com/ZZYcccccc/academic-homepage-studio/archive/refs/heads/main.zip)

[![A desktop profile in English next to the Chinese resource library on a phone in dark mode](docs/images/overview-en.png)](https://zzycccccc.github.io/academic-homepage-studio/)

*The profile, papers and CV are examples. The social icons point to platform homepages until you add your own links.*

## Try the template

Visit [Research](https://zzycccccc.github.io/academic-homepage-studio/#research) to filter papers, or [Resources](https://zzycccccc.github.io/academic-homepage-studio/#resources) to preview and download the sample CV. To browse offline, extract the ZIP and open `index.html`.

To edit with forms, install [Node.js](https://nodejs.org/) 22 or later. The editor runs locally and uses only built-in Node.js modules. Its controls are in Chinese, with [English instructions for each section](docs/guide.en.md#find-a-setting-or-section).

| Platform | Start the editor |
| --- | --- |
| macOS | Double-click `启动编辑.command` |
| Windows | Double-click `启动编辑.bat` |
| Linux | Run `sh 启动编辑.sh` in the project folder |

On any platform you can also run `node tools/launch.mjs` from the project folder, including when a ZIP extractor drops executable permissions. Keep the terminal open. If the browser doesn’t open automatically, use the address printed in the terminal.

## Make it yours

1. Choose **保留现有资料** to replace the examples one at a time or **从空白开始** for a blank draft.
2. Enter your name and affiliation. Preview the page in both languages and at phone or desktop width. When one translation is missing, the site shows the available text.
3. Under **资源 → 添加资源**, [upload files in batches](docs/guide.en.md#upload-a-file), [add a web link](docs/guide.en.md#add-a-web-link) or [write plain text or Markdown](docs/guide.en.md#write-a-plain-text-resource). Organize items by [category](docs/guide.en.md#manage-resource-categories) and [tags](docs/guide.en.md#manage-resource-tags).
4. Click **保存到本机** to save locally. Open **更多操作 → 访客视图** to check the saved version. The editor keeps backups of changed data files in `.homepage-backups/`.

![Local editor showing the profile form and a live preview](docs/images/editor.png)

## What visitors can do

The site opens in **Modern** by default. In the top bar, choose the left layout icon for **Classic** or the right one for **Modern**. The active icon is blue. The browser remembers the layout, language and light or dark mode separately.

- **Home** shows your affiliation, professional experience, education and academic profiles. Education entries can include a location and a minor. Dates and locations move below the degree on phones.
- **News** lets you pin important posts above other blog articles and research updates. Each article has a shareable link.
- **Research** groups published and working papers by year. Filter by author, keyword, year or status, then export the matching citations as BibTeX.
- **Teaching and Students** organize courses, syllabi and student groups.
- **Resources** offers list and card views, highlighted search results and filters for categories, file types and tags. Visitors can sort by name, date or file size, then return from an entry without losing their place. Pin several items and arrange them in the editor to set the default order.
- **[Resource management](docs/guide.en.md#manage-resources)** includes search, bulk category and tag changes, draft copies and recovery from Trash. Check duplicate files and external links or transfer resources as JSON. Drafts, archived items and Trash stay local.
- Visitors can open links, preview documents, code and media, read Markdown, copy the source or download files.
- **[LaTeX math](docs/guide.en.md#latex-math)** renders offline in Markdown. Preview equations as you type and click any formula to copy its source.
- **[Share a resource](docs/guide.en.md#share-a-resource)** by selecting its title and copying the page link or downloading a QR code. The link stays the same when you rename the entry, change its category or replace its file.
- **[Dates and versions](docs/guide.en.md#dates-and-versions)** track creation and update times. Sort by either date, set a publication date, write release notes and restore older files or text. History stays private on your computer by default.
- **[PDF reader](docs/guide.en.md#read-a-pdf)** opens in place with page navigation, highlighted search results, zoom, full screen and the original download. Closing it restores the filtered list.

Try searching for `treatment` and selecting `2025` in the sample research page.

![A keyword and year filter narrow four papers down to one, with matching terms highlighted in the abstract](docs/images/research.png)

## Publish your site

- **Direct to GitHub.** Use the editor from `main`. Connect a dedicated public repository in **GitHub 发布设置** (GitHub settings). Click **发布到 GitHub** (Publish to GitHub) to update the site from the editor. [Set up publishing](docs/guide.en.md#publish-from-the-editor).
- **Manual upload.** Click **更多操作 → 导出网站** to download `homepage-site.zip`. Extract it into an empty folder and upload its contents, including `index.html`, `.nojekyll` and the license files. [Set up GitHub Pages](docs/guide.en.md#first-deployment-to-github-pages).

**Keep your working copy private.** Both methods include public entries and the files they reference. They exclude the editor, credentials, backups, hidden entries and unused attachments. Saving locally or exporting a ZIP leaves your live site unchanged.

## Working with the files

| Task | Where to look |
| --- | --- |
| Edit your profile, experience, education, courses or students | [content.js](content.js) |
| Update papers, posts or resources | [Publications](content/publications.js) · [News](content/news.js) · [Resources](content/resources.js) |
| Change typography, layout or page behavior | [style.css](style.css) · [index.html](index.html) · [site.js](site.js) |
| Restore examples, recover a backup or edit fields by hand | [Full user guide](docs/guide.en.md) |

Run `node --test` from the project root to check storage, exports and publishing. Tests simulate GitHub requests. [Earlier release notes](docs/releases/v1.0.0.md)

## License and credits

The project code is available under the [MIT license](LICENSE). Authors retain their rights to the content they add. The layout takes inspiration from [Haolei Weng’s homepage](https://haoleiweng.github.io/).

The reader uses [Mozilla PDF.js](https://github.com/mozilla/pdf.js) under Apache 2.0. See the [bundled notices](assets/pdfjs/LICENSE.txt) for the library, character maps, fonts and image decoders.

The site bundles [Marked](https://github.com/markedjs/marked) ([MIT license](assets/marked-LICENSE.md)) for Markdown and [KaTeX](https://katex.org/) ([MIT license](assets/katex/LICENSE.txt)) for math.

QR codes are generated locally with Kazuhiko Arase’s [QRCode for JavaScript](assets/qrcode-LICENSE.txt) under the MIT license.

The bundled Roboto font uses the [SIL Open Font License 1.1](assets/roboto-LICENSE.txt). The social icons come from [Simple Icons 11.15.0](https://github.com/simple-icons/simple-icons/tree/11.15.0) with its [CC0 notice](assets/simple-icons-LICENSE.md). Brand names and marks belong to their respective owners.
