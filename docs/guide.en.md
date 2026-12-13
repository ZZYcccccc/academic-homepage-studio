# User guide

[Project overview](../README.md) · [简体中文](guide.zh-CN.md)

To try the example, open `index.html` in your browser. Use the top bar to switch between English and Chinese or light and dark mode. On a phone, open the menu in the upper left.

**Keep the full template for editing.** Make a working copy for your own content and use a separate folder for the published site. The exported `homepage-site.zip` contains only the files visitors need.

[Start the editor](#start-the-editor) · [Make your first edit](#make-your-first-edit) · [Publish to GitHub](#publish-from-the-editor) · [Export a ZIP](#export-and-publish) · [Edit the files directly](#edit-the-files-directly)

## Start the editor

Extract the full template to a folder you can write to. The editor requires [Node.js](https://nodejs.org/) 22 or later. Viewing the site requires only a browser.

| System | How to start |
| --- | --- |
| macOS | In Finder, double-click [启动编辑.command](../启动编辑.command). |
| Windows | Double-click [启动编辑.bat](../启动编辑.bat). |
| Linux | Run `sh 启动编辑.sh` in the project folder, or open [启动编辑.sh](../启动编辑.sh) in a file manager that supports running scripts. |

The launcher tries to open the [editor](http://127.0.0.1:4173/admin/) in your default browser. **Keep the terminal window open.** Starting the same project again reuses its running editor. If another program occupies port 4173, the launcher tries nearby ports. Use the addresses printed in the terminal if they differ from the links in this guide.

You can also run `node tools/launch.mjs` in the project folder. To open the browser yourself, run `node tools/editor.mjs` and follow the printed link. Addresses beginning with `127.0.0.1` work only on the computer running the editor. Press **Ctrl+C** in the terminal when you finish.

## Make your first edit

The management interface is in Chinese. The controls below are listed by their on-screen labels.

1. Open **个人资料** (Profile). Choose **保留现有资料** (Keep existing content) to replace the examples one by one, or **从空白开始** (Start from scratch) for a blank draft. Opening the editor leaves your files unchanged. The browser remembers your choice for this project. Switching browsers or addresses, or clearing browser data, may bring the prompt back.
2. Enter your name under **姓名** in at least one language. For bilingual fields, the site uses the available text when the other language is empty. Supply both versions if you want a translation.
3. Check the live preview on the right, or select **预览** (Preview) on a narrow screen. Switch between **中** and **EN**, then try the desktop and phone icons. Draft text and new attachments exist only in this tab until you save. Reloading or closing it loses unsaved edits.
4. Select **保存到本机** (Save locally) to write changes to your working copy. Open **访客视图** ([Visitor view](http://127.0.0.1:4173/preview/)) to check the saved site and test downloads. To discard all changes since your last save, select **撤销修改** (Discard changes).
5. When ready, [publish from the editor](#publish-from-the-editor) or [export a ZIP](#export-and-publish) for manual upload.

### Find a setting or section

| Sidebar label | What to edit |
| --- | --- |
| 个人资料 · Profile | Use **选择头像** to choose a portrait. Fill in **单位** (affiliation), **职位** (position), **电子邮箱** (email) and **办公地址** (office address). |
| 个人简介 · Biography | Write your introduction and research interests. Leave a blank line between paragraphs. |
| 职业经历 · Experience and 教育经历 · Education | List the latest entry first. Check 至今 for a current position or degree in progress. School location and minor are optional. Enter only the subject for a minor. The site adds “Minor in” or “辅修” automatically. |
| 学术与社交链接 · Academic and social links | Paste full profile URLs. Clear a URL to hide its icon. |
| 新闻 · News | Write blog posts and research updates. Select 置顶这篇文章 to pin a post. Pinned and regular posts each appear newest first. |
| 研究 · Research | Manage published papers and working papers, including PDF attachments. |
| 教学 · Teaching and 学生 · Students | Group courses and syllabi by institution. Organize students by degree or project. |
| 资源 · Resources and 资源分类 · Categories | Select 置顶这份资源 to pin a file, such as your CV. Replace the PDF under **个人简历（CV）** or add one in the **个人简历** category. Update your CV and homepage history separately. |
| 网站设置 · Site settings | Set the initial language, theme, footer date, visible pages and paper search options. Visitors' own language and theme choices take precedence when browser storage is available. |

### Start over or restore the examples

Under **网站设置 → 模板与资料** (Site settings → Template and content), either action replaces your current draft. **Save any edits you want to keep first.**

- **清空资料草稿** (Clear draft) clears personal details, links, history and section entries. It restores the default grayscale avatar and keeps your site settings and resource categories. Enter a name before saving.
- **恢复示例** (Restore examples) loads the original bilingual data, settings and four attachments, including the sample CV, from [tools/example/](../tools/example/). Keep this folder intact. To recover your own earlier content, use a local backup.

Review the draft and choose **保存到本机** to apply it or **撤销修改** to return to the last saved version.

### Attachments, backups and conflicts

Each file can be up to 50 MiB. A save request can total up to 160 MiB, including form data. Save large batches in stages. Use PNG, JPEG, WebP or GIF for portraits and PDF for papers. Resource uploads go to `assets/resources/` and other uploads to `assets/uploads/`.

When you save in the management interface, the editor copies previous versions of changed data files into a timestamped folder under `.homepage-backups/` in the project root. It also moves replaced or removed attachments there when no other entry uses them. To restore a backup, first make a copy of your current files, then copy the backed-up files to their original relative paths. **Keep backups private.**

If another tab or a manual edit changed the files, the editor warns of a conflict. Copy your draft text somewhere safe, reload the editor, review the newer version and reapply your changes.

### Write a plain text resource

1. Start the editor and choose **资源 → 写纯文本** or [open the writer](http://127.0.0.1:4173/admin/#write). Enter a title and press Enter to start the body. Write in Chinese, English or both. A missing translation falls back to the available text.
2. Use **专注** to hide the toolbars and Esc to bring them back. The footer shows a live count. Its font, size and theme controls affect only the writing view. Open **设置** to choose a category, add keywords or a summary, or pin the piece.
3. The browser keeps a temporary draft for the current project. Return to **写纯文本** for an unfinished new piece or expand a saved entry and choose **编辑纯文本**. Clearing site data removes temporary drafts.
4. Press **⌘S** or **Ctrl+S** to save this piece to the project. Check it in [visitor view](http://127.0.0.1:4173/preview/#resources) before publishing. Visitors can share a link ending in `#resources/ID` or download the displayed body as a UTF-8 .txt file. Paragraphs and spacing are preserved.

![The local writer with its language switch, text statistics and resource settings](images/text-writer.png)

### Add a post or upload a file quickly

With the editor running, open [News](http://127.0.0.1:4173/#news) and choose **New post** (写文章), or open [Resources](http://127.0.0.1:4173/#resources) and choose **Upload resource** (上传资源). Expand the optional translation field if needed. **Save to project** (保存到项目) writes directly to your local files. A blank resource name defaults to the filename. Files with matching names are stored separately. Use the [editor](http://127.0.0.1:4173/admin/) to revise or delete existing entries.

## Publish from the editor

Use the [full template from main](https://github.com/ZZYcccccc/academic-homepage-studio/archive/refs/heads/main.zip) for direct publishing. Check both languages, contact details and attachments in **访客视图** (Visitor view). Replace the examples before you publish. The editor uploads the same public files as the ZIP export. Your editor, token, local backups and hidden entries stay on your computer.

1. [Create a public repository](https://github.com/new) on GitHub.com or use an existing one you can write to. A separate, empty repository works well. Keep the default SHA-1 format. For a personal site, name it `username.github.io`, replacing `username` with your lowercase GitHub login.
2. At the bottom of the editor sidebar, open **[GitHub 发布设置](http://127.0.0.1:4173/admin/#github)** (GitHub publishing settings). Enter `owner/repo` or the repository URL under **公开仓库**. The editor detects the default branch and publishes to its root.
3. Click **在 GitHub 创建专用令牌** to create a [fine-grained personal access token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens). Check **Resource owner**, choose **Only select repositories**, select only your site repository and set **Contents** to **Read and write**. Click **Generate token**.
4. Paste the token only into **GitHub 访问令牌** in the local editor. Keep it out of project files, messages and screenshots. Click **连接 GitHub** (Connect). You can save it in macOS Keychain when offered. Otherwise the editor forgets it when the local server stops.
5. Click **发布到 GitHub** (Publish) at the top right. Confirm saving any pending edits. On the first publish, review any files marked for replacement. Use **确认覆盖并发布** only if you intend to replace them. [Enable GitHub Pages](#first-deployment-to-github-pages) if needed.

For later updates, click **发布到 GitHub** again. Unchanged files need no new commit. Open **查看部署记录** to check deployment before refreshing your site. Local saves and ZIP exports never trigger publication.

### Connection and publishing help

- **Generate token does nothing.** Try **Expiration → Custom** and choose a valid future date within the next year. [GitHub Community discussion](https://github.com/orgs/community/discussions/212073)
- **Access denied or token expired.** Check repository access and Contents permissions. To replace a token or switch repositories, use **断开连接** (Disconnect) in the editor and reconnect. Disconnecting clears local authorization. To revoke a token, delete it in [GitHub token settings](https://github.com/settings/personal-access-tokens).
- **Remote changes detected.** Publishing stops before overwriting divergent changes. Keep `.homepage-publish.json` with your working copy. It records the destination, last published commit and managed assets. Review the latest commit and reconcile local and remote files before retrying. The editor never force-pushes.

## Export and publish

1. In [Visitor view](http://127.0.0.1:4173/preview/), check both languages, links and downloads. Replace the sample profiles, papers, student records, posts and resources. Confirm that every visible detail and attachment is suitable for public access.
2. Choose **导出网站** (Export site) at the top of the editor. On a narrow screen, look for the download icon. If you have unsaved edits, you can confirm a save before export. The browser downloads `homepage-site.zip`. Publishing to GitHub is a separate step.
3. Extract the ZIP into an empty folder and open its `index.html` to check the result. When viewing local files, some browsers open PDFs or text documents directly. Right-click the link to save a copy.
4. Copy the **contents of the extracted folder** into the GitHub Pages publishing directory. Include `index.html`, the hidden `.nojekyll` file and all sibling files and folders. Preserve the folder structure. No build step is needed. Keep your working project and ZIP outside the published directory.
5. On later updates, remove obsolete files from the publishing directory so old download links no longer work.

The export includes the page, styles, scripts, project MIT license, visible section data, fonts, icons, their licenses and the local attachments used by public entries. External links stay intact. Keep local attachments under `assets/`. A missing public file prevents export. The archive excludes the editor, launchers, original example pack, backups, unused attachments and entries from hidden sections. Hiding a section preserves its local data. A shared attachment stays in the archive if any public entry links to it.

Allow enough temporary disk space for the archive. ZIP32 exports must be smaller than 4 GiB and contain fewer than 65,535 files.

To share a section, append `#home`, `#news`, `#research`, `#teaching`, `#students` or `#resources` to your public site URL. To share a specific article, open it and copy the full address ending in `#news/POST_ID`.

### First deployment to GitHub Pages

After the first upload, check that the repository contains `index.html`. In **Settings → Pages**, under **Build and deployment**, choose **Deploy from a branch**. For direct publishing, select the repository's default branch (often `main`) and `/ (root)`, then **Save**. For manual uploads, select the branch and folder containing `index.html`. See [GitHub’s publishing source guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Edit the files directly

You can skip this section if you use the management interface. In your working copy, use `en` for English and `zh` for Chinese. Copy a complete example entry when adding an item. Keep commas between adjacent entries and preserve each array declaration even when the list is empty. Save the file and refresh the browser to see changes.

| File | Variables and contents |
| --- | --- |
| [content.js](../content.js) | `profile`, `experience`, `education`, `socialLinks`, `teaching` and `studentGroups` |
| [content/news.js](../content/news.js) | `newsItems` for blog posts and research updates |
| [content/publications.js](../content/publications.js) | `publications` for papers and `paperSearch` for search options |
| [content/resources.js](../content/resources.js) | `resourceCategories` and `resources` for downloads |

### Profile, history and teaching

- In `profile`, set `company` and `position` for the current affiliation and role. Each string in `bio.en` or `bio.zh` becomes a paragraph. Wrap a phrase such as `**Example University**` in double asterisks for dark blue emphasis. Add research interests in `interests`. Set `updated` to a month such as `"2026-12"` or to `""` to hide it. Site preferences live in `profile.settings` when configured.
- For a portrait, set `profile.avatar` to a path such as `"assets/photo.jpg"`. A vertical image with a 5∶6 aspect ratio works well. Keep `assets/avatar.svg` for the browser tab icon.
- For both history lists, set `institution`, `start` and `end`. Use `position` in `experience` and `degree` in `education`. Use `end: ""` for an ongoing entry. List entries newest first and use `[]` to hide an entire list. Update the current position in `profile` separately.
- Education entries also accept optional bilingual `location` and `minor` fields. Dates and locations appear on the right on desktop and below the degree and minor on phones.
- To change the fonts, edit `--font-heading` for names, headings and schools, and `--font-body` for body text at the top of [style.css](../style.css). Browsers use the first available font for each character.
- In `socialLinks`, replace the example Google Scholar, ORCID, GitHub, LinkedIn and arXiv links with full profile URLs. Use `""` to hide an icon. Reorder the lines to change the icon order.
- In `teaching`, add each course to the institution's `courses` array. For a `syllabus` or paper attachment, use a full HTTPS URL or a relative path such as `"assets/paper.pdf"`. Omit optional links when unavailable. In `studentGroups`, edit each group's `title` and `students` list.

### News and resources

Each plain text entry in the resources array has a unique `id`, `kind: "text"`, and `title` and `text` objects with `zh` or `en` strings. Omit `file` for these entries. Keep the ID unchanged to preserve shared links.

You can pin multiple posts and resources. Expand an entry, check or clear its pin option, save and publish. The quick post and upload forms also offer this option. Filters and searches apply to pinned items too. When editing files directly, add `pinned: true` to the entry. Remove the field or set it to `false` to unpin.

Give each post a unique `id` and keep it stable so shared links continue to work. Use `"blog"` or `"research"` for `type`, `YYYY-MM-DD` for `date` and an optional related link in `url`.

Pinned resources appear first. Each group keeps its file order. Set `file` to a path relative to `index.html`. Optional fields include `filename` for the suggested download name, `bytes` for the displayed size and `keywords` for search. When retiring an item manually, check whether any other entry uses the attachment before removing it from the working and published folders.

Define category labels in `resourceCategories`. Set each item's `category` to a matching key such as `"cv"`. Start a key with a lowercase English letter and use only lowercase letters, digits, underscores and hyphens. Keep `other` for missing or unrecognized categories. Uploaders can choose any category. Visitors see only categories with resources.

On the [Resources page](http://127.0.0.1:4173/preview/#resources), combine category and file format filters. Search covers English and Chinese titles, plain text bodies, descriptions, category labels, filenames and keywords. It skips the text inside attachments. Try `文献 Excel` with the samples. Every space-separated term must match. The **×** clears the query and keeps the filters. **Reset filters** restores the full list.

### Papers, search and citations

1. Add a complete object to `publications`. Use `status: "published"` for published papers and `status: "working"` for working papers. Published papers appear first. Each group sorts by `year`, newest first, preserving file order within a year. Empty groups disappear.
2. Fill in `title`, `authors`, `venue` and `abstract`. List authors in credit order. Names matching your Chinese or English profile name appear in bold. Optional keywords such as `keywords: { en: ["Causal inference"], zh: ["因果推断"] }` appear below the expanded abstract.
3. Add optional `url`, `pdf`, `arxiv`, `code` and `data` links. Leave a field empty or omit it to hide its button.
4. When a working paper is published, update its existing `status`, `year` and `venue`. Add `volume`, `issue` and `pages` as appropriate.

Search matches titles, authors, years, venues, keywords, publication status and, by default, abstracts in both languages. It ignores capitalization and requires every term to match. Try `Lin 2025` or `迁移学习 徐佳`. The year menu follows the papers in the list. Combine it with status and text filters. Switching languages preserves the filters. Use **×** to clear just the query or **Reset filters** to show all papers.

In `paperSearch`, set `enabled` to `false` to hide the search bar. Individual switches include `yearFilter`, `statusFilter`, `searchAbstract`, `highlight` and `showResultCount`.

Expand a paper's BibTeX entry to copy it. **Export BibTeX** downloads the current results as `publications.bib` or all papers when no filters are active. Generated citations prefer English text and use `@article` for published papers and `@misc` for working papers. Supply an official citation in `bib` to override the generated entry.
