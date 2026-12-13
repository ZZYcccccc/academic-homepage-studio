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
    </div>`;
}

function categoryName(label, lang) {
  return label[lang]?.trim() || label.zh?.trim() || label.en?.trim() || "";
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

function removeResourceCategory(data, key) {
  if (key === "other" || !Object.hasOwn(data.resourceCategories, key)) return;
  delete data.resourceCategories[key];
  for (const item of data.resources) if (item.category === key) item.category = "other";
}

// The writer and quick upload can delete a saved category without committing
// the open form. Only change their working copies once the server accepts it.
function categoryRemovalForm(saved, key, revision) {
  const data = { ...saved, resourceCategories: { ...saved.resourceCategories },
    resources: saved.resources.map(item => ({ ...item })) };
  removeResourceCategory(data, key);
  const form = new FormData();
  form.set("revision", revision);
  form.set("changed", '["resourceCategories","resources"]');
  form.set("data", JSON.stringify(data));
  return form;
}

function openCategoryRemoval(categories, selected, { saved, draft }, onRemove) {
  const lang = document.documentElement.lang === "zh-CN" ? "zh" : "en";
  const t = (en, zh) => lang === "zh" ? zh : en;
  const dialog = document.createElement("dialog");
  dialog.id = "category-dialog";
  dialog.className = "editor";
  dialog.setAttribute("aria-labelledby", "category-heading");
  dialog.innerHTML = `
    <form>
      <h2 id="category-heading">${t("Delete category", "删除资源分类")}</h2>
      <label>${t("Category to delete", "要删除的分类")}
        <select required aria-describedby="category-impact"></select>
      </label>
      <p id="category-impact" aria-live="polite"></p>
      <p role="alert" hidden></p>
      <div class="editor-actions">
        <button type="button">${t("Cancel", "取消")}</button>
        <button type="submit" class="delete-category">${t("Delete category", "确认删除")}</button>
      </div>
    </form>`;
  const form = dialog.querySelector("form");
  const select = form.querySelector("select");
  const submit = form.querySelector('[type="submit"]');
  const cancel = form.querySelector('[type="button"]');
  const error = form.querySelector('[role="alert"]');
  const fallback = categoryName(categories.other, lang);
  select.add(new Option(t("Choose a category", "请选择分类"), ""));
  for (const [key, label] of Object.entries(categories)) {
    if (key !== "other") select.add(new Option(categoryName(label, lang) || t("Untitled", "待填写"), key));
  }
  select.value = selected && selected !== "other" ? selected : "";
  function describe() {
    const key = select.value;
    const stored = saved && Object.hasOwn(saved.resourceCategories, key);
    const rows = stored ? saved.resources : draft?.resources || [];
    const count = rows.filter(item => item.category === key).length;
    const impact = count
      ? t(`${count} ${count === 1 ? "resource" : "resources"} will move to “${fallback}”. All files and text will be kept.`,
        `${count} 份资源将归入「${fallback}」，文件和正文都会保留。`)
      : t("No resources use this category.", "该分类下没有资源。");
    const timing = stored ? t("This change will be saved locally now.", "确认后立即保存到本机。")
      : draft && Object.hasOwn(draft.resourceCategories, key) ? "点击「保存到本机」后生效。" : "";
    form.querySelector("#category-impact").textContent = key ? impact + " " + timing
      : t(`“${fallback}” is the default category and cannot be deleted.`, `「${fallback}」是默认分类，不能删除。`);
    error.hidden = true;
    submit.disabled = !key;
  }
  select.onchange = describe;
  describe();
  cancel.onclick = () => dialog.close();
  dialog.oncancel = event => { if (cancel.disabled) event.preventDefault(); };
  dialog.onclose = () => dialog.remove();
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled || !select.value || select.value === "other") return;
    select.disabled = submit.disabled = cancel.disabled = true;
    try {
      await onRemove(select.value);
      dialog.close();
    } catch (failure) {
      error.textContent = failure.message;
      error.hidden = false;
      select.disabled = submit.disabled = cancel.disabled = false;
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
    select.add(new Option(categoryName(label, lang) || key, key));
  }
  button.onclick = () => openCategoryDialog({ ...categories, ...pending }, (key, label) => {
    pending[key] = label;
    add(key, label);
    select.value = key;
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.focus();
  });
  const remove = select.parentElement.querySelector("[data-delete-category]");
  remove.onclick = () => openCategoryRemoval({ ...categories, ...pending }, select.value, removal, async key => {
    if (Object.hasOwn(categories, key)) await removal.onRemove(key);
    delete categories[key];
    delete pending[key];
    const current = select.value === key;
    for (const option of Array.from(select.options)) if (option.value === key) option.remove();
    if (current) {
      select.value = "other";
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

  function fields(post, language, primary) {
    const required = post && primary ? "required" : "";
    const locale = language === "Zh" ? t("Chinese", "中文") : t("English", "英文");
    const title = post ? t("Title", "标题") : t("Name", "名称");
    const body = post ? t("Body", "正文") : t("Description", "说明");
    const placeholder = post ? t("Leave a blank line between paragraphs.", "用空行分段。") :
      t("What does this file contain?", "简单介绍这份资料的内容。");
    return {
      title: `<label>${post || !primary ? title + " · " + locale : t("Resource name", "资源名称")}
        <input name="title${language}" ${required} ${primary && post ? "autofocus" : ""}
          placeholder="${post ? "" : t("Defaults to the file name", "留空则使用文件名")}">
      </label>`,
      body: `<label>${body} · ${locale}
        <textarea name="${post ? "body" : "description"}${language}" rows="${post ? 6 : 3}"
          ${required} placeholder="${placeholder}"></textarea>
      </label>`
    };
  }

  function setupUpload(form, showError) {
    const input = form.elements.file;
    const title = form.elements[t("titleEn", "titleZh")];
    const drop = input.closest(".editor-drop");
    const name = drop.querySelector("strong");
    const info = drop.querySelector("small");
    const emptyName = name.textContent;
    const emptyInfo = info.textContent;
    let generated = "";

    input.onchange = () => {
      const file = input.files[0];
      const tooLarge = file?.size > 50 * 1024 * 1024;
      if (tooLarge) input.value = "";
      const current = input.files[0];
      // Changing the attachment must preserve a name the author has edited.
      const replace = !title.value.trim() || title.value === generated;
      generated = current?.name.replace(/\.[^.]+$/, "").trim() || current?.name || "";
      if (replace) title.value = generated;
      drop.toggleAttribute("data-selected", !!current);
      name.textContent = current?.name || emptyName;
      info.textContent = current ? (current.size < 1048576
        ? Math.ceil(current.size / 1024) + " KB" : (current.size / 1048576).toFixed(1) + " MB")
        + " · " + t("Replace file", "更换文件") : emptyInfo;
      if (tooLarge) showError("too_large");
      else form.querySelector('[role="alert"]').hidden = true;
    };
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
      if (files.length !== 1) return showError("one_file");
      input.files = files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    };
  }

  function openEditor(kind) {
    const post = kind === "news";
    const primary = fields(post, t("En", "Zh"), true);
    const alternate = fields(post, t("Zh", "En"), false);
    const pin = `<label class="pin-option"><input type="checkbox" name="pinned">
      ${post ? t("Pin this post", "置顶这篇文章") : t("Pin this resource", "置顶这份资源")}
    </label>`;
    const dialog = document.createElement("dialog");
    dialog.className = "editor";
    dialog.setAttribute("aria-labelledby", "editor-title");
    dialog.innerHTML = `
      <form method="post">
        <div>
          <h2 id="editor-title">${post ? t("New post", "写文章") : t("Upload file", "上传文件")}</h2>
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
          <label class="editor-drop">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 16V3m-6 6 6-6 6 6M3 16v3q0 2 2 2h14q2 0 2-2v-3"/>
            </svg>
            <span aria-live="polite">
              <strong>${t("Choose a file or drop it here", "选择文件或拖放到这里")}</strong>
              <small>${t("Up to 50 MB", "最大 50 MB")}</small>
            </span>
            <input name="file" type="file" required autofocus aria-label="${t("Choose file", "选择文件")}">
          </label>
          ${primary.title}
          <div>
            <div class="editor-category">
              <label for="upload-category">${t("Category", "资源分类")}</label>
              <span class="category-actions">
                <button type="button" id="upload-add-category" aria-haspopup="dialog">+ ${t("Add category", "添加分类")}</button>
                <button type="button" data-delete-category aria-haspopup="dialog">${t("Delete category", "删除分类")}</button>
              </span>
            </div>
            <select id="upload-category" name="category"></select>
          </div>`}
        <button class="translation" type="button" aria-expanded="false" aria-controls="translation">
          ${post ? t("Chinese translation (optional)", "英文版（选填）") : t("More options", "更多选项")}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <div id="translation" hidden>
          ${alternate.title}
          ${post ? "" : primary.body}
          ${alternate.body}
          ${post ? "" : `<label>${t("Keywords (optional)", "关键词（选填）")}
            <input name="keywords" placeholder="${t("e.g. Python, statistics", "例如 Python、统计学")}">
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
    let picker;
    let refreshList = false;
    if (!post) {
      setupUpload(form, showError);
      const saved = { profile, education, experience, socialLinks, teaching, studentGroups,
        paperSearch, publications, newsItems, resourceCategories, resources };
      picker = resourceCategoryPicker(form.elements.category, form.querySelector("#upload-add-category"), resourceCategories, {
        saved,
        async onRemove(key) {
          if (!revision) throw Error(t("Restart the local editor and refresh this page to delete a saved category.",
            "请重启本机编辑器并刷新页面，或在「主页管理」中删除分类。"));
          const response = await fetch("/api/save", {
            method: "POST", headers: { "X-Editor-Token": token }, body: categoryRemovalForm(saved, key, revision)
          });
          const result = await response.json();
          if (!result.ok) throw Error(result.error === "conflict"
            ? t("The project has changed. Refresh before deleting.", "项目已在其他窗口更新。请刷新后再删除。")
            : t("Could not delete the category. Check the local editor.", "删除失败，请检查本机编辑器。"));
          revision = result.revision;
          pendingPublication(revision, true);
          removeResourceCategory(saved, key);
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
        form.elements.file.disabled = saving;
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
        restart_editor: t("Restart the local editor and refresh this page to add a category.",
          "请重启本机编辑器并刷新页面，再添加分类。"),
        invalid_news: t("Enter a title, body and valid date.", "请填写标题、正文和有效日期。"),
        invalid_url: t("Use a full http:// or https:// link.", "请使用以 http:// 或 https:// 开头的完整链接。"),
        missing_file: t("Choose a file to upload.", "请选择一个文件。"),
        one_file: t("Choose one file at a time.", "每次请选择一个文件。"),
        too_large: t("Choose a file no larger than 50 MB.", "请选择不超过 50 MB 的文件。"),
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
      const data = new FormData(form);
      if (data.get("file")?.size > 50 * 1024 * 1024) return showError("too_large");
      const newCategory = picker?.newCategory();
      if (newCategory) {
        data.set("category", "+");
        data.set("categoryZh", newCategory.zh);
        data.set("categoryEn", newCategory.en);
      }
      alert.hidden = true;
      setSaving(true);
      let result;
      try {
        const response = await fetch("/api/" + kind, {
          method: "POST", headers: { "X-Editor-Token": token }, body: data
        });
        result = await response.json();
      } catch {
        return showError("offline");
      }
      if (!result.ok) return showError(newCategory && result.error === "invalid_form" ? "restart_editor" : result.error);
      const target = post ? "#news/" + encodeURIComponent(result.id) : "#resources";
      history.replaceState(null, "", target);
      try { sessionStorage.setItem("editor.saved", target); } catch {}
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
      notice.textContent = t("Saved locally. Publish the site to share this update.",
        "已保存到本机项目。发布网站后即可分享。");
      document.querySelector("main").prepend(notice);
    }
  } catch {
    // Saving works even if the browser blocks session storage.
  }
})();
