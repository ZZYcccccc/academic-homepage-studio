# Contributing to Academic Homepage Studio

**English** · [简体中文](CONTRIBUTING.zh-CN.md)　|　[Overview](README.md) · [User guide](docs/guide.en.md)

## Report a problem

Search [existing issues](https://github.com/ZZYcccccc/academic-homepage-studio/issues) first. If you can reproduce the issue with the bundled examples, include the shortest steps, expected result, actual result, browser, OS and Node.js version. Mention whether you used the editor, Visitor view, a local file or a hosted page.

Keep real profiles, attachments, data exports and access tokens out of reports and screenshots. Use fictional details for examples.

## Run the project

Use Node.js 22 or later and a disposable copy of the template. Saving changes writes to the project folder. No package installation is required.

```sh
node tools/launch.mjs
```

In another terminal at the project root, run the full suite. Publishing tests simulate GitHub requests and use no personal credentials.

```sh
node --test
```

## Find the relevant code

| Area | Starting points |
| --- | --- |
| Visitor site | [HTML](index.html), [styles](style.css), [navigation and rendering](site.js) |
| Content and examples | [Profile](content.js), [sections](content/), [example files](tools/example/) |
| Local editor | [Server](tools/editor.mjs), [forms](tools/admin.js), [writer](tools/writer.js) |
| Data integrity | [Storage](tools/store.mjs), [versions](tools/versions.mjs), [transfer](tools/resource-transfer.js) |
| Deployment | [Static export](tools/export.mjs), [share pages](tools/share.mjs), [GitHub sync](tools/publish-sync.mjs) |
| Verification | [Tests](tests/), [storage recovery](tests/acceptance-storage.test.mjs), [static compatibility](tests/acceptance-static.test.mjs) |

## Check compatibility

Use the rows affected by your change. For a release, run the whole checklist. Record the browsers and screen sizes actually tested.

| Area | How to verify |
| --- | --- |
| Existing data | Open an older project copy. Compare resource IDs, categories, tags and downloaded bytes before and after saving and restarting. |
| Old links | Open both `#resources/ID` and `r/ID.html` before and after a rename, category change and attachment replacement. |
| Other sections | Visit all six sections. Open a news post, filter papers, export BibTeX and use Back. Check both layouts against the example screenshots. |
| Language and display | Switch English and Chinese, light and dark, Classic and Modern. Reload. Check 320, 390, 768 and 1440 px for clipping and overlapping controls. |
| Local recovery | Save a draft, archive a file and move an item to Trash. Restart, restore and verify the original IDs. [Replay a backup](docs/guide.en.md#attachments-backups-and-conflicts) on a spare copy. |
| Public data | Verify private rows, their unique files and private versions are absent from Visitor view, the ZIP and generated share pages. Check a file shared with a published entry separately. |
| Static hosting | Extract the ZIP into an empty folder. Check offline Markdown, then test PDF, search, downloads and direct links over HTTP at a project subpath. No editor API, database or application server should be needed. |
| GitHub Pages | Verify `.nojekyll`, relative asset paths, managed file removal and conflict handling. Use the simulated tests for routine checks. A live deployment changes the destination repository. |

## Submit a change

Keep the change focused. Include a regression test for a bug fix and describe the checks you ran. For interface changes, include a narrow and a wide screenshot with sample content. If behavior changes, update both languages in the README and guides, keeping section order and menu names consistent.

Review the final diff for personal data, local backups, connection settings and generated exports. Retain the bundled license notices when updating a third-party asset.
