# Academic Homepage Studio

**English** · [简体中文](README.zh-CN.md)　|　[User guide](docs/guide.en.md) · [Contributing](CONTRIBUTING.md)

[![Node.js 22 or later](docs/images/badge-node.svg)](https://nodejs.org/) [![MIT license](docs/images/badge-license.svg)](LICENSE)

Build a bilingual academic website for your profile, publications, teaching and research materials. Edit locally in a Chinese-language interface, then publish a static site in English and Chinese. Hosting requires no build step, database or application server.

**[Live demo](https://zzycccccc.github.io/academic-homepage-studio/)** · [Use this template](https://github.com/ZZYcccccc/academic-homepage-studio/generate) · [Download the full project](https://github.com/ZZYcccccc/academic-homepage-studio/archive/refs/heads/main.zip)

[![English desktop homepage and Chinese resource library on a phone in dark mode](docs/images/overview-en.png)](https://zzycccccc.github.io/academic-homepage-studio/)

## Quick start

To browse the examples, open the [live demo](https://zzycccccc.github.io/academic-homepage-studio/) or extract the full project and open `index.html`. To edit, install [Node.js 22 or later](https://nodejs.org/) and run this command in the project folder.

```sh
node tools/launch.mjs
```

You can also double-click `启动编辑.command` on macOS or `启动编辑.bat` on Windows. On Linux, run `sh 启动编辑.sh`. Keep the terminal open. If the browser does not open, follow the printed address, usually [127.0.0.1:4173/admin/](http://127.0.0.1:4173/admin/).

1. Choose **保留现有资料** (Keep existing content). Replace the sample name, affiliation and social links. Enter both translations or leave one blank to reuse the other.
2. Open **资源 → 添加资源** (Resources → Add resource). Upload a file, write an article or add a web link.
3. Choose **保存到本机** (Save locally), then **更多操作 → 访客视图** (More actions → Visitor view). Check both languages and downloads before [publishing](#publish-and-back-up).

## Explore the site

| Section | Try it in the demo | Guide |
| --- | --- | --- |
| [Home](https://zzycccccc.github.io/academic-homepage-studio/#home) | Switch between Classic and Modern, change languages and toggle dark mode. | [Profile and sections](docs/guide.en.md#find-a-setting-or-section) |
| [News](https://zzycccccc.github.io/academic-homepage-studio/#news) | Filter posts and open a story with its own link. | [Quick posting](docs/guide.en.md#add-a-post-or-upload-a-file-quickly) |
| [Research](https://zzycccccc.github.io/academic-homepage-studio/#research) | In English, search for `treatment`, select `2025` and export the matching citation as BibTeX. | [Papers and citations](docs/guide.en.md#papers-search-and-citations) |
| [Teaching](https://zzycccccc.github.io/academic-homepage-studio/#teaching) and [Students](https://zzycccccc.github.io/academic-homepage-studio/#students) | Browse courses by institution and students by group. | [Teaching and student records](docs/guide.en.md#profile-history-and-teaching) |
| [Resources](https://zzycccccc.github.io/academic-homepage-studio/#resources) | Filter by category and tags, switch between cards and a list, then read the sample CV. | [Browsing](docs/guide.en.md#browse-and-order-resources) · [PDF reader](docs/guide.en.md#read-a-pdf) · [Sharing](docs/guide.en.md#share-a-resource) |

## Manage content locally

![The local editor with a Chinese profile form and live preview](docs/images/editor.png)

- **Write and preview.** Edit each language independently, preview [Markdown](docs/guide.en.md#write-a-plain-text-resource) and [LaTeX math](docs/guide.en.md#latex-math), or [upload multiple files](docs/guide.en.md#upload-a-file).
- **Organize resources.** Search, pin and reorder entries. Apply [categories](docs/guide.en.md#manage-resource-categories) or [tags](docs/guide.en.md#manage-resource-tags) in bulk. Copy an entry as a draft or [restore it from Trash](docs/guide.en.md#delete-resources-in-bulk).
- **Maintain your library.** [Review versions](docs/guide.en.md#dates-and-versions), restore an attachment, check for duplicates and broken links, or [transfer resources as JSON](docs/guide.en.md#resource-tools). Titles and attachments can change while the resource link stays the same.

## Publish and back up

| Goal | Action | What it contains |
| --- | --- | --- |
| Keep editing | [Save locally](docs/guide.en.md#attachments-backups-and-conflicts) | The working project includes private resources and local history. Back up the whole folder, including hidden directories. |
| Transfer resources | [Resource JSON](docs/guide.en.md#resource-tools) | Includes drafts, archives and local attachments. Excludes Trash and version history. Imports create new drafts. Keep this file private. |
| Deploy manually | [Export website](docs/guide.en.md#export-and-publish) | Extract `homepage-site.zip` and upload its contents, including `.nojekyll`, to a static host. |
| Publish from the editor | [Connect GitHub](docs/guide.en.md#publish-from-the-editor) | Sends public site files to a separate repository. Enable [GitHub Pages](docs/guide.en.md#first-deployment-to-github-pages) on the publishing branch. |

**Keep your working copy private.** Only published resources in visible sections go into the site. History is private by default. A shared attachment remains available while a public entry needs it. Republish after taking content down. Earlier commits or downloaded copies may persist.

## Contributing

Run `node --test` from the project root. The [contributor guide](CONTRIBUTING.md) covers the source layout, local tests, release checks and how to report a problem with sample data. See the [v1.0.0 release notes](docs/releases/v1.0.0.md) for the original release.

## License and credits

The project code is available under the [MIT license](LICENSE). Authors retain their rights to the content they add. The layout takes inspiration from [Haolei Weng’s homepage](https://haoleiweng.github.io/).

The reader uses [Mozilla PDF.js](https://github.com/mozilla/pdf.js) under Apache 2.0. See the [bundled notices](assets/pdfjs/LICENSE.txt) for the library, character maps, fonts and image decoders.

The site bundles [Marked](https://github.com/markedjs/marked) ([MIT license](assets/marked-LICENSE.md)) for Markdown and [KaTeX](https://katex.org/) ([MIT license](assets/katex/LICENSE.txt)) for math.

QR codes are generated locally with Kazuhiko Arase’s [QRCode for JavaScript](assets/qrcode-LICENSE.txt) under the MIT license.

The bundled Roboto font uses the [SIL Open Font License 1.1](assets/roboto-LICENSE.txt). The social icons come from [Simple Icons 11.15.0](https://github.com/simple-icons/simple-icons/tree/11.15.0) with its [CC0 notice](assets/simple-icons-LICENSE.md). Brand names and marks belong to their respective owners.
