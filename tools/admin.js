(function manageHomepage() {
  "use strict";

  const $ = selector => document.querySelector(selector);
  const token = $('meta[name="editor-token"]')?.content;
  let revision = $('meta[name="editor-revision"]')?.content;
  if (!token || !revision) return;
  const setupKey = "homepage.setup." + $('meta[name="editor-project"]').content;
  let initialized = false;
  try { initialized = localStorage.getItem(setupKey) === "1"; } catch {}
  function acknowledge() {
    initialized = true;
    $("#welcome").hidden = true;
    try { localStorage.setItem(setupKey, "1"); } catch {}
  }

  // Each top-level key corresponds to one declaration in a public content file.
  const initial = { profile, education, experience, socialLinks, teaching, studentGroups,
    paperSearch, publications, newsItems, resourceCategories, resources,
    resourceTags: typeof resourceTags === "undefined" ? {} : resourceTags };
  const saved = structuredClone(initial);
  saved.profile.settings = { language: "en", theme: "light", hidden: [], ...saved.profile.settings };
  let draft = structuredClone(saved);
  let dirty = false;
  let operation = "";
  let localChanges = pendingPublication(revision);
  const deletions = [];
  let previewLanguage = "zh";
  let previewStyle = "modern";
  let resourceOrder = "";
  let resourceFilter = "all";
  let resourceQuery = "";
  const resourceStates = { published: "已发布", draft: "草稿", archived: "已归档" };
  const statusOf = item => item.status ?? "published";
  const isPublished = item => statusOf(item) === "published";
  const inTrash = item => statusOf(item) === "trashed";
  function selectResourceFilter(status) {
    resourceFilter = status;
    resourceQuery = "";
  }
  let device = "desktop";
  let previewHTML = "";
  let previewTimer;
  let statusTimer;
  let noticeTimer;
  const uploads = new Map();
  const escape = value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const title = field => field?.zh || field?.en || "";
  const get = path => path.split(".").reduce((value, key) => value?.[key], draft);
  function set(path, value) {
    const parts = path.split(".");
    const key = parts.pop();
    let item = draft;
    for (const part of parts) item = item[part] ??= {};
    item[key] = value;
  }
  const pair = () => ({ zh: "", en: "" });
  const today = () => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 10);
  };

  const icons = {
    back: "M15 5l-7 7 7 7",
    trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13m-8 4v5m4-5v5",
    edit: "M13 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M17 3l4 4M10 14l-1 4 4-1L22 6l-4-4z",
    book: "M12 6c-3-2-7-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-3-1-7-1-10 1v14",
    person: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2",
    text: "M4 5h16M4 10h16M4 15h16M4 20h10",
    work: "M3 7h18v14H3zM8 7V3h8v4M3 12q9 4 18 0M12 13v3",
    degree: "m2 9 10-5 10 5-10 5zM6 12v5q6 5 12 0v-5M22 9v7",
    link: "M9 15l6-6m-5-2 2-2a5 5 0 0 1 7 7l-2 2m-3 3-2 2a5 5 0 0 1-7-7l2-2",
    news: "M4 20h15a2 2 0 0 0 2-2V4H7v14a2 2 0 0 1-4 0V8h4M11 9h6m-6 4h6m-6 4h3",
    file: "M14 2H5v20h14V7zM14 2v6h5M9 12h6M9 16h6",
    copy: "M8 8h12v13H8zM4 16V3h11",
    history: "M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v5l4 2",
    people: "M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1m1-16a4 4 0 0 1 0 7m1 3a5 5 0 0 1 4 5v1",
    folder: "M2 5h7l2 3h11v12H2z",
    pin: "M7 3h10m-8 0v6l-4 4v2h14v-2l-4-4V3M12 15v6",
    tag: "M3 3h9l10 10-9 9L3 12zM7 7l1 1",
    search: "M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6",
    settings: "M3 6h4m4 0h10M3 18h10m4 0h4M7 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0m6 12a2 2 0 1 1 4 0 2 2 0 1 1-4 0",
    external: "M14 4h6v6m0-6L9 15m0-11H4v16h16v-5",
    check: "m4 12 5 5L20 6", monitor: "M2 4h20v13H2zM12 17v4m-5 0h10",
    phone: "M6 2h12v20H6zM11 19h2", close: "M5 5l14 14M5 19 19 5",
    expand: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
    menu: "M3 5h18M3 12h18M3 19h18", eye: "M2 12q10-15 20 0-10 15-20 0M9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0",
    more: "M5 11a1 1 0 1 1 0 2 1 1 0 0 1 0-2m7 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2m7 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2",
    undo: "M9 4 3 10l6 6M3 10h11a6 6 0 0 1 6 6v3",
    plus: "M4 12h16M12 4v16", up: "M12 20V4m-6 6 6-6 6 6", down: "M12 4v16m-6-6 6 6 6-6",
    upload: "M12 16V3m-6 6 6-6 6 6M3 16v5h18v-5",
    download: "M12 3v13m-6-6 6 6 6-6M3 16v5h18v-5"
  };
  const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
  for (const el of document.querySelectorAll("[data-icon]")) el.innerHTML = icon(el.dataset.icon);

  const panels = {
    profile: ["个人资料", "person", "姓名至少填写一种语言。另一种语言留空时会沿用已填内容。"],
    bio: ["个人简介", "text", "用空行分段，双星号可以突出学校名称，例如 **明远大学**。"],
    experience: ["职业经历", "work", "仍在任职时勾选「至今」，英文主页会显示 Present。", "任职"],
    education: ["教育经历", "degree", "在读时勾选「至今」。学校所在地和辅修专业可留空。", "学历"],
    socialLinks: ["学术与社交链接", "link", "粘贴个人页面的完整网址。留空即可隐藏对应图标。"],
    newsItems: ["新闻", "news", "置顶文章优先显示，置顶和普通文章分别按日期从新到旧排列。", "文章", "news"],
    publications: ["研究", "file", "填写论文和附件。访客将看到按发表状态和年份分组的论文。", "论文", "research"],
    teaching: ["教学", "book", "按学校管理课程，可添加课程简介和教学大纲。", "学校", "teaching"],
    studentGroups: ["学生", "people", "按培养阶段或项目分组。请只填写可以公开的资料。", "分组", "students"],
    resources: ["资源", "folder", "置顶资源优先显示，同组按下方顺序排列。保存时，替换或移除的旧附件会移入本机备份。", "资源", "resources"],
    resourceCategories: ["资源分类", "folder", "拖动分类调整顺序，展开可编辑名称和图标。访客只会看到有资料的分类。", "分类", "resources"],
    resourceTags: ["资源标签", "tag", "一份资料可以有多个标签。展开可修改中英文名称、合并或删除标签。", "标签", "resources"],
    settings: ["网站设置", "settings", "设置首次访问时的语言与外观。访客自己的选择会优先生效。"]
  };
  const routes = { news: "新闻", research: "研究", teaching: "教学", students: "学生", resources: "资源" };
  const groups = [
    ["首页", ["profile", "bio", "experience", "education", "socialLinks"]],
    ["内容", ["newsItems", "publications", "teaching", "studentGroups", "resources", "resourceCategories", "resourceTags"]],
    ["管理", ["settings"]]
  ];
  const searchOptions = {
    enabled: "显示论文搜索栏", yearFilter: "按年份筛选", statusFilter: "按发表状态筛选",
    searchAbstract: "检索摘要", highlight: "高亮关键词", showResultCount: "显示匹配篇数"
  };
  const socialLabels = {
    googleScholar: "Google Scholar", orcid: "ORCID", github: "GitHub", linkedin: "LinkedIn", arxiv: "arXiv"
  };
  const shortcut = ["#write", "#link"].includes(location.hash);
  let current = shortcut ? "resources" :
    Object.hasOwn(panels, location.hash.slice(1)) ? location.hash.slice(1) : "profile";

  function navigation() {
    $("#panels").innerHTML = groups.map(([heading, keys]) => `
      <h3>${heading}</h3>${keys.map(key => {
        const [label, symbol] = panels[key];
        const count = key === "resources" ? draft.resources.filter(item => !inTrash(item)).length
          : Array.isArray(draft[key]) ? draft[key].length : null;
        return `<button type="button" data-panel="${key}" ${key === current ? 'aria-current="page"' : ""}>
          ${icon(symbol)}${label}${count == null ? "" : `<small>${count}</small>`}</button>`;
      }).join("")}`).join("");
  }

  // Form controls use dotted names so that list items and nested groups edit the same draft.
  const button = (text, attrs, cls = "ghost") => `<button type="button" class="${cls}" ${attrs}>${text}</button>`;
  const grid = (...items) => `<div class="grid">${items.join("")}</div>`;
  const stack = (...items) => `<div class="stack">${items.join("")}</div>`;
  const group = (heading, content) => `<section class="group"><h2>${heading}</h2>${content}</section>`;
  const help = text => `<p class="help">${text}</p>`;
  const add = (key, label) => button(icon("plus") + "添加" + label, `data-add="${key}"`, "outline");

  function field(path, label, options = {}) {
    const { type = "text", hint = "", locale = "", rows, split, placeholder = "", values } = options;
    const raw = get(path) ?? options.fallback ?? "";
    const val = Array.isArray(raw) ? raw.join(split === "paragraph" ? "\n\n" : "\n") : String(raw);
    const limit = path.startsWith("resourceTags.") ? 64 : options.limit;
    const attrs = `name="${escape(path)}" placeholder="${escape(placeholder)}"${split ? ` data-split="${split}"` : ""}${limit ? ` maxlength="${limit}"` : ""}`;
    let input;
    if (values) {
      input = `<select name="${escape(path)}">${values.map(([key, text]) =>
        `<option value="${escape(key)}" ${key === val ? "selected" : ""}>${escape(text)}</option>`).join("")}</select>`;
    } else if (rows) {
      input = `<textarea ${attrs} rows="${rows}">${escape(val)}</textarea>`;
    } else {
      input = `<input type="${type}" ${attrs} value="${escape(val)}">`;
    }
    return `<label class="field"><span>${escape(label)}${locale ? `<em>${locale}</em>` : ""}</span>
      ${input}${hint ? `<span class="minor">${escape(hint)}</span>` : ""}</label>`;
  }

  function bilingual(path, label, options = {}) {
    const pairFields = [["zh", "中文"], ["en", "English"]].map(([key, locale]) =>
      field(`${path}.${key}`, label, { ...options, locale }));
    return options.rows > 3 ? stack(...pairFields) : grid(...pairFields);
  }

  function check(path, label, checked = get(path)) {
    return `<label class="check"><input type="checkbox" name="${path}" ${checked ? "checked" : ""}>${label}</label>`;
  }

  function upload(path, text, accept = "") {
    return `<label class="upload">${icon("upload")}${text}
      <input type="file" name="${path}" aria-label="${text}" ${accept ? `accept="${accept}"` : ""}></label>`;
  }

  function fileField(path, label) {
    const key = get(path) || "";
    const name = uploads.get(key)?.file.name || key.split("/").pop();
    return stack(
      `<div class="row">${upload(path, `${key ? "更换" : "选择"}${label}`, path.endsWith(".pdf") ? ".pdf" : "")}
        <span class="file-name">${escape(name || "尚未选择文件")}</span>
        ${key ? button("移除", `data-clear="${path}"`) : ""}</div>`,
      uploads.has(key) ? "" : field(path, `${label}链接`, { placeholder: "也可以填写完整网址或站内文件路径" })
    );
  }

  function fileSize(bytes) {
    if (!Number.isFinite(bytes)) return "";
    const unit = bytes < 1024 ? 0 : Math.min(3, Math.floor(Math.log(bytes) / Math.log(1024)));
    const size = (bytes / 1024 ** unit).toLocaleString("zh-CN", { maximumFractionDigits: 1 });
    return `${size} ${["B", "KB", "MB", "GB"][unit]}`;
  }

  function resourceGlyph(item) {
    return resourceTypes.icon(resourceTypes.describe(item).type);
  }

  function localFileURL(key) {
    const upload = uploads.get(key);
    if (upload) return upload.url;
    const base = location.origin + "/";
    if (!URL.canParse(key, base)) return "";
    const url = new URL(key, base);
    return url.origin === location.origin && url.pathname.startsWith("/assets/") ? url.href : "";
  }

  function resourceFileField(path, item) {
    const name = uploads.get(item.file)?.file.name || item.filename || item.file?.split(/[?#]/)[0].split("/").pop();
    const action = item.file ? "更换文件" : "选择文件";
    const caption = name
      ? `<strong>${escape(name)}</strong><span>${item.bytes ? fileSize(item.bytes) + " · " : ""}${action}</span>`
      : "<strong>拖入文件，或点按选择多个文件</strong><span>每个文件最多 50 MB，每次保存共 160 MB</span>";
    const original = uploads.get(item.file)?.previous || item.file;
    const hint = original?.startsWith("assets/") ? help("更换文件后，分享链接保持不变。更换格式或共用附件时，直接下载地址可能更新。") : "";
    const previous = uploads.get(item.file)?.originalVersion;
    const upgrade = previous ? `<label class="check version-bump">
      <input type="checkbox" data-version-bump ${versionLabel(item) !== previous ? "checked" : ""}>
      同时升级版本号（当前为 ${escape(previous)}）</label>` : "";
    const pdf = resourceTypes.describe(item).type === "pdf" && localFileURL(item.file);
    const actions = pdf ? `<div class="pdf-actions">
      ${button(icon("eye") + "在线预览", 'data-pdf-preview aria-haspopup="dialog"')}
      <a class="visit" href="${escape(pdf)}" download="${escape(name)}">${icon("download")}下载原文件</a>
    </div>` : "";
    return `<div><label class="upload file-drop">${item.file ? resourceGlyph(item) : icon("upload")}
      <span>${caption}</span><input name="${path}.file" type="file" aria-label="${action}" ${item.file ? "" : "multiple"}></label>${upgrade}${actions}${hint}</div>`;
  }

  // Each expanded row owns one preview. Files from disk stay local, and file
  // contents are never loaded as web pages, including uploaded source code.
  const filePreviews = new Map();
  function closeFilePreview(entry) {
    const state = filePreviews.get(entry);
    if (!state) return;
    state.abort.abort();
    if (state.url) URL.revokeObjectURL(state.url);
    state.pane.replaceChildren();
    state.pane.hidden = true;
    filePreviews.delete(entry);
  }

  async function previewUpload(entry) {
    const pane = entry.querySelector(".file-preview");
    const item = get(entry.dataset.entry);
    if (!pane || !item?.file || !entry.isConnected) return;
    const { type, mime } = resourceTypes.describe(item);
    // Only load PDFs when the reader is opened, including for staged uploads.
    if (!mime || type === "pdf") return;
    closeFilePreview(entry);
    const abort = new AbortController();
    const state = { pane, abort };
    filePreviews.set(entry, state);
    const inform = message => {
      if (abort.signal.aborted) return;
      pane.textContent = message;
      pane.hidden = false;
    };
    const label = (item.filename || title(item.title) || "文件") + " 预览";
    try {
      let file = uploads.get(item.file)?.file;
      if (!file) {
        const url = localFileURL(item.file);
        if (!url) return;
        const response = await fetch(url, { signal: abort.signal, redirect: "error" });
        if (!response.ok) return inform("本机附件暂时无法预览。");
        file = await response.blob();
      }
      if (abort.signal.aborted) return;
      let media;
      if (mime === "text/plain") {
        const limit = 64 * 1024;
        const text = await file.slice(0, limit).text() + (file.size > limit ? "\n…" : "");
        if (abort.signal.aborted) return;
        if (type === "markdown") {
          media = document.createElement("article");
          media.className = "markdown-body";
          media.append(resourceTypes.markdown(text));
        } else {
          media = document.createElement("pre");
          const body = type === "code" ? media.appendChild(document.createElement("code")) : media;
          body.textContent = text;
        }
      } else {
        if (type === "image") {
          media = new Image();
          media.alt = label;
        } else if (type === "audio" || type === "video") {
          media = document.createElement(type);
          media.controls = true;
          media.preload = "metadata";
          if (type === "video") media.playsInline = true;
        } else return;
        media.onerror = () => inform("浏览器无法预览此文件，仍可保存。");
        // Use the original filename's MIME type even for .download files.
        state.url = URL.createObjectURL(file.slice(0, file.size, mime));
        media.src = state.url;
      }
      media.setAttribute("aria-label", label);
      pane.replaceChildren(media);
      pane.hidden = false;
    } catch {
      inform("无法预览这个文件。");
    }
  }

  function profilePanel() {
    const image = get("profile.avatar") || "assets/avatar.svg";
    const base = location.origin + "/preview/";
    const src = uploads.get(image)?.url || (URL.canParse(image, base) ? new URL(image, base).href : "/assets/avatar.svg");
    return `<div class="portrait">
        <img src="${escape(src)}" alt="当前头像">
        <div><div class="actions">${upload("profile.avatar", "选择头像", ".png,.jpg,.jpeg,.webp,.gif")}
          ${button("使用默认头像", 'data-clear="profile.avatar"')}</div>
          <p class="minor">建议使用 5∶6 的竖版图片。简洁风格会将头像裁成圆形，请让面部靠近画面中央。</p></div>
      </div>` +
      group("身份信息", stack(
        bilingual("profile.name", "姓名"),
        bilingual("profile.company", "单位"),
        bilingual("profile.position", "职位")
      )) +
      group("联系方式", stack(field("profile.email", "电子邮箱", { type: "email" }),
        bilingual("profile.office", "办公地址")));
  }

  function settingsPanel() {
    const opts = draft.profile.settings;
    return group("默认显示", stack(
      grid(field("profile.settings.language", "语言", { values: [["zh", "中文"], ["en", "English"]] }),
        field("profile.settings.theme", "主题", { values: [["light", "浅色"], ["dark", "深色"]] })),
      field("profile.updated", "页脚更新月份", { type: "month", hint: "留空时隐藏更新日期。" }),
      field("profile.settings.siteUrl", "公开网址", { type: "url",
        placeholder: $('meta[name="share-site"]')?.content || "https://example.org/",
        hint: "选填。使用自定义域名或导出网站时，填写含子目录的主页网址，用于资源分享和预览图。" })
    )) + group("顶部导航", stack(
      grid(...Object.entries(routes).map(([key, label]) =>
        check(`profile.settings.hidden.${key}`, label, !opts.hidden.includes(key)))),
      help("取消勾选会隐藏栏目，导出时也会省略该栏目的内容。本机仍保留原始资料。")
    )) + group("论文搜索", grid(...Object.entries(searchOptions).map(([key, label]) =>
      check(`paperSearch.${key}`, label)))) +
      group("模板与资料", stack(
        help("恢复示例会载入示例资料、网站设置和配套附件。清空资料会保留现有设置、资源分类和标签。两种操作都先修改草稿，保存前可以撤销。"),
        `<div class="row">${button("恢复示例", 'id="restore-example"', "outline")}
          ${button("清空资料草稿", 'id="blank"', "outline danger")}</div>`));
  }

  function newItem(type) {
    switch (type) {
      case "experience": return { start: "", end: "", institution: pair(), position: pair() };
      case "education": return { start: "", end: "", institution: pair(), location: pair(), degree: pair(), minor: pair() };
      case "newsItems": return { id: crypto.randomUUID(), type: "blog", date: today(), title: pair(), body: pair() };
      case "publications": return { status: "working", year: new Date().getFullYear(), title: pair(),
        authors: { zh: [], en: [] }, venue: pair() };
      case "teaching": return { university: pair(), courses: [] };
      case "courses": return { title: pair(), term: pair(), code: "", level: pair() };
      case "studentGroups": return { title: pair(), students: [] };
      case "students": return { name: pair(), year: "", topic: pair() };
      case "resources": return { id: crypto.randomUUID(), title: pair(), category: "other", file: "" };
      case "link": return { id: crypto.randomUUID(), kind: "link", title: pair(), url: "", category: "other",
        description: pair(), keywords: "", pinned: false };
    }
  }

  const isPresent = end => /^(?:至今|present)?$/i.test(String(end ?? "").trim());

  function endField(path, end) {
    const name = escape(path + ".end");
    const ongoing = isPresent(end);
    return `<div class="field history-end">
      <div class="bar">
        <label for="${name}">结束时间</label>
        <label class="check"><input type="checkbox" data-present ${ongoing ? "checked" : ""}>至今</label>
      </div>
      <input id="${name}" name="${name}" type="text" placeholder="至今 / Present"
        ${ongoing ? "disabled" : `value="${escape(end)}"`}>
    </div>`;
  }

  function categoryKey(key) {
    return Object.hasOwn(draft.resourceCategories, key) ? key : "other";
  }

  function categoryOptions(selected) {
    return Object.entries(draft.resourceCategories).map(([key, label]) =>
      `<option value="${escape(key)}" ${key === selected ? "selected" : ""}>${escape(categoryDisplayName(label, "zh") || "待填写")}</option>`).join("");
  }

  function categoryField(path, category) {
    const name = escape(path + ".category");
    return `<div class="field category-field">
      <div class="bar">
        <label for="${name}">资源分类</label>
        <span class="category-actions">
          ${button(icon("plus") + "添加分类", 'data-add-category aria-haspopup="dialog"')}
          ${button("删除分类", 'data-delete-category aria-haspopup="dialog"', "danger")}
        </span>
      </div>
      <select id="${name}" name="${name}">${categoryOptions(categoryKey(category))}</select>
    </div>`;
  }

  function showLinkTarget(input) {
    const box = input.closest(".resource-link");
    const url = resourceTypes.webURL(input.value);
    const invalid = input.value && !url;
    input.setAttribute("aria-invalid", String(!!invalid));
    const domain = box.querySelector(".link-domain");
    domain.textContent = url?.hostname || (invalid ? "请填写完整的 http:// 或 https:// 网址。" : "");
    box.querySelector("[data-copy-link]").disabled = !url;
    const open = box.querySelector("[data-open-link]");
    open.hidden = !url;
    if (url) open.href = url.href;
    else open.removeAttribute("href");
  }

  async function copyResourceLink(button) {
    const input = button.closest(".resource-link").querySelector("input");
    if (!resourceTypes.webURL(input.value)) return;
    if (await resourceTypes.copy(input.value.trim())) return notice("链接已复制。");
    input.select();
    notice("已选中网址，请手动复制。");
  }

  const versionLabel = item => item.version?.trim() || "v1.0";
  const timestamp = new Intl.DateTimeFormat("zh-CN", {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  });
  function resourceTime(value) {
    const time = Date.parse(value);
    return Number.isFinite(time) ? timestamp.format(time).replaceAll("/", "-") : "";
  }
  function nextVersion(previous) {
    const bumped = /\d+$/.test(previous)
      ? previous.replace(/\d+$/, digits => String(BigInt(digits) + 1n).padStart(digits.length, "0"))
      : previous + ".1";
    return bumped.length <= 48 ? bumped : "";
  }

  function versionFields(path, item, exists) {
    const replacing = uploads.get(item.file)?.originalVersion;
    const fallback = exists ? "暂无记录" : "保存后记录";
    return `<details class="resource-versions" data-version-editor="${escape(item.id)}" ${replacing ? "open" : ""}>
      <summary>${icon("history")}时间与版本</summary>
      <div class="stack">
        <div class="bar">
          <div class="version-dates">
            <span>创建于 ${resourceTime(item.createdAt) || fallback}</span>
            <span>更新于 ${resourceTime(item.updatedAt) || fallback}</span>
          </div>
          ${exists ? button("查看历史版本", 'data-version-history aria-haspopup="dialog"', "outline") : ""}
        </div>
        ${grid(field(path + ".publishedOn", "发布日期", { type: "date", hint: "留空沿用创建日期，仅用于展示。" }),
          field(path + ".version", "版本号", { limit: 48, placeholder: "例如 v1.1", fallback: "v1.0" }))}
        ${field(path + ".versionNote", "更新说明", { rows: 2, limit: 2000, placeholder: "这次更新了哪些内容？",
          hint: "当前版本的说明随资源公开。" })}
        <div class="version-visibility">
          ${check(path + ".historyPublic", "向访客公开历史版本")}
          <p class="minor">保存修改时自动保留上一个版本，版本号相同也会保留。默认仅在本机管理页可见。</p>
          <p class="minor">发布或导出后，访客可查看此前在「已发布」状态下保存的旧版内容。草稿和归档期间保存的旧版本仅在本机可见。关闭后需重新发布，已下载或缓存的副本无法收回。</p>
        </div>
      </div>
    </details>`;
  }

  function historyRow(row, index) {
    const texts = field => ["zh", "en"].map(lang => row[field]?.[lang]
      ? `<p dir="auto" lang="${lang}">${escape(row[field][lang])}</p>` : "").join("");
    const source = row.kind === "text" ? `<div class="version-source">${texts("text")}</div>`
      : row.kind === "link" ? `<p>${escape(row.url)}</p>`
      : `<p>${escape(row.filename || row.file?.split("/").pop() || "附件")} ${fileSize(row.bytes)}</p>`;
    return `<details ${index === 0 ? "open" : ""}>
      <summary><strong>${escape(versionLabel(row))}</strong>
        <span>${resourceTime(row.updatedAt) || "未记录更新时间"}</span></summary>
      <div class="version-content">
        ${texts("title")}${texts("description")}
        ${row.publishedOn ? `<p>发布日期 ${escape(row.publishedOn)}</p>` : ""}
        ${row.versionNote ? `<p>更新说明 · ${escape(row.versionNote)}</p>` : ""}
        ${source}
        ${button(icon("undo") + "恢复此版本", `data-restore-version="${index}"`, "outline")}
      </div>
    </details>`;
  }

  async function openVersions(item) {
    if (dirty) return error("请先保存或撤销当前修改，再查看和恢复历史版本。");
    const dialog = document.createElement("dialog");
    dialog.id = "version-history";
    dialog.setAttribute("aria-labelledby", "version-heading");
    dialog.innerHTML = `<div class="bar">
        <h2 id="version-heading">历史版本</h2>
        ${button(icon("close"), 'data-close-history aria-label="关闭"', "icon")}
      </div>
      <p>${escape(title(item.title) || item.filename)} · 当前版本 ${escape(versionLabel(item))}</p>
      <div class="version-list"></div>
      <div class="version-confirm" hidden>
        <h3></h3>
        <p>当前版本会保留在历史中，资源分享链接保持不变。恢复后请重新发布。</p>
        <div class="row">${button("取消", "data-cancel-restore")}${button("确认恢复", "data-confirm-restore", "primary")}</div>
      </div>
      <p role="status">正在读取历史版本…</p>`;
    const list = dialog.querySelector(".version-list");
    const status = dialog.querySelector("[role=status]");
    const close = dialog.querySelector("[data-close-history]");
    const review = dialog.querySelector(".version-confirm");
    const cancel = dialog.querySelector("[data-cancel-restore]");
    const restore = dialog.querySelector("[data-confirm-restore]");
    close.onclick = () => dialog.close();
    dialog.oncancel = event => { if (operation) event.preventDefault(); };
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
    const payload = new FormData();
    payload.set("id", item.id);
    payload.set("revision", revision);
    const result = await postEditor("/api/history", payload);
    if (!dialog.open) return;
    if (!result.ok) {
      status.textContent = messages[result.error] || messages.history_unavailable;
      return;
    }
    const rows = result.history;
    status.textContent = rows.length ? "" : "暂无历史版本。下次保存修改时会自动保留当前版本。";
    list.innerHTML = rows.map(historyRow).join("");
    list.onclick = event => {
      const target = event.target.closest("[data-restore-version]");
      if (!target || operation) return;
      const row = rows[Number(target.dataset.restoreVersion)];
      const label = [versionLabel(row), resourceTime(row.updatedAt)].filter(Boolean).join(" · ");
      review.querySelector("h3").textContent = "恢复到 " + label + "？";
      status.textContent = "";
      list.hidden = true;
      review.hidden = false;
      cancel.focus();
      cancel.onclick = () => {
        review.hidden = true;
        list.hidden = false;
        status.textContent = "";
        target.focus();
      };
      restore.onclick = async () => {
        if (operation || dirty) return;
        payload.set("data", JSON.stringify(saved));
        payload.set("historyId", row.historyId);
        close.disabled = cancel.disabled = restore.disabled = true;
        status.textContent = "正在恢复…";
        const response = await postSave(payload, "/api/restore");
        if (!response.ok) {
          close.disabled = cancel.disabled = restore.disabled = false;
          status.textContent = messages[response.error] || messages.history_unavailable;
          return;
        }
        dialog.close();
        applySavedData(response.data);
        notice("已恢复到 " + label + "。原版本已保留，请重新发布以更新网站。");
        $(`[data-version-editor="${CSS.escape(item.id)}"] [data-version-history]`)?.focus();
      };
    };
  }

  // Keep hidden rows in the same resource array. Renaming or merging a
  // category/tag must also update rows that are later restored from trash.
  const identity = item => item.id || item;
  function removeDraftCategory(key, destination) {
    removeResourceCategory(draft, key, destination);
  }

  function expandedResources() {
    return new Set(openEntries().map(get).filter(Boolean).map(identity));
  }

  function renderResources(opened) {
    const open = draft.resources.flatMap((row, index) =>
      opened.has(identity(row)) ? ["resources." + index] : []);
    renderPanel(open);
    changed();
  }

  function assignStatus(item, status) {
    if (status === "published" && !saved.resources.find(row => row.id === item.id)?.status) delete item.status;
    else item.status = status;
  }

  function deleteResources(items) {
    if (!items.length) return;
    // A placeholder or an invalid URL cannot survive a save in the trash.
    for (const item of items) {
      if (item.kind === "link" ? (item.url?.trim() ? !resourceTypes.webURL(item.url) : !title(item.title).trim())
          : item.kind !== "text" && !item.file) {
        return error("请先选择附件、填写有效链接，或在条目中取消未完成的添加。");
      }
    }
    $("#notice").hidden = true;
    const opened = expandedResources();
    const trashedAt = new Date().toISOString();
    deletions.push(items.map(item => ({ id: item.id, open: opened.has(identity(item)) })));
    for (const item of items) {
      item.previousStatus = statusOf(item);
      item.status = "trashed";
      item.trashedAt = trashedAt;
      opened.delete(identity(item));
    }
    renderResources(opened);
    $("[data-undo-delete]").focus({ preventScroll: true });
  }

  function forgetDeletion(items) {
    const ids = new Set(items.map(item => item.id));
    for (let i = deletions.length - 1; i >= 0; i--) {
      deletions[i] = deletions[i].filter(entry => !ids.has(entry.id));
      if (!deletions[i].length) deletions.splice(i, 1);
    }
  }

  function restoreResources(items, undo = false) {
    if (!items.length) return;
    const opened = expandedResources();
    for (const item of items) {
      assignStatus(item, item.previousStatus || "draft");
      delete item.trashedAt;
      delete item.previousStatus;
      opened.delete(identity(item));
    }
    if (undo) for (const entry of deletions.at(-1)) if (entry.open) opened.add(entry.id);
    forgetDeletion(items);
    if (!undo || resourceFilter === "trashed") selectResourceFilter("all");
    renderResources(opened);
    const position = draft.resources.indexOf(items[0]);
    const first = $(`[data-entry="resources.${position}"]:not([hidden]) > summary`);
    (first || $("#admin-resource-search"))?.focus({ preventScroll: true });
    notice(`已恢复 ${items.length} 份资源。${undo ? "" : "请保存到本机。"}`);
  }

  function undoDelete() {
    const ids = new Set(deletions.at(-1)?.map(entry => entry.id));
    restoreResources(draft.resources.filter(item => inTrash(item) && ids.has(item.id)), true);
  }

  function purgeResource(item) {
    if (!inTrash(item) || !confirm(`彻底删除「${resourceName(item)}」？保存后无法从回收站恢复，已生成的备份将保留。`)) return;
    const opened = expandedResources();
    draft.resources.splice(draft.resources.indexOf(item), 1);
    forgetDeletion([item]);
    renderResources(opened);
    notice("已移除资源。点击「保存到本机」确认彻底删除。");
  }

  function duplicateResource(item) {
    const copy = structuredClone(item);
    for (const key of ["createdAt", "updatedAt", "publishedOn", "versionNote", "history", "historyId",
        "historyPublic", "previousStatus", "trashedAt", "pinned"]) delete copy[key];
    copy.id = crypto.randomUUID();
    copy.version = "v1.0";
    copy.status = "draft";
    copy.title = { ...copy.title };
    if (!title(copy.title)) copy.title.zh = resourceName(item);
    if (copy.title.zh) copy.title.zh += " 副本";
    if (copy.title.en) copy.title.en += " (copy)";
    if (copy.file?.startsWith("upload:")) {
      const file = uploads.get(copy.file).file;
      const total = [...attachmentKeys(draft)].reduce((sum, key) => sum + (uploads.get(key)?.file.size || 0), 0);
      if (file.size + total > saveLimit) return error("请先保存待上传的附件，然后再复制这份资源。");
      copy.file = stageUpload(file);
    }
    draft.resources.unshift(copy);
    selectResourceFilter("draft");
    renderResources(new Set([copy.id]));
    $('[data-entry="resources.0"] summary').focus();
    notice("已复制到草稿箱。副本有独立的分享链接，请保存到本机。");
  }

  function openBatch(action) {
    const deleting = action === "delete";
    const tagging = action === "tags";
    const restoring = action === "restore";
    const visible = [...document.querySelectorAll(".library-list > .entry:not([hidden])")];
    if (!visible.length) return;
    const dialog = document.createElement("dialog");
    dialog.id = "batch-" + action;
    dialog.className = "editor batch-dialog";
    dialog.setAttribute("aria-labelledby", "batch-title");
    const heading = { move: "批量修改分类", tags: "批量修改标签", delete: "批量删除", restore: "批量恢复" }[action];
    const tags = Object.entries(draft.resourceTags).filter(([, label]) => title(label).trim());
    dialog.innerHTML = `<form>
      <h2 id="batch-title">${heading}</h2>
      <div class="bar" data-selection>
        <label class="check"><input type="checkbox" data-select-all>全选当前结果</label>
        <output class="minor"></output>
      </div>
      <div class="batch-list">${visible.map(row => `
        <label class="check"><input type="checkbox" value="${row.dataset.entry.split(".")[1]}" data-batch-item>
          <span>${summary("resources", get(row.dataset.entry))}</span>
        </label>`).join("")}
      </div>
      ${deleting ? `<p data-impact hidden>资源将移入回收站。保存后仍可恢复，重新发布后访客将无法查看这些资源。</p>`
        : restoring ? "<p>将按移入回收站前的状态恢复，原有分享链接保持不变。</p>"
        : tagging ? `<select name="tagAction" aria-label="标签操作">
          <option value="add">添加标签</option><option value="remove" ${tags.length ? "" : "disabled"}>移除标签</option>
        </select>
        <div class="batch-tags">${tags.map(([key, label]) =>
          `<label class="check"><input type="checkbox" data-batch-tag value="${escape(key)}">${escape(title(label))}</label>`).join("")}</div>
        <label>新标签<input type="text" name="newTag" maxlength="64" placeholder="可选，输入新标签名称"></label>
        <p class="minor">只调整选中资源上的标签，标签库和其他资源不受影响。</p>` :
        `<label>移至分类<select name="destination" required>
          <option value="">选择目标分类</option>${categoryOptions()}
        </select></label>`}
      <div class="editor-actions">
        ${deleting ? button(icon("back") + "返回", "data-batch-back hidden") : ""}
        ${button("取消", "data-cancel")}
        <button type="submit" disabled>${deleting ? "下一步" : restoring ? "恢复" : tagging ? "应用" : "移动"}</button>
      </div>
    </form>`;
    const form = dialog.querySelector("form");
    const all = form.querySelector("[data-select-all]");
    const choices = [...form.querySelectorAll("[data-batch-item]")];
    const submit = form.querySelector('[type="submit"]');
    const cancel = form.querySelector("[data-cancel]");
    const back = form.querySelector("[data-batch-back]");
    const list = form.querySelector(".batch-list");
    let reviewing = false;
    let selectionScroll = 0;
    const selected = () => choices.filter(el => el.checked).map(el => draft.resources[el.value]);
    const chosenTags = () => [...form.querySelectorAll("[data-batch-tag]:checked")].map(el => el.value);
    const newTag = () => form.elements.newTag.value.trim().replace(/^#+/, "").trim();
    function update() {
      const items = selected();
      const key = form.elements.destination?.value;
      all.indeterminate = items.length > 0 && items.length < choices.length;
      all.checked = items.length === choices.length;
      form.querySelector("output").textContent = `已选 ${items.length} / ${choices.length} 份`;
      submit.disabled = !items.length || (action === "move" && (!key || !items.some(item => categoryKey(item.category) !== key)));
      if (tagging) {
        const adding = form.elements.tagAction.value === "add";
        form.elements.newTag.closest("label").hidden = !adding;
        const ids = chosenTags();
        submit.disabled = !items.length || (!(adding && newTag()) &&
          !items.some(item => ids.some(id => adding !== !!item.tags?.includes(id))));
      }
    }
    function review(active) {
      if (active) selectionScroll = list.scrollTop;
      reviewing = active;
      form.querySelector("h2").textContent = active ? `将这 ${selected().length} 份资源移入回收站？` : heading;
      form.querySelector("[data-selection]").hidden = active;
      form.querySelector("[data-impact]").hidden = !active;
      back.hidden = !active;
      for (const choice of choices) {
        choice.closest("label").hidden = active && !choice.checked;
        choice.disabled = active;
        choice.hidden = active;
      }
      dialog.toggleAttribute("data-review", active);
      list.scrollTop = active ? 0 : selectionScroll;
      submit.textContent = active ? "移入回收站" : "下一步";
      (active ? back : submit).focus({ preventScroll: true });
    }
    if (tagging) form.elements.newTag.oninput = update;
    form.onchange = event => {
      if (event.target === all) for (const choice of choices) choice.checked = all.checked;
      update();
    };
    form.onsubmit = event => {
      event.preventDefault();
      if (submit.disabled || operation) return;
      if (deleting) {
        if (!reviewing) return review(true);
        dialog.close();
        return deleteResources(selected());
      }
      if (restoring) {
        dialog.close();
        return restoreResources(selected());
      }
      if (tagging) {
        const adding = form.elements.tagAction.value === "add";
        const keys = new Set(chosenTags());
        if (adding && newTag()) {
          const label = { zh: newTag() };
          const name = resourceTagNames(label)[0];
          const match = tags.find(([, value]) => resourceTagNames(value).includes(name));
          const id = match?.[0] || "tag-" + crypto.randomUUID();
          if (!match) draft.resourceTags[id] = label;
          keys.add(id);
        }
        let count = 0;
        for (const item of selected()) {
          const ids = new Set(item.tags);
          const before = ids.size;
          for (const key of keys) adding ? ids.add(key) : ids.delete(key);
          if (ids.size === before) continue;
          if (ids.size) item.tags = [...ids];
          else delete item.tags;
          count++;
        }
        dialog.close();
        renderResources(expandedResources());
        notice(count ? `已更新 ${count} 份资源的标签，请保存到本机。` : "所选资源已包含这些标签。");
        return;
      }
      const key = form.elements.destination.value;
      if (!Object.hasOwn(draft.resourceCategories, key)) return;
      const items = selected().filter(item => categoryKey(item.category) !== key);
      for (const item of items) item.category = key;
      dialog.close();
      renderPanel(openEntries());
      changed();
      $("[data-batch-move]").focus({ preventScroll: true });
      notice(`已移动 ${items.length} 份资源。点击「保存到本机」保存修改。`);
    };
    if (back) back.onclick = () => review(false);
    cancel.onclick = () => dialog.close();
    dialog.onclose = () => dialog.remove();
    update();
    document.body.append(dialog);
    dialog.showModal();
  }

  function changeTag(key, merge) {
    const tags = draft.resourceTags;
    if (!Object.hasOwn(tags, key)) return;
    const rows = draft.resources.filter(row => row.tags?.includes(key));
    const dialog = document.createElement("dialog");
    dialog.id = "tag-dialog";
    dialog.className = "editor";
    dialog.setAttribute("aria-labelledby", "tag-heading");
    dialog.innerHTML = `<form>
      <h2 id="tag-heading">${merge ? "合并" : "删除"}标签「${escape(title(tags[key]) || "待填写")}」</h2>
      ${merge ? '<label>合并至<select name="destination" required><option value="">请选择目标标签</option></select></label>' : ""}
      <p>${rows.length} 份资料将${merge ? "改用目标标签，重复的标签会自动合并" : "移除此标签"}。文件和正文都会保留。点击「保存到本机」后生效。</p>
      <div class="editor-actions">
        <button type="button">取消</button>
        <button type="submit" class="${merge ? "" : "delete-category"}">确认${merge ? "合并" : "删除"}</button>
      </div>
    </form>`;
    const form = dialog.querySelector("form");
    if (merge) {
      for (const [id, label] of Object.entries(tags)) {
        if (id !== key && title(label).trim()) form.elements.destination.add(new Option(title(label), id));
      }
    }
    form.querySelector('[type="button"]').onclick = () => dialog.close();
    form.onsubmit = event => {
      event.preventDefault();
      const target = form.elements.destination?.value;
      if (merge && (!target || target === key || !Object.hasOwn(tags, target))) return;
      for (const row of rows) {
        row.tags = [...new Set(row.tags.map(id => id === key ? target : id).filter(Boolean))];
        if (!row.tags.length) delete row.tags;
      }
      delete tags[key];
      dialog.close();
      renderPanel(openEntries());
      changed();
    };
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  }

  function contents(path, type, item) {
    const one = (key, label, opts) => field(`${path}.${key}`, label, opts);
    const both = (key, label, opts) => bilingual(`${path}.${key}`, label, opts);
    switch (type) {
      case "experience":
      case "education": {
        const work = type === "experience";
        return both("institution", work ? "单位" : "学校") +
          (work ? "" : both("location", "学校所在地")) +
          both(work ? "position" : "degree", work ? "职位" : "学位及专业") +
          (work ? "" : both("minor", "辅修专业")) +
          grid(one("start", "开始时间", { placeholder: work ? "2024" : "" }), endField(path, item.end));
      }
      case "newsItems":
        return grid(one("type", "分类", { values: [["blog", "博客"], ["research", "研究动态"]] }),
          one("date", "日期", { type: "date" })) + check(path + ".pinned", "置顶这篇文章") +
          both("title", "标题") +
          both("body", "正文", { rows: 6, placeholder: "段落之间留一个空行" }) +
          both("summary", "摘要", { rows: 3, placeholder: "默认使用正文首段" }) +
          one("url", "相关链接", { placeholder: "https:// 或 #research" });
      case "publications":
        return grid(one("status", "发表状态", { values: [["working", "工作论文"], ["published", "已发表论文"]] }),
          one("year", "年份", { type: "number" })) +
          both("title", "标题", { rows: 2 }) +
          both("authors", "作者", { rows: 3, split: "lines", placeholder: "每行一位作者" }) +
          both("venue", "期刊或论文系列") +
          grid(one("volume", "卷号"), one("issue", "期号")) + one("pages", "页码") +
          both("abstract", "摘要", { rows: 5 }) +
          both("keywords", "关键词", { rows: 3, split: "lines", placeholder: "每行一个关键词" }) +
          fileField(`${path}.pdf`, "PDF") +
          grid(one("url", "原文链接"), one("arxiv", "arXiv 链接"), one("code", "代码链接"), one("data", "数据链接")) +
          one("bib", "BibTeX", { rows: 4, placeholder: "留空时按论文信息生成" });
      case "teaching":
        return both("university", "学校") + nested(path, "courses", "课程");
      case "courses":
        return both("title", "课程名称") + one("code", "课程代码") +
          both("level", "课程级别") + both("term", "学期") +
          both("outline", "课程简介", { rows: 4 }) + fileField(`${path}.syllabus`, "教学大纲");
      case "studentGroups":
        return both("title", "分组名称") + nested(path, "students", "学生");
      case "students":
        return both("name", "姓名") + one("year", "就读年份") + both("topic", "研究方向");
      case "resources":
        if (item.kind === "text") {
          return button(icon("edit") + (item.markdown ? "编辑 Markdown" : "编辑纯文本"), `data-write-edit="${escape(path)}"`, "outline") +
            categoryField(path, item.category) + '<div data-tag-picker></div>' + check(path + ".pinned", "置顶这份资源");
        }
        if (item.kind === "link") {
          return `<div class="resource-link">
            ${one("url", "网址", { type: "url", placeholder: "https://example.org/" })}
            <div class="row">
              <span class="link-domain" role="status"></span>
              ${button(icon("copy") + "复制链接", "data-copy-link disabled")}
              <a data-open-link target="_blank" rel="noopener noreferrer" hidden>${icon("external")}新标签页打开</a>
            </div>
          </div>` + both("title", "链接标题", { placeholder: "至少填写一种语言" }) +
            both("description", "简介", { rows: 2, placeholder: "选填" }) +
            categoryField(path, item.category) + '<div data-tag-picker></div>' +
            one("keywords", "关键词", { placeholder: "选填，用于搜索" }) +
            check(path + ".pinned", "置顶这份资源");
        }
        return `<div class="resource-edit">
          <div class="file-preview" hidden></div>
          ${stack(
            resourceFileField(path, item),
            one("title.zh", "资源名称", { placeholder: item.title?.en || "默认使用文件名" }),
            categoryField(path, item.category),
            '<div data-tag-picker></div>',
            `<details class="resource-more">
              <summary>更多选项</summary>
              ${stack(
                one("title.en", "英文名称", { placeholder: "选填" }),
                both("description", "说明", { rows: 3 }),
                one("keywords", "关键词", { placeholder: "例如 Python、统计学" }),
                check(path + ".pinned", "置顶这份资源")
              )}
            </details>`
          )}
        </div>`;
      case "resourceTags": return bilingual(path, "标签名称");
      case "resourceCategories":
        return bilingual(path, "分类名称") + `<label class="field category-symbol">
          <span>分类图标<em>选填</em></span>
          <input name="${escape(path)}.icon" list="category-icons" maxlength="24" value="${escape(item.icon)}"
            placeholder="选择图标或输入表情、短文字">
        </label>`;
    }
  }

  function nested(parent, type, label) {
    const path = parent + "." + type;
    return `<div class="bar"><h2>${label}</h2>${add(path, label)}</div>` + entries(path);
  }

  function resourceName(item) {
    return title(item.title) || item.filename || item.file?.split(/[?#]/)[0].split("/").pop()
      || (item.kind === "link" ? resourceTypes.webURL(item.url)?.hostname || "外部链接"
        : item.kind === "text" ? title(item.text).trim().slice(0, 34) || "未命名文章" : "上传文件");
  }

  function entryName(type, item) {
    const start = String(item.start ?? "").trim();
    const end = String(item.end ?? "").trim();
    const date = start || end ? [start, isPresent(end) ? "至今" : end].filter(Boolean).join("–") : "";
    switch (type) {
      case "education": {
        const minor = title(item.minor).trim();
        return [title(item.institution), [title(item.location).trim(), title(item.degree),
          minor && "辅修" + minor, date].filter(Boolean).join(" · ")];
      }
      case "experience": return [title(item.institution), [title(item.position), date].filter(Boolean).join(" · ")];
      case "newsItems": return [title(item.title), `${item.date} · ${item.type === "blog" ? "博客" : "研究动态"}`];
      case "publications": return [title(item.title), `${item.year} · ${item.status === "published" ? "已发表" : "工作论文"}`];
      case "teaching": return [title(item.university), `${item.courses.length} 门课程`];
      case "courses": return [title(item.title), [item.code, title(item.term)].filter(Boolean).join(" · ")];
      case "studentGroups": return [title(item.title), `${item.students.length} 名学生`];
      case "students": return [title(item.name), item.year];
      case "resources": {
        const domain = item.kind === "link" ? resourceTypes.webURL(item.url)?.hostname : "";
        const name = resourceName(item);
        const category = categoryDisplayName(draft.resourceCategories[categoryKey(item.category)], "zh");
        const tags = (item.tags || []).map(id => title(draft.resourceTags[id])).filter(Boolean).map(t => "#" + t);
        const format = item.kind === "text" ? (item.markdown ? "Markdown" : "纯文本")
          : item.kind === "link" ? "外部链接" : resourceTypes.describe(item).format;
        const updated = resourceTime(item.updatedAt);
        return [name, [resourceStates[inTrash(item) ? item.previousStatus : statusOf(item)], versionLabel(item),
          inTrash(item) ? "删除于 " + resourceTime(item.trashedAt).slice(0, 16) : updated && "更新于 " + updated.slice(0, 16),
          category !== name && category, format !== name && format, domain !== name && domain,
          fileSize(item.bytes), tags.join(" ")].filter(Boolean).join(" · ")];
      }
      case "resourceTags":
      case "resourceCategories": return [title(item), item.zh && item.en ? item.en : ""];
    }
  }

  function summary(type, record) {
    const [name, detail] = entryName(type, record);
    const pin = (type === "newsItems" || type === "resources") && record.pinned === true
      ? '<span class="entry-pin">已置顶</span>' : "";
    const info = type === "resources" && resourceTypes.describe(record);
    const glyph = info ? `<span class="resource-icon" data-type="${info.type}" data-format="${escape(info.format)}">${resourceGlyph(record)}</span>` : "";
    if (type === "resourceCategories") {
      return `<span class="resource-icon" aria-hidden="true">${escape(record.icon) || icon("folder")}</span>
        <span>${escape(name || "待填写")}${detail ? `<small>${escape(detail)}</small>` : ""}</span>`;
    }
    return glyph + `<span>${pin}${escape(name || "待填写")}${detail ? `<small>${escape(detail)}</small>` : ""}</span>`;
  }

  function entries(path) {
    const type = path.split(".").at(-1);
    const records = Object.entries(get(path));
    const savedIds = type === "resources" && new Set(saved.resources.map(row => row.id));
    const categories = type === "resourceCategories";
    const tags = type === "resourceTags";
    const counts = new Map();
    if (tags) {
      for (const item of draft.resources) {
        for (const id of item.tags || []) counts.set(id, (counts.get(id) || 0) + 1);
      }
    } else if (categories) {
      for (const item of draft.resources) {
        const key = categoryKey(item.category);
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
    if (!records.length) return type === "resources"
      ? '<p class="empty">还没有资源，点击「添加资源」开始。</p>'
      : '<p class="empty">还没有内容，点击上方的添加按钮开始。</p>';
    return records.map(([key, record], i) => {
      const id = `${path}.${key}`;
      const reserved = categories && key === "other";
      const pendingFile = type === "resources" && !record.kind && !record.file;
      if (type === "resources" && inTrash(record)) {
        return `<details class="entry" data-entry="${escape(id)}">
          <summary data-resource-key="${key}"><span class="resource-summary">${summary(type, record)}</span></summary>
          <div class="entry-content stack">
            <p class="minor">恢复后将回到「${resourceStates[record.previousStatus] || "草稿"}」，原有分享链接保持不变。</p>
            <div class="bar">
              ${button("彻底删除", "data-purge-resource", "danger")}
              ${button(icon("undo") + "恢复资源", "data-restore-resource", "outline")}
            </div>
          </div>
        </details>`;
      }
      const move = (amount, label, iconName, disabled) => button(icon(iconName) + (type === "resources" ? `<span>${label}</span>` : ""),
        `data-move="${escape(id)}" data-by="${amount}" title="${label}" aria-label="${label}" ${disabled ? "disabled" : ""}`, "icon");
      const moves = move(-1, "上移", "up", i === 0) + move(1, "下移", "down", i === records.length - 1);
      return `<details class="entry" data-entry="${escape(id)}">
        ${type === "resources" ? `<summary data-resource-key="${key}">
          <span class="drag-grip" title="拖动排序" aria-hidden="true"></span>
          <span class="resource-summary">${summary(type, record)}</span>
          ${button(icon("pin"), `data-pin aria-label="置顶" aria-pressed="${!!record.pinned}" title="${record.pinned ? "取消置顶" : "置顶"}"`, "icon")}
          <span class="resource-moves">${moves}</span>
        </summary>` : categories ? `<summary draggable="true" data-category-key="${escape(key)}">
          <span class="drag-grip" title="拖动排序" aria-hidden="true"></span>
          <span class="category-summary">${summary(type, record)}</span>
          <span class="category-count">${counts.get(key) || 0} 份资源</span>
        </summary>` : tags ? `<summary>${icon("tag")}
          <span class="category-summary">${summary(type, record)}</span>
          <span class="category-count">${counts.get(key) || 0} 份资源</span>
        </summary>` : `<summary>${summary(type, record)}</summary>`}
        <div class="entry-content stack">
          ${type === "resources" ? `<div class="resource-state bar">
            ${field(id + ".status", "资源状态", { values: Object.entries(resourceStates), fallback: "published" })}
            <span class="minor">只有「已发布」的资源会随网站发布或导出。</span>
          </div>` : ""}
          ${contents(id, type, record)}
          ${type === "resources" ? versionFields(id, record, savedIds.has(record.id)) : ""}
          ${type === "resources" && isPublished(record) && record.id && !pendingFile && !draft.profile.settings.hidden.includes("resources")
            ? `<div class="admin-share">${resourceShare.controls(i, "zh")}</div>` : ""}
          <div class="bar">
            ${type === "resources" ? (pendingFile ? "" : button(icon("copy") + "复制为草稿", "data-duplicate-resource", "outline"))
              : `<div class="actions tight">${moves}</div>`}
            ${reserved ? '<span class="minor">默认分类</span>' : categories ? `<div class="actions">
              ${button("合并分类", `data-merge-category="${escape(key)}" aria-haspopup="dialog"`)}
              ${button("删除分类", `data-remove="${escape(id)}" aria-haspopup="dialog"`, "danger")}
            </div>` : tags ? `<div class="actions">
              ${records.length > 1 ? button("合并标签", `data-merge-tag="${escape(key)}" aria-haspopup="dialog"`) : ""}
              ${button("删除标签", `data-delete-tag="${escape(key)}" aria-haspopup="dialog"`, "danger")}
            </div>` : button(pendingFile ? "取消上传" : type === "resources" ? "移入回收站" : "删除", `data-remove="${escape(id)}"`, "danger")}
          </div>
        </div>
      </details>`;
    }).join("");
  }

  function resourceToolbar() {
    const filters = { all: "全部", published: "已发布", draft: "草稿箱", archived: "已归档", trashed: "回收站" };
    const counts = { all: 0, published: 0, draft: 0, archived: 0, trashed: 0 };
    for (const item of draft.resources) {
      counts[statusOf(item)]++;
      if (!inTrash(item)) counts.all++;
    }
    return `<div class="resource-toolbar">
      <div class="resource-states" role="group" aria-label="按资源状态筛选">
        ${Object.entries(filters).map(([value, label]) => button(`${label}<small>${counts[value]}</small>`,
          `data-resource-filter="${value}" aria-pressed="${resourceFilter === value}"`)).join("")}
      </div>
      <div class="resource-toolbar-row">
        <label class="resource-search">${icon("search")}
          <input id="admin-resource-search" type="search" value="${escape(resourceQuery)}" aria-label="搜索资源"
            placeholder="搜索资源" title="搜索名称、正文、分类或标签" autocomplete="off">
        </label>
        <select id="admin-resource-order" aria-label="资源排序">
          <option value="">手动排序</option>
          <option value="updatedAt-desc">最近更新</option>
          <option value="updatedAt-asc">最早更新</option>
          <option value="createdAt-desc">最近创建</option>
          <option value="createdAt-asc">最早创建</option>
          <option value="name-asc">名称升序</option>
          <option value="name-desc">名称降序</option>
          <option value="size-desc">文件从大到小</option>
          <option value="size-asc">文件从小到大</option>
        </select>
        <div class="batch-actions">${resourceFilter === "trashed"
          ? button(icon("undo") + "批量恢复", 'data-batch-restore aria-haspopup="dialog"') :
          button(icon("folder") + "批量分类", 'data-batch-move aria-haspopup="dialog"') +
          button(icon("tag") + "批量标签", 'data-batch-tags aria-haspopup="dialog"') +
          button(icon("trash") + "批量删除", 'data-batch-delete aria-haspopup="dialog"', "danger")}
        </div>
      </div>
      <div class="search-feedback" hidden>
        <span role="status"></span>${button("清空搜索", "data-clear-resource-query")}
      </div>
    </div>`;
  }

  const searchKey = value => value.normalize("NFKC").toLowerCase();
  function resourceMatches(item, words) {
    if (resourceFilter === "all" ? inTrash(item) : statusOf(item) !== resourceFilter) return false;
    if (!words.length) return true;
    const labels = [item.title, item.description, item.text, draft.resourceCategories[categoryKey(item.category)],
      ...(item.tags || []).map(id => draft.resourceTags[id])];
    const text = searchKey([...labels.flatMap(pair => [pair?.zh, pair?.en]),
      ...(item.tags || []).flatMap(id => resourceTagNames(draft.resourceTags[id]).map(name => "#" + name)),
      item.id, item.url, item.filename, item.file, item.keywords, item.versionNote,
      resourceTypes.describe(item).type, ...entryName("resources", item)].join(" "));
    return words.every(word => text.includes(word));
  }

  // Moving the original nodes keeps open fields and file controls intact.
  function bindResourceOrder() {
    const select = $("#admin-resource-order");
    if (!select) return;
    const input = $("#admin-resource-search");
    const list = $(".library-list");
    const original = [...list.querySelectorAll(".entry")].map(node => ({ node, item: get(node.dataset.entry) }));
    select.value = resourceOrder;
    const apply = () => {
      resourceOrder = select.value;
      resourceQuery = input.value;
      const words = searchKey(resourceQuery).split(/\s+/).filter(Boolean);
      const manual = original.map(({ node, item }) => ({ node, item, name: resourceName(item) }))
        .sort((a, b) => Number(!!b.item.pinned) - Number(!!a.item.pinned));
      const rows = resourceTypes.sortRows(manual, resourceOrder, "zh");
      const shown = [];
      for (const row of rows) {
        const { node, item } = row;
        node.hidden = !resourceMatches(item, words);
        if (node.hidden) continue;
        if (list.children[shown.length] !== node) list.insertBefore(node, list.children[shown.length]);
        shown.push(row);
      }
      shown.forEach(({ node, item }, i) => {
        if (inTrash(item)) return;
        const sameGroup = next => !resourceOrder && resourceFilter === "all" && !words.length &&
          next && !!item.pinned === !!next.item.pinned;
        const up = sameGroup(shown[i - 1]);
        const down = sameGroup(shown[i + 1]);
        const header = node.querySelector("summary");
        header.draggable = !!(up || down);
        header.querySelector(".drag-grip").hidden = header.querySelector(".resource-moves").hidden = !header.draggable;
        header.querySelector('[data-by="-1"]').disabled = !up;
        header.querySelector('[data-by="1"]').disabled = !down;
      });
      const feedback = $(".search-feedback");
      feedback.hidden = !resourceQuery;
      feedback.querySelector("[role=status]").textContent = `匹配 ${shown.length} 份资源`;
      for (const button of document.querySelectorAll(".batch-actions button")) button.disabled = !shown.length;
      const empty = $(".library-list .empty");
      empty.hidden = !!shown.length;
      empty.textContent = words.length ? "没有匹配的资源，请更换关键词或切换状态。"
        : resourceFilter === "trashed" ? "回收站是空的。"
        : resourceFilter === "draft" ? "草稿箱是空的。在这里添加的资源默认存为草稿。"
        : resourceFilter === "archived" ? "还没有归档的资源。"
        : "还没有资源，点击「添加资源」开始。";
    };
    input.oninput = select.onchange = apply;
    $("[data-clear-resource-query]").onclick = () => {
      input.value = "";
      apply();
      input.focus();
    };
    apply();
    bindSorting(list);
  }

  function renderPanel(open = []) {
    for (const entry of filePreviews.keys()) closeFilePreview(entry);
    const versionEditors = new Set(Array.from(document.querySelectorAll(".resource-versions[open]"), el => el.dataset.versionEditor));
    const [name, , intro, noun, route] = panels[current];
    $("#welcome").hidden = initialized || current !== "profile";
    let body;
    switch (current) {
      case "profile": body = profilePanel(); break;
      case "bio": body = stack(bilingual("profile.bio", "个人简介", { rows: 8, split: "paragraph" }),
        bilingual("profile.interests", "研究方向", { rows: 3 })); break;
      case "socialLinks": body = stack(...Object.entries(socialLabels).map(([key, label]) =>
        field(`socialLinks.${key}`, label, { placeholder: "https://", type: "url" }))); break;
      case "settings": body = settingsPanel(); break;
      default: body = entries(current);
    }
    const disabled = draft.profile.settings.hidden.includes(route);
    const actions = current === "resources" ? `<div class="actions library-actions">${button("管理分类", "data-categories")}${button("管理标签", "data-tags")}
        ${button("资源工具", 'data-library-tools aria-haspopup="dialog"')}${resourceMenu()}</div>`
      : current === "resourceCategories" ? `<div class="actions">${add(current, noun)}
        ${button("合并分类", 'data-merge-category aria-haspopup="dialog"', "outline")}
        ${button("删除分类", 'data-delete-category aria-haspopup="dialog"', "outline danger")}</div>`
      : noun ? add(current, noun) : "";
    const library = route === "resources";
    $("#work").classList.toggle("library", library);
    const controls = current === "resources" && draft.resources.length ? resourceToolbar() : "";
    const undo = current === "resources" && deletions.length ? `
      <div class="delete-pending">
        <span role="status">已将 ${deletions.at(-1).length} 份资源移入回收站。</span>
        ${button(icon("undo") + "撤销删除", "data-undo-delete")}
      </div>` : "";
    const hint = current === "resources"
      ? resourceFilter === "trashed" ? "回收站中的资源只保存在本机，可恢复到原状态。"
        : "草稿和归档仅在本机保留。网站上的内容需重新发布才会更新。" : intro;
    $("#panel").innerHTML = `<div class="head"><h1>${name}</h1>${actions}</div>
      <div class="intro bar"><p>${hint}${disabled ? " 此栏目已隐藏，可在网站设置中开启。" : ""}</p></div>${controls}${undo}
      ${current === "resourceCategories" ? categoryIconOptions() : ""}
      ${library ? `<div class="library-list">${body}${controls ? '<p class="empty" hidden></p>' : ""}</div>` : body}`;
    if (current === "resources") bindResourceOrder();
    for (const el of document.querySelectorAll("[data-entry]")) el.open = open.includes(el.dataset.entry);
    for (const el of document.querySelectorAll(".resource-versions")) {
      if (versionEditors.has(el.dataset.versionEditor)) el.open = true;
    }
    if (current === "resourceCategories") bindSorting($(".library-list"));
    for (const input of document.querySelectorAll(".resource-link input")) showLinkTarget(input);
    for (const host of document.querySelectorAll("[data-tag-picker]")) {
      const row = host.closest("[data-entry]");
      const item = get(row.dataset.entry);
      resourceTagPicker(host, draft.resourceTags, item.tags, ids => {
        if (ids.length) item.tags = ids;
        else delete item.tags;
        row.querySelector(".resource-summary").innerHTML = summary("resources", item);
        changed();
      });
    }
    navigation();
  }

  const openEntries = () => Array.from(document.querySelectorAll(".entry[open]"), el => el.dataset.entry);

  function canMoveResource(from, to) {
    return !resourceOrder && resourceFilter === "all" && !resourceQuery.trim() &&
      to?.dataset.entry && !to.hidden && from !== to && !!get(from.dataset.entry).pinned === !!get(to.dataset.entry).pinned;
  }

  function moveResource(from, to, by) {
    if (!canMoveResource(from, to)) return;
    const opened = expandedResources();
    const rows = draft.resources;
    const index = rows.indexOf(get(from.dataset.entry));
    const end = rows.indexOf(get(to.dataset.entry));
    rows.splice(end, 0, rows.splice(index, 1)[0]);
    renderResources(opened);
    const header = $(`[data-entry="resources.${end}"] > summary`);
    const control = by && header.querySelector(`[data-by="${by}"]:enabled`);
    (control || header).focus({ preventScroll: true });
    header.scrollIntoView({ block: "nearest" });
  }

  function bindSorting(list) {
    const categories = current === "resourceCategories";
    let source;
    let marker;
    function destination(event) {
      const row = event.target.closest(".entry");
      if (!row || row === source.parentElement) return;
      if (categories || canMoveResource(source.parentElement, row)) return row;
    }
    function clearMarker() {
      marker?.classList.remove("insert-before", "insert-after");
      marker = null;
    }
    list.ondragstart = event => {
      if (operation || event.target.closest("button")) return event.preventDefault();
      source = event.target.closest('summary[draggable="true"]');
      if (!source) return;
      event.dataTransfer.setData(categories ? "application/x-resource-category" : "application/x-resource",
        source.dataset.categoryKey ?? source.dataset.resourceKey);
      event.dataTransfer.effectAllowed = "move";
      source.classList.add("dragging");
    };
    list.ondragover = event => {
      if (!source) return;
      event.preventDefault();
      const target = destination(event);
      event.dataTransfer.dropEffect = target ? "move" : "none";
      if (marker === target) return;
      clearMarker();
      if (!target) return;
      marker = target;
      const below = source.parentElement.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING;
      marker.classList.add(below ? "insert-after" : "insert-before");
    };
    list.ondragleave = event => {
      if (!list.contains(event.relatedTarget)) clearMarker();
    };
    list.ondragend = () => {
      clearMarker();
      source?.classList.remove("dragging");
      source = null;
    };
    list.ondrop = event => {
      if (!source) return;
      event.preventDefault();
      const row = destination(event);
      if (!row || operation) return;
      if (!categories) return moveResource(source.parentElement, row);
      const target = row.querySelector("[data-category-key]");
      const keys = Object.keys(draft.resourceCategories);
      const offset = keys.indexOf(target.dataset.categoryKey) - keys.indexOf(source.dataset.categoryKey);
      moveOrEdit("drag", source.parentElement.dataset.entry, offset);
    };
  }

  function moveOrEdit(action, path, offset, newType) {
    let focus = "";
    const ancestors = [];
    if (action === "add") {
      const type = path.split(".").at(-1);
      if (type === "resourceCategories" || type === "resourceTags") {
        const key = (type === "resourceTags" ? "tag-" : "category-") + crypto.randomUUID();
        draft[type] = { [key]: pair(), ...draft[type] };
        focus = path + "." + key;
      } else {
        const added = newItem(newType || type);
        if (type === "resources") {
          if (resourceFilter === "draft") added.status = "draft";
          selectResourceFilter(added.status || "all");
        }
        get(path).unshift(added);
        focus = path + ".0";
      }
    } else {
      const list = path.slice(0, path.lastIndexOf("."));
      const key = path.slice(list.length + 1);
      const items = get(list);
      const isArray = Array.isArray(items);
      if (action === "remove") {
        if (list === "resources") {
          const item = items[key];
          const incompleteLink = item.kind === "link" && !(item.url?.trim() ? resourceTypes.webURL(item.url) : title(item.title).trim());
          if (incompleteLink && !saved.resources.some(row => row.id === item.id)) {
            if (!confirm("取消添加这份未完成的链接？")) return;
          } else if (item.file || item.kind) {
            if (!confirm("将这份资源移入回收站？保存后仍可恢复，重新发布后访客将无法查看。")) return;
            return deleteResources([item]);
          }
        } else if (!confirm("从草稿中删除这条记录及其下属内容？")) return;
        items.splice(Number(key), 1);
        focus = list;
      } else {
        const rows = isArray ? items : Object.entries(items);
        const index = isArray ? Number(key) : rows.findIndex(([id]) => id === key);
        const to = index + offset;
        if (to < 0 || to >= rows.length) return;
        rows.splice(to, 0, rows.splice(index, 1)[0]);
        if (!isArray) set(list, Object.fromEntries(rows));
        focus = list + "." + (isArray ? to : key);
      }
    }
    for (let p = focus; p.includes("."); p = p.slice(0, p.lastIndexOf("."))) ancestors.push(p);
    renderPanel(action === "drag" ? openEntries() : ancestors);
    const selected = $(`[data-entry="${CSS.escape(focus)}"]`);
    selected?.scrollIntoView({ block: "nearest" });
    if (action === "add") selected?.querySelector('input,textarea,select:not([name$=".status"])')?.focus();
    changed();
  }

  // Store only a navigation token in browser history. Drafts and attachments
  // stay in this tab, independent of which panel is visible.
  const back = $("#admin-back");
  const panelSession = crypto.randomUUID();
  const visits = [{ key: current }];
  let position = 0;
  const marker = () => ({ panelSession, position });
  history.scrollRestoration = "manual";
  history.replaceState(marker(), "");
  const manager = key => key === "resourceCategories" || key === "resourceTags";

  function previousPanel() {
    if (position) return visits[position - 1].key;
    if (manager(current)) return "resources";
    return current === "profile" ? "" : "profile";
  }

  function updateBack() {
    const key = previousPanel();
    back.disabled = !!operation;
    back.hidden = !key;
    if (!key) return;
    const name = panels[key][0];
    back.querySelector(".back-label").textContent = name;
    back.title = "返回" + name;
    back.setAttribute("aria-label", back.title);
    back.toggleAttribute("data-back-resources", key === "resources");
  }

  function capturePanel() {
    const visit = visits[position];
    visit.y = window.scrollY;
    visit.open = openEntries();
    visit.more = Array.from(document.querySelectorAll(".resource-more[open]"), row => row.closest("[data-entry]").dataset.entry);
    if (current === "resources") {
      visit.ids = draft.resources.map(item => item.id);
    }
  }

  function displayPanel() {
    const visit = visits[position];
    current = visit.key;
    const path = name => {
      if (!visit.ids) return name;
      const id = visit.ids[Number(name.split(".")[1])];
      return id ? "resources." + draft.resources.findIndex(item => item.id === id) : name;
    };
    renderPanel(visit.open?.map(path));
    for (const name of visit.more || []) {
      const details = $(`[data-entry="${CSS.escape(path(name))}"] .resource-more`);
      if (details) details.open = true;
    }
    menu(false);
    updateBack();
    error("");
    showPreview();
    window.scrollTo(0, visit.y || 0);
    const heading = $("#panel h1");
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  function showPanel(key, replace = false) {
    if (!Object.hasOwn(panels, key)) return;
    if (key === current && !replace) {
      menu(false);
      if (location.hash !== "#" + key) history.replaceState(marker(), "", "#" + key);
      return;
    }
    capturePanel();
    const last = key === "resources" && manager(current) && visits.findLast(visit => visit.key === key);
    const next = last ? { ...last } : { key };
    if (replace) {
      visits[position] = next;
      history.replaceState(marker(), "", "#" + key);
    } else {
      visits.splice(++position, Infinity, next);
      history.pushState(marker(), "", "#" + key);
    }
    displayPanel();
  }

  back.onclick = () => {
    if (operation) return;
    if ($("#sidebar").classList.contains("open")) return menu(false);
    if (position && history.state?.panelSession === panelSession) {
      back.disabled = true;
      history.back();
    } else if (previousPanel()) showPanel(previousPanel(), true);
  };

  window.addEventListener("popstate", event => {
    const state = event.state;
    if (state?.panelSession !== panelSession || !visits[state.position] || state.position === position) return;
    const modal = $("dialog[open]");
    if (modal || operation || document.body.classList.contains("expanded")) {
      // Never switch the panel underneath an active editor or a pending save.
      history.go(position > state.position ? 1 : -1);
      if (!operation) {
        if (modal) modal.requestClose ? modal.requestClose() : modal.dispatchEvent(new Event("cancel", { cancelable: true })) && modal.close();
        else expand(false);
      }
      return;
    }
    capturePanel();
    position = state.position;
    displayPanel();
  });

  function menu(open) {
    $("#sidebar").classList.toggle("open", open);
    $("#shade").hidden = !open;
    $("#menu").setAttribute("aria-expanded", String(open));
  }

  function updateStatus(message = "") {
    clearTimeout(statusTimer);
    dirty = JSON.stringify(draft) !== JSON.stringify(saved);
    back.disabled = !!operation;
    $("#save").disabled = !dirty || !!operation;
    $("#discard").disabled = !dirty || !!operation;
    $("#export").disabled = !!operation;
    $("#publish").disabled = $("#publish-settings").disabled = !!operation;
    $("#fields").inert = !!operation || document.body.classList.contains("expanded");
    const status = $("#status");
    status.textContent = operation || (dirty ? "未保存" : message || "已存本机");
    if (localChanges && !dirty && !operation && !message) {
      const pending = document.createElement("span");
      pending.textContent = "待发布";
      status.append(pending);
    }
    status.className = operation ? "" : dirty ? "dirty" : (message || localChanges) ? "saved" : "";
    if (message) statusTimer = setTimeout(() => updateStatus(), 2400);
    $("#save .save-detail").textContent = operation === "正在保存…" ? "中…" : "到本机";
  }

  function notice(message) {
    clearTimeout(noticeTimer);
    $("#notice span").textContent = message;
    $("#notice").hidden = false;
    noticeTimer = setTimeout(() => { $("#notice").hidden = true; }, 6500);
  }
  $("#notice button").onclick = () => { $("#notice").hidden = true; };

  function error(text) {
    const el = $("#error");
    el.textContent = text;
    el.hidden = !text;
    if (text) el.scrollIntoView({ block: "nearest" });
  }

  function changed() {
    if (uploads.size) {
      const active = attachmentKeys(draft);
      for (const [key, upload] of uploads) {
        if (active.has(key)) continue;
        releaseUpload(upload);
        uploads.delete(key);
      }
    }
    error("");
    updateStatus();
    clearTimeout(previewTimer);
    previewTimer = setTimeout(showPreview, 260);
  }

  // The preview uses the visitor page and styles. Only data is replaced, never the files on disk.
  const frame = $("#preview");
  const stage = $("#stage");
  function sizePreview() {
    const width = stage.clientWidth;
    if (!width) return;
    const height = stage.clientHeight;
    const base = device === "mobile" ? Math.min(width, 390) : Math.max(950, width);
    const scale = Math.min(1, width / base);
    const visibleHeight = device === "mobile" ? Math.min(844, height) : height;
    $("#paper").style.width = `${Math.floor(base * scale)}px`;
    $("#paper").style.height = `${visibleHeight}px`;
    frame.style.width = `${base}px`;
    frame.style.height = `${Math.ceil(visibleHeight / scale)}px`;
    frame.style.transform = `scale(${scale})`;
  }

  function showPreview() {
    clearTimeout(previewTimer);
    if (!previewHTML) return;
    const { settings } = draft.profile;
    let route = panels[current][4] || "home";
    const opened = $(".entry[open]:not([hidden])")?.dataset.entry;
    const entry = opened && get(opened);
    if (current === "newsItems" && entry?.id) route = "news/" + encodeURIComponent(entry.id);
    if (current === "resources" && entry?.kind === "text" && isPublished(entry)) route = "resources/" + encodeURIComponent(entry.id);
    const config = { route, language: previewLanguage, theme: settings.theme, style: previewStyle };
    const preview = { ...draft, resources: draft.resources.filter(isPublished) };
    const data = JSON.stringify(preview, (_, value) => uploads.get(value)?.url || value).replaceAll("<", "\\u003c");
    const source = `<script>
      window.__homepagePreview = ${JSON.stringify(config).replaceAll("<", "\\u003c")};
      const {${Object.keys(initial).join(",")}} = ${data};
    </script>`;
    frame.srcdoc = previewHTML.replace("</head>", () => source + "</head>");
    for (const key of ["zh", "en"]) $("#" + key).setAttribute("aria-pressed", String(previewLanguage === key));
    for (const key of ["desktop", "mobile"]) $("#" + key).setAttribute("aria-pressed", String(device === key));
    $("#hint").textContent = settings.hidden.includes(panels[current][4])
      ? "此栏目已隐藏，预览显示首页。"
      : "预览随输入更新。保存只写入本机，发布后才会更新网站。";
  }

  frame.addEventListener("load", () => {
    const page = frame.contentDocument;
    if (!page || !page.querySelector("main")) return;
    page.addEventListener("click", event => {
      if (event.target.closest("#lang-toggle")) {
        previewLanguage = page.documentElement.lang === "en" ? "en" : "zh";
        for (const key of ["zh", "en"]) $("#" + key).setAttribute("aria-pressed", String(key === previewLanguage));
      }
      if (event.target.closest("#style-toggle")) previewStyle = page.documentElement.dataset.style;
    });
    if (["experience", "education", "socialLinks"].includes(current)) {
      const selector = current === "socialLinks" ? ".social-links" : ".profile-history";
      page.querySelector(selector)?.scrollIntoView({ block: "nearest" });
    }
  });

  let previewTrigger;
  function expand(active) {
    if (active === document.body.classList.contains("expanded")) return;
    if (active) previewTrigger = document.activeElement;
    document.body.classList.toggle("expanded", active);
    $("#fields").inert = active || !!operation;
    $("#sidebar").inert = active;
    $(".top").inert = active;
    sizePreview();
    if (active) $("#close").focus();
    else previewTrigger?.focus();
  }

  function releaseUpload(upload) {
    URL.revokeObjectURL(upload.url);
  }

  function closeFiles() {
    deletions.length = 0;
    for (const upload of uploads.values()) releaseUpload(upload);
    uploads.clear();
  }

  function attachmentKeys(data) {
    return new Set([data.profile.avatar, ...data.resources.map(item => item.file),
      ...data.publications.map(paper => paper.pdf),
      ...data.teaching.flatMap(school => school.courses.map(course => course.syllabus))]);
  }

  const saveLimit = 160 * 1024 * 1024;

  function openLibraryTools() {
    showLibraryTools({
      data: draft, saved, nameOf: resourceName,
      async readFile(item) {
        const file = uploads.get(item.file)?.file;
        if (file) return new Uint8Array(await file.arrayBuffer());
        const url = localFileURL(item.file);
        if (!url) throw Error("无法读取这份本机附件。");
        const response = await fetch(url, { redirect: "error" });
        if (!response.ok) throw Error("无法读取这份本机附件。");
        return new Uint8Array(await response.arrayBuffer());
      },
      async check(id) {
        const form = new FormData();
        form.set("revision", revision);
        form.set("id", id);
        const result = await postEditor("/api/check-link", form);
        if (!result.ok) throw Error(messages[result.error] || "检查失败，请稍后重试。");
        return result.result;
      },
      reveal(item) {
        selectResourceFilter("all");
        const path = "resources." + draft.resources.indexOf(item);
        renderPanel([path]);
        const header = $(`[data-entry="${path}"] > summary`);
        header?.focus({ preventScroll: true });
        header?.scrollIntoView({ block: "start" });
      },
      importRows({ resources, files, resourceCategories, resourceTags }) {
        const total = [...uploads.values(), ...files.values()].reduce((n, entry) => n + (entry.file || entry).size, 0);
        if (total > saveLimit) throw Error("请先保存待上传的附件，再导入资料。");
        const keys = new Map([...files].map(([key, file]) => [key, stageUpload(file)]));
        for (const item of resources) if (item.file) item.file = keys.get(item.file);
        draft.resourceCategories = resourceCategories;
        draft.resourceTags = resourceTags;
        draft.resources.unshift(...resources);
        selectResourceFilter("draft");
        renderResources(new Set());
        notice(`已导入 ${resources.length} 份草稿。确认后点「保存到本机」，也可撤销修改。`);
      }
    });
  }

  function stageUpload(file, avatar = false) {
    const key = "upload:" + crypto.randomUUID();
    const url = URL.createObjectURL(avatar ? file : new Blob([file], { type: "application/octet-stream" }));
    uploads.set(key, { file, url });
    return key;
  }

  function attachResource(record, file) {
    const prior = uploads.get(record.file);
    const key = stageUpload(file);
    const upload = uploads.get(key);
    const original = saved.resources.find(row => row.id === record.id);
    if (original?.file) upload.originalVersion = versionLabel(original);
    // Keep the original saved path through multiple replacements before saving.
    if (prior?.previous) upload.previous = prior.previous;
    else if (record.file?.startsWith("assets/")) upload.previous = record.file;
    if (!title(record.title).trim() || (prior?.autoTitle && prior.autoTitle === record.title?.zh)) {
      upload.autoTitle = file.name.replace(/\.[^.]+$/, "").trim() || file.name;
      record.title = { ...record.title, zh: upload.autoTitle };
    }
    record.file = key;
    record.filename = file.name;
    record.bytes = file.size;
  }

  function selectFiles(input, selection = input.files) {
    const files = Array.from(selection);
    const path = input.name;
    if (!files.length) return;
    input.value = "";
    const previous = get(path);
    const resource = path.endsWith(".file");
    if (files.length > 1 && (!resource || previous)) return error("更换文件时请只选一个文件。要批量上传，请先添加资源。");
    // Validate the full selection before modifying the first row or creating any URLs.
    const oversized = files.find(file => file.size > 50 * 1024 * 1024);
    if (oversized) return error(`「${oversized.name}」超过 50 MB，请缩小后重新选择。`);
    let total = files.reduce((sum, file) => sum + file.size, 0);
    const active = attachmentKeys(draft);
    for (const [key, upload] of uploads) {
      if (key !== previous && key.startsWith("upload:") && active.has(key)) total += upload.file.size;
    }
    if (total > saveLimit) return error("本次选择与待保存的附件合计超过 160 MB，请分批添加并保存。");
    const [file] = files;
    const avatar = path === "profile.avatar";
    if (avatar && !/\.(png|jpe?g|gif|webp)$/i.test(file.name)) return error("头像请使用 PNG、JPG、WebP 或 GIF 图片。");
    if (path.endsWith(".pdf") && !/\.pdf$/i.test(file.name)) return error("论文附件请使用 PDF 文件。");
    let open = openEntries();
    if (resource) {
      const index = Number(path.split(".")[1]);
      const record = draft.resources[index];
      attachResource(record, file);
      if (files.length > 1) {
        const extra = files.slice(1).map(next => {
          const row = newItem("resources");
          row.category = record.category || "other";
          if (record.status) row.status = record.status;
          if (record.tags?.length) row.tags = [...record.tags];
          attachResource(row, next);
          return row;
        });
        draft.resources.splice(index + 1, 0, ...extra);
        open = open.map(name => {
          const i = Number(name.split(".")[1]);
          return i > index ? "resources." + (i + extra.length) : name;
        });
        notice(`已添加 ${files.length} 个文件。可逐项编辑后保存到本机。`);
      }
    } else set(path, stageUpload(file, avatar));
    renderPanel(open);
    changed();
  }

  // Handle a drop on the same control as a normal file selection. A stray
  // drop on the surrounding form must not navigate away from unsaved changes.
  for (const type of ["dragover", "dragleave", "drop"]) {
    $("#fields").addEventListener(type, event => {
      const zone = event.target.closest(".file-drop");
      if (type === "dragleave") return zone?.classList.remove("dragging");
      if (current !== "resources" || !event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      if (!zone || operation) return;
      event.dataTransfer.dropEffect = "copy";
      zone.classList.toggle("dragging", type === "dragover");
      if (type !== "drop") return;
      selectFiles(zone.querySelector("input"), event.dataTransfer.files);
    });
  }

  $("#fields").addEventListener("submit", event => event.preventDefault());
  $("#fields").addEventListener("input", event => {
    let input = event.target;
    if (input.hasAttribute("data-version-bump")) {
      const row = input.closest("[data-entry]");
      const previous = uploads.get(get(row.dataset.entry).file).originalVersion;
      const field = row.querySelector('[name$=".version"]');
      const upgrade = input.checked;
      field.value = upgrade ? nextVersion(previous) : previous;
      row.querySelector(".resource-versions").open = true;
      input = field;
      if (upgrade && !field.value) field.focus();
    }
    if (input.hasAttribute("data-present")) {
      const ongoing = input.checked;
      input = input.closest(".history-end").querySelector('input[type="text"]');
      // Keep the previous date only in the form so toggling back can restore it.
      if (ongoing) input.dataset.previous = input.value;
      input.disabled = ongoing;
      input.value = ongoing ? "" : input.dataset.previous || "";
      if (!ongoing) input.focus();
    }
    if (!input.name || input.type === "file") return;
    const path = input.name;
    const text = input.value;
    if (path.startsWith("resources.") && path.endsWith(".status")) {
      const entry = input.closest("[data-entry]");
      const item = get(entry.dataset.entry);
      assignStatus(item, text);
      if (resourceFilter !== "all" || resourceQuery) selectResourceFilter(text);
      renderResources(expandedResources());
      document.getElementsByName(path)[0]?.focus({ preventScroll: true });
      return;
    }
    if (path.startsWith("resourceCategories.") && path.endsWith(".icon")) {
      const category = get(path.slice(0, -5));
      if (text.trim()) category.icon = text.trim();
      else delete category.icon;
    } else if (path.endsWith(".end") && isPresent(text)) {
      set(path, "");
    } else if (path.startsWith("profile.settings.hidden.")) {
      const page = path.split(".").at(-1);
      const hidden = new Set(draft.profile.settings.hidden);
      if (input.checked) hidden.delete(page);
      else hidden.add(page);
      draft.profile.settings.hidden = [...hidden];
    } else if (input.type === "checkbox") {
      set(path, input.checked);
    } else if (input.dataset.split) {
      const separator = input.dataset.split === "lines" ? /\r?\n/ : /\n\s*\n/;
      set(path, text.split(separator).map(line => line.trim()).filter(Boolean));
    } else {
      set(path, input.type === "number" && text ? Number(text) : text);
    }
    if (path === "profile.settings.language") previewLanguage = text;
    if (input.closest(".resource-link")) showLinkTarget(input);
    if (path.endsWith(".en")) previewLanguage = "en";
    if (path.endsWith(".zh")) previewLanguage = "zh";
    const entry = input.closest("[data-entry]");
    if (entry) {
      const name = entry.dataset.entry;
      if (path.endsWith(".version")) {
        const bump = entry.querySelector("[data-version-bump]");
        if (bump) bump.checked = text.trim() !== uploads.get(get(name).file).originalVersion;
      }
      const label = entry.querySelector(".category-summary, .resource-summary") || entry.querySelector("summary");
      label.innerHTML = summary(name.split(".").at(-2), get(name));
      if (current === "resources" && path.endsWith(".pinned")) {
        const pin = entry.querySelector("[data-pin]");
        pin.title = input.checked ? "取消置顶" : "置顶";
        pin.setAttribute("aria-pressed", String(input.checked));
        const control = document.activeElement === input ? input : pin;
        $("#admin-resource-order").onchange();
        control.focus({ preventScroll: true });
        control.scrollIntoView({ block: "nearest" });
      }
    }
    changed();
  });

  $("#fields").addEventListener("change", event => {
    if (event.target.type === "file") selectFiles(event.target);
  });
  $("#fields").addEventListener("toggle", event => {
    if (!event.target.dataset.entry || (current !== "newsItems" && current !== "resources")) return;
    if (!event.target.open) closeFilePreview(event.target);
    if (event.target.open) {
      if (current === "resources") previewUpload(event.target);
      for (const other of document.querySelectorAll(".entry[open]")) {
        if (other !== event.target && (current === "newsItems" ||
          get(event.target.dataset.entry)?.kind === "text" || get(other.dataset.entry)?.kind === "text")) other.open = false;
      }
    }
    showPreview();
  }, true);

  function startBlank() {
    if (!confirm("将清空草稿中的个人资料、链接、经历和全部栏目内容。网站设置、分类与标签会保留。未保存的内容会丢失，保存前可撤销到上次保存的版本。继续吗？")) return;
    acknowledge();
    draft.profile = { name: pair(), company: pair(), position: pair(), office: pair(), email: "",
      avatar: "assets/avatar.svg", bio: { zh: [], en: [] }, updated: today().slice(0, 7),
      settings: draft.profile.settings };
    for (const key of Object.keys(draft)) if (Array.isArray(draft[key])) draft[key] = [];
    for (const key of Object.keys(draft.socialLinks)) draft.socialLinks[key] = "";
    closeFiles();
    showPanel("profile", true);
    changed();
    $('[name="profile.name.zh"]').focus();
  }

  $("#fields").addEventListener("click", event => {
    const target = event.target.closest("button");
    if (!target || operation) return;
    const { add, remove, move, by, clear } = target.dataset;
    if (target.hasAttribute("data-library-tools")) return openLibraryTools();
    if (target.dataset.resourceFilter) {
      resourceFilter = target.dataset.resourceFilter;
      renderPanel(openEntries());
      $(`[data-resource-filter="${resourceFilter}"]`).focus({ preventScroll: true });
      return;
    }
    if (target.hasAttribute("data-duplicate-resource")) return duplicateResource(get(target.closest("[data-entry]").dataset.entry));
    if (target.hasAttribute("data-restore-resource")) return restoreResources([get(target.closest("[data-entry]").dataset.entry)]);
    if (target.hasAttribute("data-purge-resource")) return purgeResource(get(target.closest("[data-entry]").dataset.entry));
    if (target.hasAttribute("data-pin")) {
      event.preventDefault();
      target.closest(".entry").querySelector('[name$=".pinned"]').click();
      return;
    }
    if (move && current === "resources") {
      event.preventDefault();
      const row = target.closest(".entry");
      return moveResource(row, by === "1" ? row.nextElementSibling : row.previousElementSibling, by);
    }
    if (target.hasAttribute("data-version-history")) return openVersions(get(target.closest("[data-entry]").dataset.entry));
    if (target.matches("[data-copy-resource], [data-share]")) {
      const item = get(target.closest("[data-entry]").dataset.entry);
      const site = draft.profile.settings.siteUrl || $('meta[name="share-site"]')?.content;
      const base = site ? resourceTypes.webURL(site) : new URL("/preview/", location.origin);
      if (!base || base.search || base.hash) return error("请先在网站设置中检查公开网址。");
      if (!base.pathname.endsWith("/")) base.pathname += "/";
      const options = {
        item, language: "zh", url: new URL(resourceIds.path(item.id), base).href,
        title: title(item.title) || item.filename || item.file?.split("/").pop() || "未命名资源",
        summary: title(item.description) || title(item.text).slice(0, 96) || item.url || "",
        hint: site ? "保存并发布后，访客即可通过此链接查看最新内容。" : ""
      };
      if (target.hasAttribute("data-share")) return resourceShare.open(options);
      return resourceShare.copy(target, options);
    }
    if (target.hasAttribute("data-pdf-preview")) {
      const item = get(target.closest("[data-entry]").dataset.entry);
      const link = target.parentElement.querySelector("a[download]");
      if (typeof pdfReader === "undefined") return error("暂时无法预览 PDF，请下载原文件后查看。");
      return pdfReader.open({
        url: link.href, filename: link.download, title: title(item.title) || link.download,
        language: "zh"
      });
    }
    for (const action of ["move", "tags", "delete", "restore"]) {
      if (target.hasAttribute("data-batch-" + action)) return openBatch(action);
    }
    if (target.hasAttribute("data-undo-delete")) return undoDelete();
    if (target.hasAttribute("data-tags")) return showPanel("resourceTags");
    if (target.dataset.mergeTag || target.dataset.deleteTag) {
      return changeTag(target.dataset.mergeTag || target.dataset.deleteTag, !!target.dataset.mergeTag);
    }
    const mergeCategory = target.hasAttribute("data-merge-category");
    if (mergeCategory || target.hasAttribute("data-delete-category") || remove?.startsWith("resourceCategories.")) {
      const select = target.closest(".category-field")?.querySelector("select");
      const selected = target.dataset.mergeCategory || select?.value || remove?.slice("resourceCategories.".length);
      return openCategoryRemoval(draft.resourceCategories, selected, { draft }, (key, destination) => {
        removeDraftCategory(key, destination);
        renderPanel(openEntries());
        changed();
      }, mergeCategory);
    }
    if (target.hasAttribute("data-add-category")) {
      const select = target.closest(".category-field").querySelector("select");
      return openCategoryDialog(draft.resourceCategories, (key, label) => {
        draft.resourceCategories = { [key]: label, ...draft.resourceCategories };
        for (const menu of document.querySelectorAll(".category-field select")) {
          menu.add(new Option(categoryDisplayName(label, "zh"), key), 0);
        }
        select.value = key;
        select.dispatchEvent(new Event("input", { bubbles: true }));
        select.focus();
      });
    }
    if (target.hasAttribute("data-write-new")) return writeResource();
    if (target.hasAttribute("data-add-link")) return moveOrEdit("add", "resources", 0, "link");
    if (target.hasAttribute("data-copy-link")) return copyResourceLink(target);
    if (target.hasAttribute("data-write-edit")) return writeResource(get(target.dataset.writeEdit));
    if (target.hasAttribute("data-categories")) return showPanel("resourceCategories");
    if (add) return moveOrEdit("add", add);
    if (remove) return moveOrEdit("remove", remove);
    if (move) return moveOrEdit("move", move, Number(by));
    if (target.id === "keep-example") return acknowledge();
    if (target.id === "blank" || target.id === "start-blank") return startBlank();
    if (target.id === "restore-example") return restoreExample();
    if (clear) {
      set(clear, clear === "profile.avatar" ? "assets/avatar.svg" : "");
      renderPanel(openEntries());
      changed();
    }
  });
  $("#panels").addEventListener("click", event => {
    const key = event.target.closest("[data-panel]")?.dataset.panel;
    if (key && !operation) showPanel(key);
  });
  $("#menu").onclick = () => menu(!$("#sidebar").classList.contains("open"));
  $("#shade").onclick = () => menu(false);
  $("#site-actions").addEventListener("click", event => {
    if (event.target.closest("button,a")) $("#site-actions").hidePopover();
  });
  $("#expand").onclick = $("#showPreview").onclick = () => expand(true);
  $("#close").onclick = () => expand(false);
  for (const lang of ["en", "zh"]) $("#" + lang).onclick = () => { previewLanguage = lang; showPreview(); };
  for (const mode of ["desktop", "mobile"]) $("#" + mode).onclick = () => {
    device = mode;
    sizePreview();
    showPreview();
  };
  new ResizeObserver(sizePreview).observe(stage);
  window.addEventListener("keydown", event => {
    if ($("dialog[open]")) return;
    if (event.key === "Escape") {
      menu(false);
      expand(false);
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      if (!document.body.classList.contains("expanded")) $("#save").click();
    }
  });
  window.addEventListener("beforeunload", event => {
    if (!dirty && !operation) return;
    event.preventDefault();
    event.returnValue = "";
  });
  $("#discard").onclick = () => {
    if (!dirty || !confirm("撤销所有未保存的修改，回到上次保存的内容？")) return;
    closeFiles();
    draft = structuredClone(saved);
    for (const visit of visits) { visit.open = []; visit.more = []; visit.y = 0; }
    error("");
    updateStatus("已撤销修改");
    showPanel(current, true);
  };

  // Point to the offending row even if a different panel is currently open.
  function validate(data) {
    function invalid(path, message) {
      const [root, key] = path.split(".");
      const panel = root === "profile" && ["bio", "settings"].includes(key) ? key : root;
      if (panel === "resources") selectResourceFilter(inTrash(draft.resources[key]) ? "trashed" : "all");
      showPanel(panel);
      if (panel === "resources") renderPanel(openEntries());
      const input = document.getElementsByName(path)[0] || document.getElementsByName(path + ".zh")[0]
        || (panel === "resources" && $(`[data-entry="resources.${key}"] [data-write-edit]`));
      if (input) {
        for (let parent = input.closest("details"); parent; parent = parent.parentElement.closest("details")) parent.open = true;
        input.focus();
        input.scrollIntoView({ block: "center" });
      }
      error(message);
      return false;
    }
    const any = value => [value?.en, value?.zh].some(s => (Array.isArray(s) ? s.join("") : s || "").trim());
    const web = value => /^https?:\/\//i.test(value) && URL.canParse(value);
    if (!any(data.profile.name)) return invalid("profile.name", "请至少填写一种语言的姓名。");
    if (data.profile.settings.siteUrl) {
      const base = resourceTypes.webURL(data.profile.settings.siteUrl);
      if (!base || base.search || base.hash) return invalid("profile.settings.siteUrl",
        "请填写完整的 http:// 或 https:// 主页网址，不含查询参数和 #。");
    }
    if (data.profile.email && !/^[^\s@]+@[^\s@]+$/.test(data.profile.email)) return invalid("profile.email", "请检查电子邮箱。");
    for (const [key, url] of Object.entries(data.socialLinks)) {
      if (url && !web(url)) return invalid(`socialLinks.${key}`, "请填写以 https:// 或 http:// 开头的个人网址。");
    }
    for (const name of ["education", "experience"]) {
      for (const [i, item] of data[name].entries()) {
        const role = name === "education" ? "degree" : "position";
        if (!any(item.institution)) return invalid(`${name}.${i}.institution`, "请填写学校或单位名称。");
        if (!any(item[role])) return invalid(`${name}.${i}.${role}`, "请填写学位或职位。");
      }
    }
    for (const [i, post] of data.newsItems.entries()) {
      const row = `newsItems.${i}`;
      if (!post.date) return invalid(row + ".date", "请填写文章日期。");
      if (!any(post.title)) return invalid(row + ".title", "请填写文章标题。");
      if (!any(post.body)) return invalid(row + ".body", "请填写正文。");
      if (post.url && !web(post.url) && !/^#[a-z]+$/.test(post.url)) return invalid(row + ".url", "请填写完整网址或站内栏目链接。");
    }
    for (const [i, paper] of data.publications.entries()) {
      const row = `publications.${i}`;
      if (!/^\d{4}$/.test(paper.year)) return invalid(row + ".year", "请填写四位年份。");
      if (!any(paper.title)) return invalid(row + ".title", "请填写论文标题。");
      if (!any(paper.authors)) return invalid(row + ".authors", "请填写至少一位作者。");
    }
    for (const [i, school] of data.teaching.entries()) {
      if (!any(school.university)) return invalid(`teaching.${i}.university`, "请填写学校名称。");
      for (const [j, course] of school.courses.entries()) {
        if (!any(course.title)) return invalid(`teaching.${i}.courses.${j}.title`, "请填写课程名称。");
      }
    }
    for (const [i, group] of data.studentGroups.entries()) {
      if (!any(group.title)) return invalid(`studentGroups.${i}.title`, "请填写学生分组名称。");
      for (const [j, student] of group.students.entries()) {
        if (!any(student.name)) return invalid(`studentGroups.${i}.students.${j}.name`, "请填写学生姓名。");
      }
    }
    for (const [key, name] of Object.entries(data.resourceCategories)) {
      if (!any(name)) return invalid(`resourceCategories.${key}`, "请填写分类名称。");
    }
    const seenTags = new Map();
    for (const [key, label] of Object.entries(data.resourceTags)) {
      const names = resourceTagNames(label);
      if (!names.length) return invalid("resourceTags." + key, "请填写标签名称。");
      for (const name of names) {
        if (seenTags.has(name) && seenTags.get(name) !== key) {
          return invalid("resourceTags." + key, "已有同名标签，请修改名称或合并标签。");
        }
        seenTags.set(name, key);
      }
    }
    for (const [i, resource] of data.resources.entries()) {
      if (resource.version !== undefined && (resource.version.length > 48 ||
          /[\p{Cc}\u2028\u2029]/u.test(resource.version))) {
        return invalid(`resources.${i}.version`, messages.invalid_version);
      }
      if (resource.versionNote?.length > 2000) return invalid(`resources.${i}.versionNote`, "更新说明最多 2000 个字符。");
      if (resource.publishedOn) {
        const day = Date.parse(resource.publishedOn);
        if (resource.publishedOn.startsWith("0000") || !Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== resource.publishedOn) {
          return invalid(`resources.${i}.publishedOn`, messages.invalid_date);
        }
      }
      if (resource.kind === "link") {
        resource.url = resource.url?.trim() || "";
        if ((isPublished(resource) || resource.url) && !resourceTypes.webURL(resource.url)) {
          return invalid(`resources.${i}.url`, "请填写有效的 http:// 或 https:// 网址。");
        }
        if ((isPublished(resource) || !resource.url) && !any(resource.title)) {
          return invalid(`resources.${i}.title`, "请至少填写一种语言的链接标题。");
        }
        continue;
      }
      if (resource.kind === "text") {
        if (isPublished(resource) ? !any(resource.title) || !any(resource.text) : !any(resource.title) && !any(resource.text)) {
          return invalid(`resources.${i}.title`, "请打开文字编辑器，补充标题和正文后发布，或保留为草稿。");
        }
        continue;
      }
      if (!resource.file) return invalid(`resources.${i}.file`, "请选择资源文件。");
      if (!any(resource.title)) {
        const name = resource.filename || resource.file.split("/").pop();
        resource.title = { zh: name, en: name };
      }
    }
    return true;
  }

  const messages = {
    invalid_version: "请填写不超过 48 个字符的版本号，并将更新说明控制在 2000 个字符内。",
    invalid_date: "请填写有效的发布日期，或留空沿用创建日期。",
    missing_history: "未找到这个历史版本，请刷新后再试。",
    history_unavailable: "无法读取历史记录或附件，请检查本机版本备份是否完整。",
    conflict: "项目已被其他窗口更新。请先复制当前修改，再刷新本页并重新填写，避免覆盖新版本。",
    invalid_data: "资料未通过检查，请核对日期、姓名和条目内容。",
    invalid_url: "请检查填写的网址。外链需以 http:// 或 https:// 开头，站内文件请用相对路径。",
    invalid_form: "提交内容不完整，请检查填写的资料。",
    missing_file: "缺少附件，请重新选择文件。",
    example_unavailable: "找不到完整的示例资料，请检查 tools/example 文件夹。当前资料没有改变。",
    missing_asset: "导出失败。请检查头像、论文、课程和资源的本机文件是否都在 assets 文件夹内，且链接正确。",
    export_failed: "导出失败，请检查网站文件和可用磁盘空间。",
    invalid_file: "附件格式有误，请检查头像或论文文件。",
    too_large: "单个文件最大 50 MB，每次保存的内容合计不能超过 160 MB。请分批保存。",
    forbidden: "本机编辑器可能已重启。请先复制草稿，再刷新页面。",
    write_failed: "保存失败，请检查项目文件的格式、写入权限和磁盘空间。",
    offline: "无法连接本机服务。请确认启动编辑的终端仍在运行。"
  };

  function writeResource(item) {
    const categories = { ...draft.resourceCategories };
    openTextWriter({
      item,
      defaultStatus: resourceFilter === "draft" ? "draft" : "published",
      categories,
      tags: structuredClone(draft.resourceTags),
      removal: {
        saved, draft,
        async onRemove(key, destination) {
          if (Object.hasOwn(saved.resourceCategories, key)) {
            const result = await postSave(categoryRemovalForm(saved, key, revision, destination));
            if (!result.ok) throw Error(messages[result.error] || messages.write_failed);
            saved.resourceCategories = result.data.resourceCategories;
            syncSavedResources(result.data.resources);
          }
          removeDraftCategory(key, destination);
          renderPanel(openEntries());
          changed();
        }
      },
      project: setupKey,
      onDraft: existing => notice(existing
        ? "草稿已暂存在此浏览器。展开该资源，点「编辑纯文本」继续写。"
        : "草稿已暂存在此浏览器。点「添加资源 → 写纯文本」继续写。"),
      onSave: async (entry, lang, newCategory, selectedTags) => {
        // Commit only this text and the labels it needs. Leave other edits in the draft.
        const original = draft.resources.find(row => row.id === entry.id);
        const record = { ...entry };
        for (const key of ["version", "publishedOn", "versionNote", "historyPublic"]) {
          if (original?.[key] !== undefined && !Object.hasOwn(record, key)) record[key] = original[key];
        }
        const merge = (rows, next) => rows.some(row => row.id === next.id)
          ? rows.map(row => row.id === next.id ? next : row) : [next, ...rows];
        const data = { ...saved, resources: merge(saved.resources, record) };
        const changed = ["resources"];
        const addedTags = Object.entries(selectedTags).filter(([id]) => !Object.hasOwn(saved.resourceTags, id));
        if (addedTags.length) {
          data.resourceTags = { ...saved.resourceTags, ...Object.fromEntries(addedTags) };
          changed.push("resourceTags");
        }
        const key = entry.category;
        if (!Object.hasOwn(saved.resourceCategories, key)) {
          const label = newCategory || categories[key];
          if (!label?.zh?.trim() && !label?.en?.trim()) throw Error("请先填写分类名称，或选择其他分类。");
          data.resourceCategories = { [key]: label, ...saved.resourceCategories };
          changed.push("resourceCategories");
        }
        const payload = new FormData();
        payload.set("revision", revision);
        payload.set("changed", JSON.stringify(changed));
        payload.set("data", JSON.stringify(data));
        const result = await postSave(payload);
        if (!result.ok) throw Error(messages[result.error] || messages.write_failed);
        syncSavedResources(result.data.resources);
        saved.resourceCategories = result.data.resourceCategories;
        saved.resourceTags = result.data.resourceTags;
        for (const [id, label] of addedTags) draft.resourceTags[id] ??= { ...label };
        if (!Object.hasOwn(draft.resourceCategories, key)) {
          categories[key] = structuredClone(saved.resourceCategories[key]);
          draft.resourceCategories = { [key]: categories[key], ...draft.resourceCategories };
        }
        draft.resources = merge(draft.resources, structuredClone(saved.resources.find(row => row.id === entry.id)));
        previewLanguage = lang;
        const index = draft.resources.findIndex(row => row.id === entry.id);
        if (!item || resourceFilter !== "all" || resourceQuery) selectResourceFilter(isPublished(entry) ? "all" : statusOf(entry));
        renderPanel(["resources." + index]);
        updateStatus();
        showPreview();
      }
    });
  }

  // A writer save or category move may timestamp several saved rows. Update
  // their server fields without committing drafts or undoing staged deletions.
  function syncSavedResources(rows) {
    const before = new Map(saved.resources.map(row => [row.id, row]));
    const after = new Map(rows.map(row => [row.id, row]));
    saved.resources = rows;
    function sync(row) {
      const original = before.get(row.id);
      const next = after.get(row.id);
      if (!original || !next) return row;
      const result = structuredClone(next);
      for (const key of new Set([...Object.keys(original), ...Object.keys(row)])) {
        if (JSON.stringify(row[key]) === JSON.stringify(original[key])) continue;
        if (Object.hasOwn(row, key)) result[key] = row[key];
        else delete result[key];
      }
      return result;
    }
    draft.resources = draft.resources.map(sync);
  }

  async function save() {
    if (!dirty || operation) return;
    const data = structuredClone(draft);
    if (!validate(data)) return;
    const changedKeys = Object.keys(data).filter(key => JSON.stringify(data[key]) !== JSON.stringify(saved[key]));
    const payload = new FormData();
    payload.set("revision", revision);
    payload.set("changed", JSON.stringify(changedKeys));
    payload.set("data", JSON.stringify(data));
    let size = 0;
    for (const key of attachmentKeys(data)) {
      const upload = uploads.get(key);
      if (!upload || key.startsWith("example:")) continue;
      size += upload.file.size;
      payload.set(key, upload.file);
      if (upload.previous) payload.set("replace:" + key, upload.previous);
    }
    if (size > saveLimit) return error(messages.too_large);
    const result = await postSave(payload);
    if (!result.ok) return error(messages[result.error] || messages.write_failed);
    applySavedData(result.data);
    return true;
  }

  function applySavedData(data) {
    Object.assign(saved, data);
    draft = structuredClone(saved);
    closeFiles();
    renderPanel(openEntries());
    showPreview();
    updateStatus();
  }

  async function postEditor(url, payload) {
    try {
      const response = await fetch(url, {
        method: "POST", headers: { "X-Editor-Token": token }, body: payload
      });
      return await response.json();
    } catch {
      return { ok: false, error: "offline" };
    }
  }

  async function postSave(payload, url = "/api/save") {
    operation = "正在保存…";
    error("");
    updateStatus();
    const result = await postEditor(url, payload);
    operation = "";
    if (result.ok) {
      revision = result.revision;
      localChanges = pendingPublication(revision, true);
      acknowledge();
    }
    updateStatus();
    return result;
  }

  async function restoreExample() {
    if (!confirm("将示例资料、网站设置和配套附件载入草稿？未保存的修改会丢失。保存前可撤销到上次保存的版本。")) return;
    operation = "正在载入示例…";
    error("");
    updateStatus();
    const staged = new Map();
    try {
      const response = await fetch("/api/example", { method: "POST", headers: { "X-Editor-Token": token } });
      const result = await response.json();
      if (!result.ok) return error(messages[result.error] || messages.example_unavailable);
      const data = result.data;
      data.resourceTags ??= {};
      data.profile.settings = { language: "en", theme: "light", hidden: [], ...data.profile.settings };
      for (const [key, encoded] of Object.entries(result.files)) {
        const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
        const file = new File([bytes], key.slice("example:".length), { type: "application/octet-stream" });
        staged.set(key, { file, url: URL.createObjectURL(file) });
      }
      closeFiles();
      for (const [key, value] of staged) uploads.set(key, value);
      draft = data;
      acknowledge();
      showPanel("profile", true);
    } catch (err) {
      for (const { url } of staged.values()) URL.revokeObjectURL(url);
      return error(err instanceof TypeError ? messages.offline : messages.example_unavailable);
    } finally {
      operation = "";
      updateStatus();
    }
    notice(dirty ? "已载入示例草稿。保存后才会替换本机资料。" : "当前资料已经是原始示例。");
  }

  async function downloadSite() {
    if (operation) return;
    if (dirty && (!confirm("有未保存的修改。先保存到本机，再导出网站？") || !await save())) return;
    operation = "正在导出…";
    error("");
    updateStatus();
    try {
      const form = new FormData();
      form.set("revision", revision);
      form.set("data", JSON.stringify(saved));
      const response = await fetch("/api/export", {
        method: "POST", headers: { "X-Editor-Token": token }, body: form
      });
      if (!response.ok) {
        const result = await response.json();
        if (result.error === "too_large") return error("导出包过大。请减少附件，确保总大小小于 4 GiB，文件数少于 65,535。");
        return error(result.error === "write_failed" ? messages.export_failed : messages[result.error] || messages.export_failed);
      }
      const link = document.createElement("a");
      link.download = "homepage-site.zip";
      link.href = URL.createObjectURL(await response.blob());
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      notice("已生成 homepage-site.zip。解压后可上传到 GitHub Pages，网站尚未发布。");
    } catch (err) {
      error(err instanceof TypeError ? messages.offline : messages.export_failed);
    } finally {
      operation = "";
      updateStatus();
    }
  }

  $("#export").onclick = downloadSite;
  $("#save").onclick = save;

  const github = $("#github");
  const secret = $("#github-token");
  let publishAfterConnect = false;
  const repository = $("#github-repository");
  let target = {};
  let confirmedHead;
  const grantUrl = $("#github-grant").href;
  function updateGrant() {
    const name = repository.value.trim().replace(/^https:\/\/github\.com\//i, "")
      .replace(/\/$/, "").replace(/\.git$/i, "");
    const grant = new URL(grantUrl);
    const valid = /^[a-z\d-]+\/[a-z\d_.-]+$/i.test(name);
    if (valid) grant.searchParams.set("target_name", name.split("/")[0]);
    $("#github-selection").textContent = valid ? name : "你的主页仓库";
    $("#github-grant").href = grant.href;
  }
  repository.oninput = updateGrant;
  const githubMessages = {
    invalid_repository: "请输入“用户名/仓库名”，或粘贴 https://github.com/ 开头的仓库首页网址。",
    github_public: "请选择一个已启用、未归档的公开主页仓库。",
    github_format: "此发布工具支持 GitHub 默认的 SHA-1 仓库。请检查目标仓库的哈希算法。",
    target_changed: "仓库或默认分支已变化，已停止发布。请在发布设置中核对目标并重新连接。",
    disconnect_first: "切换仓库前，请先在 GitHub 发布设置中断开原来的连接。",
    github_token: "请粘贴以 github_pat_ 开头的细粒度令牌。",
    github_auth: "令牌无效或已过期。请重新连接 GitHub。",
    github_permission: "GitHub 拒绝访问。请核对个人主页仓库和 Contents 读写权限。",
    github_limit: "GitHub 暂时限制了访问频率，请稍后重试。",
    github_network: "未能确认 GitHub 的响应。请检查网络后重试，重复发布相同内容不会创建新提交。",
    github_response: "未能确认 GitHub 是否已更新。请查看仓库和部署记录后重试。",
    keychain_error: "无法使用 Mac 钥匙串。可以取消勾选，改为只在本次编辑期间连接。",
    remote_changed: "GitHub 上有其他修改，已停止发布。请先核对并合并线上修改，避免覆盖。",
    incomplete_tree: "无法取得完整的线上文件清单，已停止发布。",
    publish_state: "本机发布记录无法读取，已停止发布。请检查 .homepage-publish.json。",
    publish_state_write: "本机发布记录未能保存。请检查文件夹写入权限和 GitHub 仓库状态后重试。",
    publish_busy: "另一个窗口正在操作 GitHub，请稍后重试。",
    missing_asset: "找不到需要公开的附件，请检查头像、论文和资源文件。",
    not_found: "请重新启动本机编辑器，再打开管理后台。"
  };
  function githubView(title, message, setup = false, connected = false) {
    $("#github-title").textContent = title;
    $("#github-message").textContent = message;
    $("#github-setup").hidden = $("#github-connect").hidden = !setup;
    $("#github-forget").hidden = !connected;
    $("#github-target").hidden = $("#github-runs").hidden = setup || !target.repository;
    $("#github-conflicts").hidden = $("#github-replace").hidden = true;
    if (target.repository) {
      const repo = "https://github.com/" + target.repository;
      $("#github-link").href = repo;
      $("#github-name").textContent = target.repository;
      $("#github-branch").textContent = "公开仓库 · " + target.branch + " · 根目录";
      $("#github-runs").href = repo + (target.hasPages ? "/actions" : "/settings/pages");
      $("#github-runs").textContent = target.hasPages ? "查看部署记录" : "设置 GitHub Pages";
    }
    $("#github-error").hidden = true;
    $("#github-done").textContent = setup ? "取消" : "关闭";
    $("#github-connect").textContent = publishAfterConnect ? "连接并发布" : "连接 GitHub";
    if (!github.open) github.showModal();
    github.scrollTop = 0;
  }
  function storageHint() {
    $("#github-storage").textContent = $("#github-remember").checked
      ? "此项目下次可直接发布。令牌到期后需要重新连接。"
      : "令牌仅保留到本机编辑服务关闭。";
  }
  function setupGitHub() {
    const canRemember = target.canRemember;
    repository.value = target.repository || "";
    updateGrant();
    $("#remember-label").hidden = !canRemember;
    $("#github-remember").checked = !!canRemember;
    storageHint();
    githubView("连接 GitHub", publishAfterConnect
      ? "连接后会同步公开内容和附件。令牌只在这里填写，请勿发到聊天或写入网页。"
      : "只需为个人主页授权。令牌只在这里填写，请勿发到聊天或写入网页。", true);
  }
  async function callGitHub(action, head) {
    const form = new FormData();
    form.set("action", action);
    if (action === "publish") {
      form.set("repository", target.repository);
      form.set("branch", target.branch);
      if (head) form.set("confirmedHead", head);
      form.set("revision", revision);
      form.set("data", JSON.stringify(saved));
    }
    if (action === "connect") {
      form.set("repository", repository.value.trim());
      form.set("token", secret.value.trim());
      form.set("remember", $("#github-remember").checked ? "yes" : "no");
      secret.value = "";
    }
    const result = await fetch("/api/publish", {
      method: "POST", headers: { "X-Editor-Token": token }, body: form
    }).then(response => response.json()).catch(() => ({ error: "offline" }));
    if (!result.ok) throw new Error(result.error);
    return result;
  }
  async function publishSite(head) {
    operation = "正在发布…";
    updateStatus();
    githubView("正在发布", "正在核对公开文件并同步到 GitHub，请保持此窗口打开。");
    const result = await callGitHub("publish", head);
    target = result;
    if (result.needsConfirmation) {
      confirmedHead = result.head;
      const details = result.paths.length < result.count ? "以下仅列出前 " + result.paths.length + " 个。" : "";
      githubView("确认覆盖已有文件", "首次发布会替换此仓库的 " + result.count + " 个同名文件。" + details + "请核对仓库和分支。");
      $("#github-conflicts").replaceChildren(...result.paths.map(path => {
        const item = document.createElement("li");
        item.textContent = path;
        return item;
      }));
      $("#github-conflicts").hidden = $("#github-replace").hidden = false;
      $("#github-done").textContent = "取消";
      return;
    }
    localChanges = pendingPublication(revision, false);
    const change = result.changed ? "本次更新了 " + result.changed + " 个文件。" : "本机公开内容与 GitHub 一致。";
    const next = !result.hasPages ? "请在 Pages 设置中选择从 " + result.branch + " 分支的根目录部署。"
      : result.changed ? "GitHub Pages 完成部署后，正式主页就会更新。" : "无需重复提交。";
    githubView(result.changed ? "已提交至 GitHub" : "内容已是最新", change + next);
  }

  async function githubAction(action) {
    if (operation) return;
    menu(false);
    if (action === "publish") {
      if (dirty && (!confirm("先保存到本机，再将公开内容和附件发布到 GitHub？") || !await save())) return;
      publishAfterConnect = true;
    } else if (action === "status") publishAfterConnect = false;
    operation = action === "connect" ? "正在连接…" : "正在检查发布设置…";
    const controls = github.querySelectorAll("input, button");
    controls.forEach(el => { el.disabled = true; });
    $("#github-error").hidden = true;
    updateStatus();
    try {
      if (action === "replace") return await publishSite(confirmedHead);
      target = await callGitHub(action === "publish" ? "status" : action);
      if (action === "disconnect") {
        githubView("本机已断开连接", "此操作不会下线已发布的主页。下次可连接新的仓库。");
      } else if (target.mode === "none") {
        setupGitHub();
      } else if (publishAfterConnect) {
        await publishSite();
      } else {
        githubView("已连接 GitHub", target.mode === "keychain"
          ? "令牌已存入这台 Mac 的钥匙串。要切换仓库，请先断开连接。"
          : "仅本次编辑期间可直接发布。要切换仓库，请先断开连接。", false, true);
      }
    } catch (err) {
      const code = err.message;
      if (["connect_required", "github_auth", "github_permission", "github_token", "keychain_error"].includes(code)) {
        if (!github.open || $("#github-setup").hidden) setupGitHub();
        if (code === "keychain_error") {
          $("#github-remember").checked = false;
          storageHint();
        }
      } else if (action !== "connect" && action !== "disconnect") {
        githubView("发布未完成", "本机资料已保留。");
      }
      $("#github-error").textContent = githubMessages[code] || messages[code] || githubMessages.github_response;
      $("#github-error").hidden = false;
      $("#github-error").scrollIntoView({block:"nearest"});
    } finally {
      controls.forEach(el => { el.disabled = false; });
      operation = "";
      updateStatus();
    }
  }
  $("#publish").onclick = () => githubAction("publish");
  $("#publish-settings").onclick = () => githubAction("status");
  $("#github-remember").onchange = storageHint;
  $("#github-connect").onclick = () => githubAction("connect");
  $("#github-replace").onclick = () => githubAction("replace");
  $("#github-forget").onclick = () => githubAction("disconnect");
  $("#github-close").onclick = $("#github-done").onclick = () => github.close();
  github.oncancel = event => { if (operation) event.preventDefault(); };
  github.onclose = () => {
    secret.value = "";
    publishAfterConnect = false;
    confirmedHead = undefined;
    if (location.hash === "#github") history.replaceState(marker(), "", "#" + current);
  };
  function openPublishSettings() {
    if (location.hash === "#github" && !github.open) githubAction("status");
  }
  window.addEventListener("hashchange", openPublishSettings);
  function openResourceShortcut() {
    const link = location.hash === "#link";
    if ((!link && location.hash !== "#write") || operation || $("dialog[open]")) return;
    showPanel("resources", true);
    if (link) moveOrEdit("add", "resources", 0, "link");
    else writeResource();
  }
  window.addEventListener("hashchange", openResourceShortcut);
  async function start() {
    const response = await fetch("/preview/");
    if (!response.ok) throw Error("preview");
    // Use the actual template while keeping draft data out of the served site.
    previewHTML = (await response.text())
      .replace(/<script defer src="content(?:\/[^"]+)?\.js"><\/script>/g, "")
      .replace(/(src|href)="(?!#|\/)/g, '$1="/preview/')
      .replace("<head>", `<head><base href="${location.origin}/preview/">`);
    renderPanel();
    updateBack();
    updateStatus();
    $("#startup").hidden = true;
    $("#app").hidden = false;
    sizePreview();
    showPreview();
    openPublishSettings();
    if (shortcut) openResourceShortcut();
  }
  start().catch(() => {
    $("#startup").textContent = "管理页加载失败，请检查本机编辑器和项目文件，然后刷新页面。";
  });
})();
