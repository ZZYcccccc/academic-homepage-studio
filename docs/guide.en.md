# User guide

[Project overview](../README.md) · [简体中文](guide.zh-CN.md) · [Contributing](../CONTRIBUTING.md)

Open `index.html` in a browser to try the example. The site opens in **Modern** by default. In the top bar, select the left icon with a rectangular portrait for **Classic** or the right icon with a round portrait for **Modern**. The active icon is blue. Hover over an icon to see its name. On phones, the navigation menu is at the top right in Modern and the top left in Classic.

Use the other controls in the top bar to switch languages or toggle dark mode. The browser remembers these choices separately from the layout.

**Keep the full template for editing.** Make a working copy for your own content and use a separate folder for the published site. The exported `homepage-site.zip` contains only the files visitors need.

[Start](#start-the-editor) · [First edit](#make-your-first-edit) · [Resources](#manage-resources) · [Writing](#write-a-plain-text-resource) · [Backups](#attachments-backups-and-conflicts) · [Publish to GitHub](#publish-from-the-editor) · [Export website](#export-and-publish) · [Files](#edit-the-files-directly)

## Start the editor

Extract the full template to a folder you can write to. The editor requires [Node.js](https://nodejs.org/) 22 or later. Viewing the site requires only a browser.

| System | How to start |
| --- | --- |
| macOS | In Finder, double-click [启动编辑.command](../启动编辑.command). |
| Windows | Double-click [启动编辑.bat](../启动编辑.bat). |
| Linux | Run `sh 启动编辑.sh` in the project folder, or open [启动编辑.sh](../启动编辑.sh) in a file manager that supports running scripts. |

The launcher tries to open the [editor](http://127.0.0.1:4173/admin/) in your default browser. **Keep the terminal window open.** Starting the same project again reuses its running editor. If another program occupies port 4173, the launcher tries nearby ports. Use the addresses printed in the terminal if they differ from the links in this guide.

If an older editor is running, save your work, stop it with **Ctrl+C**, start the updated editor and reload the page. Existing resources work without changes.

You can also run `node tools/launch.mjs` in the project folder. To open the browser yourself, run `node tools/editor.mjs` and follow the printed link. Addresses beginning with `127.0.0.1` work only on the computer running the editor. Press **Ctrl+C** in the terminal when you finish.

## Make your first edit

The management interface is in Chinese. The controls below are listed by their on-screen labels.

1. Open **个人资料** (Profile). Choose **保留现有资料** (Keep existing content) to replace the examples one by one, or **从空白开始** (Start from scratch) for a blank draft. Opening the editor leaves your files unchanged. The browser remembers your choice for this project. Switching browsers or addresses, or clearing browser data, may bring the prompt back.
2. Enter your name under **姓名** in at least one language. For bilingual fields, the site uses the available text when the other language is empty. Supply both versions if you want a translation.
3. Check the live preview on the right. On narrow screens or when editing resources, categories or tags, choose **预览** (Preview) to open it. Try **中** and **EN**, the desktop and phone icons, and both layouts. Save the form before closing or reloading the tab to keep your edits and attachments.
4. Select **保存到本机** (Save locally) to write changes to your working copy. Open **更多操作** (More actions) at the top right and choose **访客视图** ([Visitor view](http://127.0.0.1:4173/preview/)) to check the saved site and test downloads. To discard changes since your last save, choose **撤销修改** (Discard changes) from the same menu.
5. When ready, [publish from the editor](#publish-from-the-editor) or [export a ZIP](#export-and-publish) for manual upload.

**Go back.** The arrow at the top left returns visitors to the previous page with their filters and scroll position intact. When visitors open a shared post or resource link directly, the arrow takes them to the corresponding list, then home. In the editor, going back to a previous section keeps unsaved edits and reopens expanded entries.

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
| 资源 · Resources | Choose **添加资源** (Add resource), then [**写纯文本** (Text or Markdown)](#write-a-plain-text-resource), [**上传文件** (Upload files)](#upload-a-file) or [**添加外部链接** (Add web link)](#add-a-web-link). Pinning affects the Resources page only. |
| 资源分类 · Categories | [Organize categories and move resources in bulk](#manage-resource-categories). |
| 资源标签 · Tags | [Manage bilingual tags and filter resources](#manage-resource-tags). |
| 网站设置 · Site settings | Set the initial language, theme, footer date, visible pages and paper search options. Visitors' own language and theme choices take precedence when browser storage is available. |

### Upload a file

1. Open **资源 → 添加资源 → 上传文件**. Drop one or more files into the upload area or click to select them. Each file gets its own entry, named after the file without its extension. To apply one category and set of tags to a batch, select them before dropping the files.
2. Review each entry. Open **更多选项** (More options) for the English name, descriptions, keywords and **置顶这份资源** (Pin this resource). Choose **保存到本机** to save.

To update your CV, expand **个人简历（CV）** and choose **更换文件** (Replace file). Select one file. Update the employment and education sections separately.

### Browse and order resources

In [Resources](http://127.0.0.1:4173/admin/#resources), use the pin button to pin or unpin as many entries as you want. Select **手动排序** (manual order) to drag items within the pinned or unpinned group. You can also use the up and down arrows. On a phone, expand the entry to reveal them. Save and publish to make this the default order.

Visitors can switch between list and card views. The browser remembers this choice when local storage is available. Use the sort button to order entries by name, creation date, update date or file size in either direction. When sorting by size, text entries, links and files without a recorded size appear last. **Default order** restores the author's arrangement. Use the back arrow or browser Back to return to the same entry with your filters and sorting intact.

### Dates and versions

In [Resources](http://127.0.0.1:4173/admin/#resources), expand an entry and open **时间与版本**. The editor timestamps new resources and updates the edited entry when you save changes to its content, labels or attachment. Reordering the list or toggling history visibility does not create a new version. For older projects without creation dates, the first edit uses the previous resource data file's modification time as an estimate.

1. **Publication date** defaults to the creation date. A manual date controls the displayed calendar day only. It does not schedule publication. Visitors can sort by creation or update time in either direction. Default order restores pins and manual ordering.
2. **Version** starts at `v1.0` and accepts custom labels. The current release note is public. When replacing a file, keep the label or choose an upgrade and edit the suggested value. Either option preserves the previous version.
3. **Restore a version** after saving or discarding pending edits. Select **查看历史版本**, choose **恢复此版本**, then confirm. The old content becomes current and the previous current version remains available. The original creation time, permanent link and history visibility stay unchanged. A deleted category falls back to Other and removed tags are omitted. Publish again to update the site.
4. **Public history** starts off. Enabling **向访客公开历史版本** and publishing or exporting shares versions saved in the Published state, including old text, attachments, URLs and release notes. Versions saved as drafts or archives stay local. Disable public history and publish again to remove historical downloads from the current deployment. Git history, caches and downloaded copies may still contain previous releases.

Back up the project's hidden `.homepage-history/` folder when moving computers. Git and website exports exclude that directory. Link history records each previous URL. External sites can still change their own pages. Replace attachments through the editor so it can preserve the previous file before writing the new one.

### Share a resource

Select the title of a file, article or external link to open its own page. From the list, the detail page or the expanded entry in the editor, choose **Copy share link** (复制分享链接). **Link copied** confirms that the page URL is on the clipboard. Choose **Share and QR code → Save QR code** (分享与二维码 → 保存二维码) to download a PNG.

The editor assigns each resource a stable ID. Keep the same entry when you rename it, change its category or replace an attachment. Its link and QR code continue to work, even if the direct download URL changes. Existing `#resources/<id>` links still open the resource.

Share the published URL. Links starting with `http://127.0.0.1` work only on the computer running the editor. Platforms that read Open Graph metadata can show the title, summary and preview image. They may cache an earlier preview or show only the URL.

### Add a web link

Choose **资源 → 添加资源 → 添加外部链接**. Paste a full `https://` or `http://` URL without embedded credentials. Add a title in Chinese, English or both. Descriptions are optional in either language. Check the domain, choose a category and tags, then save. Visitors see the domain and can use **Open** to visit the destination in a new tab or **Copy link** to copy its address.

### Read a PDF

Choose **Preview PDF** in the resource list or **在线预览** in an expanded entry in the editor. You can check a new or replacement PDF before saving. The browser loads the reader on demand and processes the file locally.

- Use the arrows to turn pages, or enter a page number and press Return. On phones, page and zoom controls sit at the bottom. **Fit to width** resets the zoom.
- Select the magnifying glass or press ⌘F or Ctrl+F. The reader jumps to the first match and highlights it. Use the up and down arrows to move between up to 1,000 matches. Image-only scans have no searchable text layer.
- Use the full-screen button to expand the reader. Where native full screen is unavailable, the reader fills the window. The download button saves the original, including password-protected files or files the reader cannot display.
- Choose the back arrow or press Escape to close the reader. Visitors can also use browser Back. The resource list keeps its filters and scroll position.

### Manage resources

**Published means eligible for the next deployment.** Saving locally leaves the live site unchanged. Browser autosave helps recover unsaved writing. To keep a draft across browsers, select **设置 → 资源状态 → 草稿** (Settings → Status → Draft) in the writer and save locally.

Open **资源** (Resources) and filter by status. Search across both languages, body text, filenames, URLs, categories and tags. All space-separated terms must match. **全部** (All) excludes Trash. Choose **批量分类** (Bulk categories) or **批量标签** (Bulk tags) and select individual items or **全选当前结果** (Select all results). Adding or removing tags affects only those items and keeps the tag library intact.

Add an item in **草稿箱** (Drafts) to start a draft. Expand a resource to change its status or choose **复制为草稿** (Copy as draft) for an independent copy. Only **已发布** (Published) items appear on the public site. To unlist an item, choose **已归档** (Archived), save locally and republish. Return it to Published and republish to reactivate the same link.

Back up the hidden `.homepage-library/` directory with your working copy. It holds drafts, archives, Trash and local uploads used only by those items. A file still used by a public entry remains accessible.

### Delete resources in bulk

1. Choose **资源 → 批量删除** (Bulk delete). Pick items or **全选当前结果** (Select all results), then **下一步** (Next).
2. Review the selection and choose **移入回收站** (Move to Trash). Before saving, use **撤销删除** (Undo deletion) to restore one batch at a time.
3. After saving, open **回收站** (Trash) and choose **恢复资源** (Restore) or **批量恢复** (Bulk restore). Each item keeps its original status and ID. Save and republish to update the live site.

Choosing **彻底删除** (Delete permanently) and saving prevents recovery from Trash. Existing [local backups](#attachments-backups-and-conflicts) remain.

### Resource tools

- **重复文件** (Duplicate files) groups local attachments by content, even across filenames. Open a match to review it before deciding whether to delete it.
- **检查链接 → 开始检查** (Check links) contacts saved public web addresses, including links in drafts and archives. Only HTTP 404 and 410 count as broken. Login restrictions and timeouts give inconclusive results. Local network addresses and unsaved URLs are skipped.
- **导入导出** (Import and export) transfers resources as JSON. Keep this file private. It includes unsaved edits, drafts, archives, categories, tags and local attachments. It excludes Trash and version history. Each package supports up to 5,000 resources, 50 MiB per attachment, 90 MiB in attachments and 128 MiB for the JSON file.
- Select a JSON file from this tool, review it and choose **导入到草稿箱** (Import as drafts). Imported entries get new IDs. The editor keeps existing resources, merges categories and tags and converts remote attachments to links. Save locally after review. Use the website export or Publish action to share a public copy.

### Manage resource categories

Each resource belongs to one category. When editing a file, link or text entry, choose **添加分类** (Add category) beside **资源分类**. Enter a name in Chinese, English or both, choose **添加并选用** (Add and select), then save the resource.

- Open **资源 → 管理分类** (Manage categories) to see live resource counts. Expand a category to rename it, pick an icon or enter an emoji or short text. Drag categories or use **上移** (Move up) and **下移** (Move down) to reorder them.
- **合并分类** (Merge categories) moves all items to the destination and removes the source category. **删除分类** (Delete category) defaults to **其他** (Other) as the destination. You can choose a different category. Review the count and destination before confirming. Files, text and tags stay intact. You cannot delete Other or merge it into another category.
- To move selected resources, choose **资源 → 批量分类** (Bulk categories), check the items and select the destination.

In the management form, choose **保存到本机** to save. Until then, **更多操作 → 撤销修改** discards all unsaved edits. In quick upload and the writer’s **设置** (Settings), confirming deletion of a saved category updates the local project immediately and keeps the current draft open.

### Manage resource tags

A resource can have multiple tags, such as “Statistics” and “Beginner”. In **标签** (Tags), type a name and press Enter or select a suggestion. You can do this while editing a file, link or text entry, in quick upload or in the writer’s **设置**. Click × on a selected tag to remove it from that item only. Keywords remain searchable and do not automatically become tags.

Open **资源 → 管理标签** (Manage tags) to see how many resources use each tag. Expand a tag to edit its Chinese and English names, merge it or delete it. Renaming keeps the tag on the same resources. Merging applies the destination tag to all affected items. Deleting a tag removes it from all items and leaves the resources intact. Choose **保存到本机** to save.

Visitors can click tags in the filters or on a resource and combine them with a category, type or format and search terms. Selecting multiple tags defaults to **Match all**. Choose **Match any** to include items with at least one selected tag. **Clear tags** keeps the other filters.

### Start over or restore the examples

**Back up the full project first.** Saving after either action replaces all resources, including drafts, archived entries and Trash.

Under **网站设置 → 模板与资料** (Site settings → Template and content), either action replaces your current draft. **Save any edits you want to keep first.**

- **清空资料草稿** (Clear draft) clears personal details, links, employment, education and section entries. It restores the default grayscale avatar and keeps your site settings, resource categories and tags. Enter a name before saving.
- **恢复示例** (Restore examples) loads the original bilingual data, settings, four files (including the sample CV) and a link to the project repository from [tools/example/](../tools/example/). Keep this folder intact. To recover your own earlier content, use a local backup.

Review the draft and choose **保存到本机** to apply it or **更多操作 → 撤销修改** to return to the last saved version.

### Attachments, backups and conflicts

Each file can be up to 50 MiB. A save request can total up to 160 MiB, including form data. Save large batches in stages. Use PNG, JPEG, WebP or GIF for portraits and PDF for papers. Resource uploads go to `assets/resources/` and other uploads to `assets/uploads/`.

The editor creates a timestamped folder in `.homepage-backups/` for each change. It keeps the affected data files and previous bytes of attachments it replaces, moves or removes. Uploads used only by drafts, archives or Trash live in `.homepage-library/files/`.

**To undo the latest save**, close the editor and duplicate your project. In the duplicate, merge the entire latest backup into the project root at the original relative paths, including any hidden `.homepage-library/` directory. Restart the editor and verify the entries, categories, downloads and original links. To go back further, apply earlier backups in reverse chronological order.

Each automatic backup covers only the files affected by that save. Before moving computers or making large changes, keep a private copy of the entire project, including `.homepage-library/`, `.homepage-history/` and `.homepage-backups/`.

If another tab or a manual edit changed the files, the editor warns of a conflict. Copy your draft text somewhere safe, reload the editor, review the newer version and reapply your changes.

### Add a post or upload a file quickly

With the editor running, open [News](http://127.0.0.1:4173/#news) and choose **New post** (写文章). Expand the translation field if needed. On [Resources](http://127.0.0.1:4173/#resources), choose **Add resource** (添加资源), then **Write text**, **Upload file** or **Add web link**.

The quick upload form accepts multiple files. Edit names individually or remove files with **×**. Other settings apply to the whole batch. For files and links, open **More options** for translations, descriptions, keywords and pinning. A blank name defaults to the filename or link domain. **Save to project** writes to local files. Use the [editor](http://127.0.0.1:4173/admin/) to revise or delete entries.

### Write a plain text resource

1. Start the editor and choose **资源 → 添加资源 → 写纯文本** or [open the writer](http://127.0.0.1:4173/admin/#write). Enter a title and press Enter to start the body. Write in Chinese, English or both. A missing translation falls back to the available text.
2. Use **专注** to hide the toolbars and Esc to return. The footer shows word and paragraph counts. Its font, size and theme controls affect only the writing view. Open **设置** to choose a category, add tags and keywords, write a summary or pin the piece.
3. For Markdown, check **设置 → Markdown 排版**. **实时预览** (Live preview) shows your changes as you type. Choose **编辑** (Edit) for source only or **排版预览** (Preview) for the formatted page. **复制全文** (Copy text) preserves all Markdown syntax.
4. The browser keeps a temporary draft for this project. Choose **添加资源 → 写纯文本** to resume a new piece. For a saved entry, choose **编辑纯文本** or **编辑 Markdown**. Clearing site data removes temporary drafts.
5. Press **⌘S** or **Ctrl+S** to save locally. In [visitor view](http://127.0.0.1:4173/preview/#resources), choose **Read**. Readers can adjust the text size with the two **A** buttons, copy the source or download it as UTF-8 TXT. Markdown entries also offer an MD download on the reading page. The copy and downloads use the displayed language and preserve spacing and line breaks.

Raw HTML and code display as text. Markdown images with web addresses appear as links and only load when opened. You can also [upload a Markdown file](#upload-a-file) and read it directly from the file list.

### LaTeX math

In the [writer](http://127.0.0.1:4173/admin/#write), enable **设置 → Markdown 排版**. Choose **＋ 公式** (Insert formula) or paste the example below into the body. Use `$...$` for inline math and `$$...$$` for a separate equation. In `aligned`, `&` marks the alignment point and `\\` starts a new row.

```markdown
The identity matrix is $I=\begin{pmatrix}1&0\\0&1\end{pmatrix}$.

$$
\begin{aligned}
\int_0^1 x\,dx &= \lim_{n\to\infty}\sum_{k=1}^n \frac{k}{n^2} \\
               &= \frac{1}{2}
\end{aligned}
$$
```

The preview flags syntax errors at the formula. Click a formula or focus it with Tab and press Enter or Space to copy its LaTeX including the dollar signs. Write currency as `\$25`. Plain text resources, inline code and code blocks keep dollar signs literal.

The bundled KaTeX renderer handles math expressions in Markdown entries and uploaded `.md` files. It runs locally without network requests and does not compile complete TeX documents. To read offline, extract `homepage-site.zip` and open `index.html`. The export includes math fonts and a snapshot of each previewable Markdown attachment (up to 256 KiB per file). Export again after updating an attachment.

![The local writer with its language switch, text statistics and resource settings](images/text-writer.png)

## Publish from the editor

Use the [full template from main](https://github.com/ZZYcccccc/academic-homepage-studio/archive/refs/heads/main.zip) for direct publishing. Check both languages, contact details and attachments in **访客视图** (Visitor view). Replace the examples before you publish. Direct publishing and ZIP export use the same visibility rules. ZIPs also embed offline Markdown snapshots. Use a separate site repository and keep your working folder private. The editor removes obsolete managed files recorded by the last deployment. Unrelated files stay in the repository. Your editor, token, local backups and hidden entries stay on your computer.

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
2. Choose **更多操作 → 导出网站** (More actions → Export site) at the top right of the editor. If you have unsaved edits, you can confirm a save before export. The browser downloads `homepage-site.zip`. Publishing to GitHub is a separate step.
3. Extract the ZIP into an empty folder and open its `index.html` to check the result. When viewing local files, some browsers open PDFs or text documents directly. Right-click the link to save a copy.
4. Copy the **contents of the extracted folder** into the GitHub Pages publishing directory. Include `index.html`, the hidden `.nojekyll` file and all sibling files and folders. Preserve the folder structure. No build step is needed. Keep your working project and ZIP outside the published directory.
5. Deploy the resource pages (`r/*.html`), preview images (`assets/share/*.png`) and `404.html` together. Republish after edits or deletions. For manual updates, remove obsolete pages, preview images and unused attachments from the published site.

The editor sets absolute URLs automatically for the configured personal site and the default GitHub Pages destination. For a custom domain or a manual export, enter the full public URL, including any subdirectory, under **网站设置 → 公开网址** before exporting. For example, use `https://example.org/lab/` if your homepage lives under `/lab/`.

The export includes the page, styles, scripts, project MIT license, visible section data, fonts, icons, their licenses and the local attachments used by public entries. External links stay intact. Keep local attachments under `assets/`. A missing public file prevents export. The archive excludes the editor, launchers, original example pack, backups, unused attachments and entries from hidden sections. Hiding a section preserves its local data. A shared attachment stays in the archive if any public entry links to it.

For manual deployment, copy the entire exported `assets/` folder. Keep the Markdown scripts and styles, [Marked](../assets/marked-LICENSE.md), [KaTeX](../assets/katex/LICENSE.txt) and its fonts, the PDF reader and the complete `pdfjs/` directory with its [notices](../assets/pdfjs/LICENSE.txt).

Allow enough temporary disk space for the archive. ZIP32 exports must be smaller than 4 GiB and contain fewer than 65,535 files.

### First deployment to GitHub Pages

After the first upload, check that the repository contains `index.html`. In **Settings → Pages**, under **Build and deployment**, choose **Deploy from a branch**. For direct publishing, select the repository's default branch (often `main`) and `/ (root)`, then **Save**. For manual uploads, select the branch and folder containing `index.html`. See [GitHub’s publishing source guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

### Share links

To share a section, append `#home`, `#news`, `#research`, `#teaching`, `#students` or `#resources` to your public site URL. To share a specific article, open it and copy the full address ending in `#news/POST_ID`. For a file, text entry or web link, [share its resource page](#share-a-resource).

## Edit the files directly

You can skip this section if you use the management interface. In your working copy, use `en` for English and `zh` for Chinese. Copy a complete example entry when adding an item. Keep commas between adjacent entries and preserve each array declaration even when the list is empty. Save the file and refresh the browser to see changes.

| File | Variables and contents |
| --- | --- |
| [content.js](../content.js) | `profile`, `experience`, `education`, `socialLinks`, `teaching` and `studentGroups` |
| [content/news.js](../content/news.js) | `newsItems` for blog posts and research updates |
| [content/publications.js](../content/publications.js) | `publications` for papers and `paperSearch` for search options |
| [content/resources.js](../content/resources.js) | `resourceCategories`, optional `resourceTags`, and `resources` for files, links, plain text and Markdown |

### Profile, history and teaching

- In `profile`, set `company` and `position` for the current affiliation and role. Each string in `bio.en` or `bio.zh` becomes a paragraph. Wrap a phrase such as `**Example University**` in double asterisks for dark blue emphasis. Add research interests in `interests`. Set `updated` to a month such as `"2026-12"` or to `""` to hide it. Site preferences live in `profile.settings` when configured.
- For a portrait, set `profile.avatar` to a path such as `"assets/photo.jpg"`. A vertical image with a 5∶6 aspect ratio works well. Keep `assets/avatar.svg` for the browser tab icon and the default portrait.
- For both history lists, set `institution`, `start` and `end`. Use `position` in `experience` and `degree` in `education`. Use `end: ""` for an ongoing entry. List entries newest first and use `[]` to hide an entire list. Update the current position in `profile` separately.
- Education entries also accept optional bilingual `location` and `minor` fields. Dates and locations appear on the right on desktop and below the degree and minor on phones.
- In [style.css](../style.css), edit `--font-heading` for names and headings and `--font-body` for body text. Use the `:root` block for Modern and `:root[data-style="classic"]` for Classic. Browsers use the first available font for each character.
- In `socialLinks`, replace the example Google Scholar, ORCID, GitHub, LinkedIn and arXiv links with full profile URLs. Use `""` to hide an icon. Reorder the lines to change the icon order.
- In `teaching`, add each course to the institution's `courses` array. For a `syllabus` or paper attachment, use a full HTTPS URL or a relative path such as `"assets/paper.pdf"`. Omit optional links when unavailable. In `studentGroups`, edit each group's `title` and `students` list.

### News and resources

Keep a standalone `const resources = [...];` declaration in the [resource file](../content/resources.js). Use valid JSON inside the array, with double quotes around keys and strings. The editor reads this data to preserve existing IDs, merge local drafts and record history. Use the editor to change visibility and manage private records.

Give each resource a unique, stable `id`. For text, set `"kind": "text"`, add `title` and `text` objects with `zh` or `en` strings, and set `"markdown": true` for formatted reading. For a web link, set `"kind": "link"`, a bilingual `title` and a full HTTP or HTTPS `url`. A title in one language is sufficient. Omit `file` for both types.

You can pin multiple posts and resources. Expand an entry, check or clear its pin option, save and publish. The quick post and upload forms also offer this option. Filters and searches apply to pinned items too. When editing files directly, add `"pinned": true` to the entry. Remove the field or set it to `false` to unpin.

Give each post a unique `id` and keep it stable so shared links continue to work. Use `"blog"` or `"research"` for `type`, `YYYY-MM-DD` for `date` and an optional related link in `url`.

Pinned resources appear first. Each group keeps its file order. For an attachment, set `file` to a path relative to `index.html`. Optional fields include `filename` for the suggested download name, `bytes` for the displayed size and `keywords` for search. When retiring an item manually, check whether any other entry uses the attachment before removing it from the working and published folders.

Define category labels in `resourceCategories`. Set each item's `category` to a matching key such as `"cv"`. Start a key with a lowercase English letter and use only lowercase letters, digits, underscores and hyphens. Keep `other` for missing or unrecognized categories. Uploaders can choose any category. Visitors see only categories with resources. Each category may include an `icon`, such as `"icon": "📚"`. Use at most 24 UTF-16 code units.

Tags are optional. If the file has no tag list yet, you can add `const resourceTags = { "tag-demo": { "zh": "入门", "en": "Beginner" } };` and give an item `"tags": ["tag-demo"]`. Use each ID at most once per item. To rename a tag, change its labels and keep its ID. Only tags used by public resources are exported.

On the [Resources page](http://127.0.0.1:4173/preview/#resources), Modern shows category counts in a sidebar on wide screens. Classic, narrower screens and collections of three or fewer entries use a dropdown. Category and format menus appear only when they offer multiple choices.

Search covers titles, text entries, descriptions, categories, tags, types, formats, filenames, web addresses and keywords in both languages. It skips attachment contents. Try `文献 Excel` with the samples. Every space-separated term must match. Highlighted excerpts show matches outside the summary. **×** clears just the query. **Clear all filters** also resets the category, format and tags while keeping your view and sort order.

In visitor view or on the published site, **Preview** opens supported images, audio and video, including MP3 and MP4. Playback depends on your browser. Text previews support files up to 256 KiB, including TXT, CSV, TSV and source code. Choose **Read** for formatted `.md` attachments. **Copy text** copies the original source. Code and raw HTML display as text and never run. Opening `index.html` directly supports images, audio and video. Website ZIPs also embed local Markdown attachments up to 256 KiB for offline reading. Use Visitor view or a static HTTP(S) host to test the PDF reader, source code previews and share links. Download any file you cannot preview.

### Papers, search and citations

1. Add a complete object to `publications`. Use `status: "published"` for published papers and `status: "working"` for working papers. Published papers appear first. Each group sorts by `year`, newest first, preserving file order within a year. Empty groups disappear.
2. Fill in `title`, `authors`, `venue` and `abstract`. List authors in credit order. Names matching your Chinese or English profile name appear in bold. Optional keywords such as `keywords: { en: ["Causal inference"], zh: ["因果推断"] }` appear below the expanded abstract.
3. Add optional `url`, `pdf`, `arxiv`, `code` and `data` links. Leave a field empty or omit it to hide its button.
4. When a working paper is published, update its existing `status`, `year` and `venue`. Add `volume`, `issue` and `pages` as appropriate.

### Paper search and filters

In the English demo, search for `treatment` and select `2025`. In Chinese, use `处理效应`. Search matches both languages. Highlighting applies to the visible text.

![Filtering the example papers by keyword and year](images/research.png)

Search matches titles, authors, years, venues, keywords, publication status and, by default, abstracts in both languages. It ignores capitalization and requires every term to match. Try `Lin 2025` or `迁移学习 徐佳`. The year menu follows the papers in the list. Combine it with status and text filters. Switching languages preserves the filters. Use **×** to clear just the query or **Reset filters** to show all papers.

In `paperSearch`, set `enabled` to `false` to hide the search bar. Individual switches include `yearFilter`, `statusFilter`, `searchAbstract`, `highlight` and `showResultCount`.

Expand a paper's BibTeX entry to copy it. **Export BibTeX** downloads the current results as `publications.bib` or all papers when no filters are active. Generated citations prefer English text and use `@article` for published papers and `@misc` for working papers. Supply an official citation in `bib` to override the generated entry.

### Credits

See [License and credits](../README.md#license-and-credits) for design references and the bundled software, font and icon licenses.
