// Both local entry points share one button. Each option keeps its original editor.
function resourceMenu(quick = false) {
  const zh = document.documentElement.lang === "zh-CN";
  const label = zh ? "添加资源" : "Add resource";
  const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  const write = icon("M13 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M17 3l4 4M10 14l-1 4 4-1L22 6l-4-4z")
    + (zh ? "写纯文本" : "Write text");
  return `<button type="button" class="${quick ? "edit-button" : "primary"}" popovertarget="resource-options">
      ${icon("M5 12h14M12 5v14")}${label}${icon("m6 9 6 6 6-6")}
    </button>
    <div id="resource-options" popover role="group" aria-label="${label}">
      ${quick ? `<a href="/admin/#write">${write}</a>` : `<button type="button" data-write-new>${write}</button>`}
      <button type="button" ${quick ? 'data-editor="resources"' : 'data-add="resources"'}>
        ${icon("M12 16V3m-6 6 6-6 6 6M3 16v5h18v-5")}${zh ? "上传文件" : "Upload file"}
      </button>
      <button type="button" ${quick ? 'data-editor="link"' : 'data-add-link'}>
        ${icon("M10 13a5 5 0 0 0 7 .6l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7-.6l-3 3a5 5 0 0 0 7 7l1.7-1.7")}${zh ? "添加外部链接" : "Add web link"}
      </button>
    </div>`;
}

function categoryName(label, lang) {
  return label[lang]?.trim() || label.zh?.trim() || label.en?.trim() || "";
}

function categoryDisplayName(label, lang) {
  return [label.icon?.trim(), categoryName(label, lang)].filter(Boolean).join(" ");
}

function categoryIconOptions() {
  const options = ["📁", "📚", "📝", "🎓", "🧮", "💻", "📊", "🔬", "⭐", "🔗", "📎", "✉️"];
  return '<datalist id="category-icons">' + options.map(icon => '<option value="' + icon + '"></option>').join("") + '</datalist>';
}

// Resource tags use stable IDs. Keywords remain a separate, free-form search field.
function resourceTagNames(label) {
  return [label.zh, label.en].filter(Boolean).map(name => name.trim().normalize("NFKC").trim().toLowerCase()).filter(Boolean);
}

function resourceTagPicker(host, catalog, initial, onChange) {
  const lang = document.documentElement.lang === "zh-CN" ? "zh" : "en";
  const t = (en, zh) => lang === "zh" ? zh : en;
  const label = t("Tags", "标签");
  host.classList.add("tag-picker");
  host.innerHTML = '<div class="tag-label"></div><div class="tag-selected" aria-live="polite"></div>' +
    '<div class="tag-input"><input type="text" autocomplete="off" maxlength="64" dir="auto">' +
    '<button type="button" class="tag-add"></button></div><div class="tag-suggestions"></div>';
  host.querySelector(".tag-label").textContent = label;
  const selected = host.querySelector(".tag-selected");
  const input = host.querySelector("input");
  input.setAttribute("aria-label", label);
  input.placeholder = t("Type a tag and press Enter", "输入标签后按回车");
  const suggestions = host.querySelector(".tag-suggestions");
  const add = host.querySelector(".tag-add");
  add.textContent = t("Add", "添加");
  let ids = [];
  const option = (key, active) => {
    const name = categoryName(catalog[key], lang);
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.tagKey = key;
    button.textContent = name + (active ? " ×" : "");
    button.setAttribute("aria-label", (active ? t("Remove tag ", "移除标签 ") : t("Add tag ", "添加标签 ")) + name);
    button.onclick = () => {
      input.value = "";
      update(active ? ids.filter(id => id !== key) : [...ids, key]);
      input.focus();
    };
    return button;
  };
  function suggest() {
    const query = resourceTagNames({ zh: input.value.replace(/^#+/, "") })[0] || "";
    add.disabled = !query;
    const matches = Object.keys(catalog).filter(key => !ids.includes(key) &&
      resourceTagNames(catalog[key]).some(name => name.includes(query)));
    suggestions.replaceChildren(...matches.slice(0, 6).map(key => option(key, false)));
  }
  function update(next, silent = false) {
    ids = [...new Set(next)].filter(key => Object.hasOwn(catalog, key));
    selected.replaceChildren(...ids.map(key => option(key, true)));
    suggest();
    if (!silent) onChange([...ids]);
  }
  function commit() {
    const name = input.value.trim().replace(/^#+/, "").trim();
    input.value = "";
    if (!name) return suggest();
    const normalized = resourceTagNames({ zh: name })[0];
    let key = Object.keys(catalog).find(id => resourceTagNames(catalog[id]).includes(normalized));
    if (!key) {
      key = "tag-" + crypto.randomUUID();
      catalog[key] = { [lang]: name };
    }
    update([...ids, key]);
  }
  input.oninput = suggest;
  input.onkeydown = event => {
    if (event.isComposing || event.key !== "Enter") return;
    event.preventDefault();
    commit();
  };
  add.onclick = () => { commit(); input.focus(); };
  host.addEventListener("focusout", event => {
    if (event.target === input && event.relatedTarget && !host.contains(event.relatedTarget) && input.value.trim()) commit();
  });
  update(initial || [], true);
  return {
    commit,
    ids: () => [...ids],
    labels: () => Object.fromEntries(ids.map(id => [id, catalog[id]])),
    reset(keys, pending = {}, text = "") {
      input.value = text;
      const restored = (keys || []).map(key => {
        if (!Object.hasOwn(catalog, key) && Object.hasOwn(pending, key)) {
          const names = resourceTagNames(pending[key]);
          const match = Object.keys(catalog).find(id => resourceTagNames(catalog[id]).some(name => names.includes(name)));
          if (match) return match;
          if (/^tag-[a-z0-9-]+$/.test(key)) catalog[key] = pending[key];
        }
        return key;
      });
      update(restored, true);
    },
    pendingText: () => input.value
  };
}

// Both local entry points can save changes. Remember only the exact revision
// awaiting publication, without storing any resource content in this flag.
function pendingPublication(revision, pending) {
  const key = "homepage.pendingRevision";
  if (!revision) return false;
  try {
    if (pending === true) localStorage.setItem(key, revision);
    if (pending === false && localStorage.getItem(key) === revision) localStorage.removeItem(key);
    return localStorage.getItem(key) === revision;
  } catch {
    return pending === true;
  }
}

// Shared by the management form, text writer and quick upload. The caller
// owns the draft and saves the new label together with its resource.
function openCategoryDialog(categories, onSelect) {
  const chinese = document.documentElement.lang === "zh-CN";
  const dialog = document.createElement("dialog");
  dialog.id = "category-dialog";
  dialog.className = "editor";
  dialog.setAttribute("aria-labelledby", "category-heading");
  const labels = { zh: chinese ? "中文名称" : "Chinese name", en: chinese ? "英文名称" : "English name" };
  const order = chinese ? ["zh", "en"] : ["en", "zh"];
  dialog.innerHTML = `
    <form autocomplete="off">
      <div>
        <h2 id="category-heading">${chinese ? "添加资源分类" : "Add resource category"}</h2>
        <p>${chinese ? "至少填写一种语言。另一种语言留空时会沿用已填名称。"
          : "Enter at least one name. A single name is used in both languages."}</p>
      </div>
      ${order.map(code => `<label>${labels[code]}<input name="${code}" dir="auto"></label>`).join("")}
      <label>${chinese ? "图标（选填）" : "Icon (optional)"}
        <input name="icon" list="category-icons" maxlength="24" placeholder="${chinese ? "选择或输入表情、符号" : "Choose or type an emoji or symbol"}">
      </label>
      ${document.getElementById("category-icons") ? "" : categoryIconOptions()}
      <p role="alert" hidden></p>
      <div class="editor-actions">
        <button type="button">${chinese ? "取消" : "Cancel"}</button>
        <button type="submit">${chinese ? "添加并选用" : "Add and select"}</button>
      </div>
    </form>`;
  const form = dialog.querySelector("form");
  const error = form.querySelector('[role="alert"]');
  form.querySelector("button").onclick = () => dialog.close();
  dialog.onkeydown = event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") event.preventDefault();
  };
  form.oninput = () => { error.hidden = true; };
  form.onsubmit = event => {
    event.preventDefault();
    const label = { zh: form.elements.zh.value.trim(), en: form.elements.en.value.trim() };
    if (form.elements.icon.value.trim()) label.icon = form.elements.icon.value.trim();
    // A single name is shown in both languages, so check both displayed names.
    const duplicate = order.find(code => {
      const name = categoryName(label, code).toLowerCase();
      return name && Object.values(categories).some(item => categoryName(item, code).toLowerCase() === name);
    });
    if (duplicate || (!label.zh && !label.en)) {
      error.textContent = duplicate
        ? (chinese ? "已有同名分类，请从列表中选择或换一个名称。" : "This name is already in use. Choose it from the list or enter another name.")
        : (chinese ? "请填写分类名称。" : "Enter a category name.");
      error.hidden = false;
      const field = duplicate && label[duplicate] ? duplicate : order.find(code => label[code]);
      form.elements[field || order[0]].focus();
      return;
    }
    dialog.close();
    onSelect("category-" + crypto.randomUUID(), label);
  };
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}

function removeResourceCategory(data, key, destination = "other") {
  if (key === "other" || key === destination || !Object.hasOwn(data.resourceCategories, key)
      || !Object.hasOwn(data.resourceCategories, destination)) return;
  delete data.resourceCategories[key];
  for (const item of data.resources) if (item.category === key) item.category = destination;
}

// The writer and quick upload can delete a saved category without committing
// the open form. Only change their working copies once the server accepts it.
function categoryRemovalForm(saved, key, revision, destination = "other") {
  const data = { ...saved, resourceCategories: { ...saved.resourceCategories },
    resources: saved.resources.map(item => ({ ...item })) };
  removeResourceCategory(data, key, destination);
  const form = new FormData();
  form.set("revision", revision);
  form.set("changed", '["resourceCategories","resources"]');
  form.set("data", JSON.stringify(data));
  return form;
}

function openCategoryRemoval(categories, selected, { saved, draft }, onRemove, merge = false) {
  const lang = document.documentElement.lang === "zh-CN" ? "zh" : "en";
  const t = (en, zh) => lang === "zh" ? zh : en;
  const dialog = document.createElement("dialog");
  dialog.id = "category-dialog";
  dialog.className = "editor";
  dialog.setAttribute("aria-labelledby", "category-heading");
  dialog.innerHTML = `
    <form>
      <h2 id="category-heading">${merge ? t("Merge categories", "合并分类") : t("Delete category", "删除资源分类")}</h2>
      <label>${merge ? t("Source category", "原分类") : t("Category to delete", "要删除的分类")}
        <select name="source" required aria-describedby="category-impact"></select>
      </label>
      <label>${merge ? t("Merge into", "合并至") : t("Move resources to", "将资源移至")}
        <select name="destination" required aria-describedby="category-impact"></select>
      </label>
      <p id="category-impact" aria-live="polite"></p>
      <p role="alert" hidden></p>
      <div class="editor-actions">
        <button type="button">${t("Cancel", "取消")}</button>
        <button type="submit" class="${merge ? "" : "delete-category"}">${merge ? t("Merge", "确认合并") : t("Delete category", "确认删除")}</button>
      </div>
    </form>`;
  const form = dialog.querySelector("form");
  const select = form.elements.source;
  const destination = form.elements.destination;
  const submit = form.querySelector('[type="submit"]');
  const cancel = form.querySelector('[type="button"]');
  const error = form.querySelector('[role="alert"]');
  const fallback = categoryName(categories.other, lang);
  select.add(new Option(t("Choose a category", "请选择分类"), ""));
  for (const [key, label] of Object.entries(categories)) {
    if (key !== "other") select.add(new Option(categoryDisplayName(label, lang) || t("Untitled", "待填写"), key));
  }
  select.value = selected && selected !== "other" ? selected : "";
  function targets() {
    const key = select.value;
    destination.replaceChildren();
    const stored = saved && Object.hasOwn(saved.resourceCategories, key);
    const inDraft = draft && Object.hasOwn(draft.resourceCategories, key);
    if (merge) destination.add(new Option(t("Choose a destination", "请选择目标分类"), ""));
    for (const [id, label] of Object.entries(categories)) {
      if (id === key || !categoryName(label, lang)
          || (stored && !Object.hasOwn(saved.resourceCategories, id))
          || (inDraft && !Object.hasOwn(draft.resourceCategories, id))) continue;
      destination.add(new Option(categoryDisplayName(label, lang), id));
    }
    destination.disabled = !key;
    if (!merge) destination.value = "other";
    describe();
  }
  function describe() {
    const key = select.value;
    const stored = saved && Object.hasOwn(saved.resourceCategories, key);
    const rows = stored ? saved.resources : draft?.resources || [];
    const count = rows.filter(item => item.category === key).length;
    const name = destination.value ? categoryName(categories[destination.value], lang) : t("the selected category", "目标分类");
    const impact = count
      ? t(`${count} ${count === 1 ? "resource" : "resources"} will move to “${name}”. All files, text and tags will be kept.`,
        `${count} 份资源将归入「${name}」，文件、正文和标签都会保留。`)
      : t("No resources use this category.", "该分类下没有资源。");
    const timing = stored ? t("This change will be saved locally now.", "确认后立即保存到本机。")
      : draft && Object.hasOwn(draft.resourceCategories, key) ? "点击「保存到本机」后生效。" : "";
    form.querySelector("#category-impact").textContent = key ? impact + (merge ? t(" The source category will be removed.", " 原分类将被移除。") : "") + " " + timing
      : t(`“${fallback}” is the default category and cannot be deleted.`, `「${fallback}」是默认分类，不能删除。`);
    error.hidden = true;
    submit.disabled = !key || !destination.value || destination.value === key;
  }
  select.onchange = targets;
  destination.onchange = describe;
  targets();
  cancel.onclick = () => dialog.close();
  dialog.oncancel = event => { if (cancel.disabled) event.preventDefault(); };
  dialog.onclose = () => dialog.remove();
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled || !select.value || select.value === "other") return;
    select.disabled = destination.disabled = submit.disabled = cancel.disabled = true;
    try {
      await onRemove(select.value, destination.value);
      dialog.close();
    } catch (failure) {
      error.textContent = failure.message;
      error.hidden = false;
      select.disabled = destination.disabled = submit.disabled = cancel.disabled = false;
    }
  };
  document.body.append(dialog);
  dialog.showModal();
}

// Upload and writing dialogs keep new options local until the resource is saved.
function resourceCategoryPicker(select, button, categories, removal) {
  let pending = Object.create(null);
  const lang = document.documentElement.lang === "zh-CN" ? "zh" : "en";
  function add(key, label) {
    select.add(new Option(categoryDisplayName(label, lang) || key, key));
  }
  button.onclick = () => openCategoryDialog({ ...categories, ...pending }, (key, label) => {
    pending[key] = label;
    add(key, label);
    select.value = key;
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.focus();
  });
  const remove = select.parentElement.querySelector("[data-delete-category]");
  remove.onclick = () => openCategoryRemoval({ ...categories, ...pending }, select.value, removal, async (key, destination) => {
    if (Object.hasOwn(categories, key)) await removal.onRemove(key, destination);
    delete categories[key];
    delete pending[key];
    const current = select.value === key;
    for (const option of Array.from(select.options)) if (option.value === key) option.remove();
    if (current) {
      select.value = destination;
      select.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  return {
    reset(key, newCategory) {
      pending = Object.create(null);
      if (key && newCategory && !Object.hasOwn(categories, key)) pending[key] = newCategory;
      const options = { ...categories, ...pending };
      select.replaceChildren();
      for (const [value, label] of Object.entries(options)) add(value, label);
      select.value = Object.hasOwn(options, key) ? key : "other";
    },
    newCategory() {
      return Object.hasOwn(categories, select.value) ? undefined : pending[select.value];
    }
  };
}

(function localEditor() {
  "use strict";

  const token = document.querySelector('meta[name="editor-token"]')?.content;
  if (!token || !document.querySelector("footer .wrap")) return;
  const t = (en, zh) => document.documentElement.lang === "zh-CN" ? zh : en;
  let revision = document.querySelector('meta[name="editor-revision"]')?.content;

  const management = document.createElement("a");
  management.href = "/admin/";
  management.className = "admin-link";
  management.innerHTML = '<span lang="zh-CN">主页管理</span><span lang="en">Manage site</span>';
  document.querySelector("footer .wrap").append(management);

  // The visitor page replaces the contents of main on route and language changes.
  const main = document.querySelector("main");
  function addQuickAction() {
    const key = location.hash.slice(1);
    if (key !== "news" && key !== "resources") return;
    const heading = main.querySelector(".page-heading");
    if (!heading || heading.querySelector("[data-editor]")) return;
    heading.insertAdjacentHTML("beforeend", key === "resources" ? resourceMenu(true) :
      `<button class="edit-button" type="button" data-editor="news">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>${t("New post", "写文章")}
      </button>`);
  }
  new MutationObserver(addQuickAction).observe(main, { childList: true });
  addQuickAction();

  function today() {
    const date = new Date();
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 10);
  }

  function fields(post, language, primary, link) {
    const required = post && primary ? "required" : "";
    const locale = language === "Zh" ? t("Chinese", "中文") : t("English", "英文");
    const title = post ? t("Title", "标题") : link ? t("Link name", "链接名称") : t("Name", "名称");
    const body = post ? t("Body", "正文") : t("Description", "简介");
    const placeholder = post ? t("Leave a blank line between paragraphs.", "用空行分段。") :
      t("What does this resource contain?", "简单介绍这份资料的内容。");
    return {
      title: `<label data-resource-name>${post || !primary ? title + " · " + locale : link ? title : t("Resource name", "资源名称")}
        <input name="title${language}" ${required} ${primary && post ? "autofocus" : ""}
          placeholder="${post ? "" : link ? t("Defaults to the domain", "留空则使用网站域名") : t("Defaults to the file name", "留空则使用文件名")}">
      </label>`,
      body: `<label>${body} · ${locale}
        <textarea name="${post ? "body" : "description"}${language}" rows="${post ? 6 : 3}"
          ${required} placeholder="${placeholder}"></textarea>
      </label>`
    };
  }

  function displayName(file) {
    return file.name.replace(/\.[^.]+$/, "").trim() || file.name;
  }

  function setupUpload(form, showError) {
    const input = form.elements.file;
    const title = form.elements[t("titleEn", "titleZh")];
    const drop = input.closest(".editor-drop");
    const list = form.querySelector(".upload-list");
    const name = drop.querySelector("strong");
    const info = drop.querySelector("small");
    const emptyName = name.textContent;
    const emptyInfo = info.textContent;
    const size = bytes => bytes < 1024 ? bytes + " B" : bytes < 1048576
      ? Math.ceil(bytes / 1024) + " KB" : (bytes / 1048576).toFixed(1) + " MB";
    const details = file => [resourceTypes.describe({ filename: file.name }).format, size(file.size)].filter(Boolean).join(" · ");
    let generated = "", previous = [];

    function setFiles(files) {
      const transfer = new DataTransfer();
      for (const file of files) transfer.items.add(file);
      input.files = transfer.files;
    }
    function update(names) {
      const files = Array.from(input.files);
      const total = files.reduce((sum, file) => sum + file.size, 0);
      if (files.some(file => file.size > 50 * 1024 * 1024) || total > 160 * 1024 * 1024) {
        setFiles(previous);
        return showError("too_large");
      }
      previous = files;
      const current = files[0];
      const multiple = files.length > 1;
      for (const field of form.querySelectorAll("[data-resource-name]")) field.hidden = multiple;
      const replace = !title.value.trim() || title.value === generated;
      generated = current ? displayName(current) : "";
      if (names) title.value = names[0] || generated;
      else if (replace) title.value = generated;
      drop.toggleAttribute("data-selected", !!current);
      name.textContent = multiple ? t(files.length + " files", files.length + " 个文件") : current?.name || emptyName;
      info.textContent = !current ? emptyInfo : (multiple ? size(total) : details(current)) + " · " + t("Reselect", "重新选择");
      list.hidden = !multiple;
      list.replaceChildren();
      if (multiple) {
        const hint = document.createElement("p");
        hint.textContent = t("Edit each name here. Other settings apply to all files.", "逐个修改名称，其他设置应用到整批文件。");
        list.append(hint);
        files.forEach((file, i) => {
          const row = document.createElement("div");
          const label = document.createElement("label");
          label.textContent = file.name + " · " + details(file);
          const field = document.createElement("input");
          field.name = "name-" + i;
          field.value = names?.[i] ?? displayName(file);
          field.placeholder = displayName(file);
          const remove = document.createElement("button");
          remove.type = "button";
          remove.textContent = "×";
          remove.setAttribute("aria-label", t("Remove ", "移除 ") + file.name);
          remove.onclick = () => {
            const other = (_, index) => i !== index;
            const titles = Array.from(list.querySelectorAll("input"), el => el.value).filter(other);
            setFiles(files.filter(other));
            update(titles);
            (list.querySelectorAll("input")[i] || list.querySelector("input") || title).focus();
          };
          label.append(field);
          row.append(label, remove);
          list.append(row);
        });
      }
      form.querySelector('[role="alert"]').hidden = true;
    }
    input.onchange = () => update();
    // A drop outside the target must not replace the open form with a file.
    const dialog = form.closest("dialog");
    dialog.ondragover = event => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      const canDrop = !input.disabled && drop.contains(event.target);
      event.dataTransfer.dropEffect = canDrop ? "copy" : "none";
      drop.toggleAttribute("data-drag", canDrop);
    };
    drop.ondragleave = () => drop.removeAttribute("data-drag");
    dialog.ondrop = event => {
      drop.removeAttribute("data-drag");
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      if (input.disabled || !drop.contains(event.target)) return;
      const files = event.dataTransfer.files;
      if (!files.length) return;
      input.files = files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    };
  }

  function openEditor(kind) {
    const post = kind === "news";
    const link = kind === "link";
    const primary = fields(post, t("En", "Zh"), true, link);
    const alternate = fields(post, t("Zh", "En"), false, link);
    const pin = `<label class="pin-option"><input type="checkbox" name="pinned">
      ${post ? t("Pin this post", "置顶这篇文章") : t("Pin this resource", "置顶这份资源")}
    </label>`;
    const dialog = document.createElement("dialog");
    dialog.className = "editor";
    dialog.setAttribute("aria-labelledby", "editor-title");
    dialog.innerHTML = `
      <form method="post">
        <div>
          <h2 id="editor-title">${post ? t("New post", "写文章") : link ? t("Add web link", "添加外部链接") : t("Upload files", "上传文件")}</h2>
          <p>${t("Saved locally until you publish the site.", "保存到本机，发布后访客可见。")}</p>
        </div>
        ${post ? `
          <div class="editor-row">
            <label>${t("Category", "分类")}
              <select name="type">
                <option value="blog">${t("Blog", "博客")}</option>
                <option value="research">${t("Research news", "研究动态")}</option>
              </select>
            </label>
            <label>${t("Date", "日期")}<input name="date" type="date" required value="${today()}"></label>
          </div>
          ${pin}
          ${primary.title}${primary.body}` : `
          ${link ? `<div><label>${t("Web address", "网址")}
            <input type="url" name="url" placeholder="https://example.org" autofocus required spellcheck="false" dir="ltr">
          </label><a class="editor-domain" rel="noopener noreferrer" target="_blank" hidden></a></div>` : `
          <label class="editor-drop">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 16V3m-6 6 6-6 6 6M3 16v3q0 2 2 2h14q2 0 2-2v-3"/>
            </svg>
            <span aria-live="polite">
              <strong>${t("Choose files or drop them here", "选择文件或拖放到这里")}</strong>
              <small>${t("Multiple files · 50 MB each · 160 MB total", "可多选 · 单个 50 MB · 合计 160 MB")}</small>
            </span>
            <input name="file" type="file" required autofocus multiple aria-label="${t("Choose files", "选择文件")}">
          </label>
          <div class="upload-list" hidden></div>`}
          ${primary.title}${link ? primary.body : ""}
          <div>
            <div class="editor-category">
              <label for="upload-category">${t("Category", "资源分类")}</label>
              <span class="category-actions">
                <button type="button" id="upload-add-category" aria-haspopup="dialog">+ ${t("Add category", "添加分类")}</button>
                <button type="button" data-delete-category aria-haspopup="dialog">${t("Delete category", "删除分类")}</button>
              </span>
            </div>
            <select id="upload-category" name="category"></select>
          </div>
          <div id="upload-tags"></div>
          <label class="pin-option"><input type="checkbox" name="asDraft">
            ${t("Save as draft · private", "存入草稿箱，仅本机可见")}
          </label>`}
        <button class="translation" type="button" aria-expanded="false" aria-controls="translation">
          ${post ? t("Chinese translation (optional)", "英文版（选填）") : t("More options", "更多选项")}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <div id="translation" hidden>
          ${alternate.title}
          ${post || link ? "" : primary.body}
          ${alternate.body}
          ${post ? "" : `<label>${t("Keywords (optional)", "关键词（选填）")}
            <input name="keywords" placeholder="${t("e.g. Python, statistics", "例如 Python、统计学")}">
          </label>
          <div class="editor-row">
            <label>${t("Publication date (optional)", "发布日期（选填）")}
              <input name="publishedOn" type="date" min="0001-01-01" max="9999-12-31">
            </label>
            <label>${t("Version", "版本号")}<input name="version" maxlength="48" value="v1.0"></label>
          </div>
          <label>${t("Release notes (public)", "更新说明（公开）")}
            <textarea name="versionNote" maxlength="2000" rows="2"></textarea>
          </label>${pin}`}
        </div>
        ${post ? `<label>${t("Related link (optional)", "相关链接（选填）")}
          <input type="url" name="url" placeholder="https://">
        </label>` : ""}
        <p role="alert" hidden></p>
        <div class="editor-actions">
          <button type="button" class="cancel">${t("Cancel", "取消")}</button>
          <button type="submit">${t("Save to project", "保存到项目")}</button>
        </div>
      </form>`;
    const form = dialog.querySelector("form");
    let picker, tagPicker, saved;
    let refreshList = false;
    if (!post) {
      if (link) {
        const address = form.elements.url;
        const domain = form.querySelector(".editor-domain");
        address.oninput = () => {
          address.setCustomValidity("");
          const parsed = resourceTypes.webURL(address.value);
          domain.hidden = !parsed;
          if (!parsed) return domain.removeAttribute("href");
          domain.href = parsed.href;
          domain.textContent = parsed.hostname + " ↗";
        };
      } else setupUpload(form, showError);
      saved = { profile, education, experience, socialLinks, teaching, studentGroups,
        paperSearch, publications, newsItems, resourceCategories, resources,
        resourceTags: typeof resourceTags === "undefined" ? {} : resourceTags };
      tagPicker = resourceTagPicker(form.querySelector("#upload-tags"), { ...saved.resourceTags }, [], () => {});
      picker = resourceCategoryPicker(form.elements.category, form.querySelector("#upload-add-category"), resourceCategories, {
        saved,
        async onRemove(key, destination) {
          if (!revision) throw Error(t("Restart the local editor and refresh this page to delete a saved category.",
            "请重启本机编辑器并刷新页面，或在「主页管理」中删除分类。"));
          const response = await fetch("/api/save", {
            method: "POST", headers: { "X-Editor-Token": token }, body: categoryRemovalForm(saved, key, revision, destination)
          });
          const result = await response.json();
          if (!result.ok) throw Error(result.error === "conflict"
            ? t("The project has changed. Refresh before deleting.", "项目已在其他窗口更新。请刷新后再删除。")
            : t("Could not delete the category. Check the local editor.", "删除失败，请检查本机编辑器。"));
          revision = result.revision;
          pendingPublication(revision, true);
          removeResourceCategory(saved, key, destination);
          refreshList = true;
        }
      });
      picker.reset(document.querySelector("#resource-category")?.value);
    }
    const translate = form.querySelector(".translation");
    const secondary = form.querySelector("#translation");
    const cancel = form.querySelector(".cancel");
    const submit = form.querySelector('[type="submit"]');
    const alert = form.querySelector('[role="alert"]');
    const submitLabel = submit.textContent;

    function setSaving(saving) {
      submit.disabled = cancel.disabled = saving;
      submit.textContent = saving ? t("Saving…", "正在保存…") : submitLabel;
      if (picker) {
        form.querySelector("#upload-tags").inert = saving;
        if (!link) {
          form.elements.file.disabled = saving;
          form.querySelector(".upload-list").inert = saving;
        }
        form.querySelector("#upload-add-category").disabled = saving;
        form.querySelector("[data-delete-category]").disabled = saving;
      }
    }

    translate.onclick = () => {
      secondary.hidden = !secondary.hidden;
      translate.setAttribute("aria-expanded", !secondary.hidden);
      if (!secondary.hidden) secondary.querySelector("input").focus();
    };
    cancel.onclick = () => dialog.close();
    dialog.oncancel = event => {
      if (submit.disabled) event.preventDefault();
    };
    dialog.onclose = () => {
      dialog.remove();
      if (refreshList) location.reload();
    };

    function showError(code) {
      const messages = {
        restart_editor: t("Restart the local editor and refresh this page.", "请重启本机编辑器并刷新页面。"),
        conflict: t("This project changed in another tab. Refresh and try again.", "其他窗口更新了项目，请刷新后重试。"),
        invalid_news: t("Enter a title, body and valid date.", "请填写标题、正文和有效日期。"),
        invalid_date: t("Check the publication date.", "请检查发布日期。"),
        invalid_version: t("Check the version and release notes.", "请检查版本号及更新说明。"),
        invalid_url: t("Use a full http:// or https:// link.", "请使用以 http:// 或 https:// 开头的完整链接。"),
        missing_file: t("Choose a file to upload.", "请选择一个文件。"),
        too_large: t("Up to 50 MB per file and 160 MB per save. Split large batches.", "单个文件最大 50 MB，合计不超过 160 MB。请分批上传。"),
        forbidden: t("The editor restarted. Copy your draft and refresh.", "编辑器已重启，请先复制文稿，再刷新页面。"),
        offline: t("Check that the local editor is running.", "连接失败，请检查本机编辑器是否还在运行。")
      };
      alert.textContent = messages[code] || t("Could not save. Check the project files and permissions.",
        "保存失败，请检查项目文件的内容和写入权限。");
      alert.hidden = false;
      alert.scrollIntoView({ block: "nearest" });
      setSaving(false);
    }

    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      let data = new FormData(form);
      let endpoint = kind;
      const address = link && resourceTypes.webURL(data.get("url"));
      if (link && !address) {
        showError("invalid_url");
        form.elements.url.focus();
        return;
      }
      const newCategory = picker?.newCategory();
      tagPicker?.commit();
      const tags = tagPicker?.ids() || [];
      if (!post) {
        // Save the attachment, new labels and their references in the same revision.
        if (!revision) return showError("restart_editor");
        const pair = key => ({ zh: data.get(key + "Zh").trim(), en: data.get(key + "En").trim() });
        const category = data.get("category");
        const shared = { category, description: pair("description"), ...(data.has("asDraft") ? { status: "draft" } : {}),
          version: data.get("version").trim() || "v1.0", publishedOn: data.get("publishedOn"),
          versionNote: data.get("versionNote").trim(),
          keywords: data.get("keywords").trim(), pinned: data.has("pinned"), ...(tags.length ? { tags } : {}) };
        const files = data.getAll("file");
        const payload = new FormData();
        const entries = (link ? [null] : files).map((upload, index) => {
          const title = files.length > 1 ? { [t("en", "zh")]: data.get("name-" + index).trim() } : pair("title");
          if (!title.zh && !title.en) title.zh = title.en = link ? address.hostname : displayName(upload);
          const item = { id: crypto.randomUUID(), title, ...shared };
          if (link) return { ...item, kind: "link", url: data.get("url").trim() };
          item.file = "upload:" + crypto.randomUUID();
          payload.set(item.file, upload);
          return item;
        });
        const project = { ...saved, resources: [...entries, ...saved.resources] };
        const changed = ["resources"];
        if (newCategory) {
          project.resourceCategories = { [category]: newCategory, ...saved.resourceCategories };
          changed.push("resourceCategories");
        }
        if (tags.some(key => !Object.hasOwn(saved.resourceTags, key))) {
          project.resourceTags = { ...saved.resourceTags, ...tagPicker.labels() };
          changed.push("resourceTags");
        }
        endpoint = "save";
        data = payload;
        data.set("revision", revision);
        data.set("changed", JSON.stringify(changed));
        data.set("data", JSON.stringify(project));
      }
      alert.hidden = true;
      setSaving(true);
      let result;
      try {
        const response = await fetch("/api/" + endpoint, {
          method: "POST", headers: { "X-Editor-Token": token }, body: data
        });
        result = await response.json();
      } catch {
        return showError("offline");
      }
      if (!result.ok) return showError(result.error);
      const target = post ? "#news/" + encodeURIComponent(result.id) : "#resources";
      history.replaceState(null, "", target);
      try {
        sessionStorage.setItem("editor.saved", target);
        sessionStorage.setItem("editor.draft", form.elements.asDraft?.checked ? "1" : "0");
      } catch {}
      location.reload();
    };
    document.body.append(dialog);
    dialog.showModal();
  }

  document.addEventListener("click", event => {
    const button = event.target.closest("[data-editor]");
    if (button) openEditor(button.dataset.editor);
  });

  try {
    if (sessionStorage.getItem("editor.saved") === location.hash) {
      sessionStorage.removeItem("editor.saved");
      pendingPublication(revision, true);
      const notice = document.createElement("p");
      notice.className = "editor-notice";
      notice.role = "status";
      const asDraft = sessionStorage.getItem("editor.draft") === "1";
      sessionStorage.removeItem("editor.draft");
      notice.textContent = asDraft
        ? t("Saved to Drafts. Open Resources in the editor to continue.", "已存入草稿箱。请在主页管理的「资源」中继续编辑。")
        : t("Saved locally. Publish the site to share this update.", "已保存到本机项目。发布网站后即可分享。");
      document.querySelector("main").prepend(notice);
    }
  } catch {
    // Saving works even if the browser blocks session storage.
  }
})();
