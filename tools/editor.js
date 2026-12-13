(function localEditor() {
  "use strict";

  const token = document.querySelector('meta[name="editor-token"]')?.content;
  if (!token) return;
  const t = (en, zh) => document.documentElement.lang === "zh-CN" ? zh : en;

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
    const label = key === "news" ? t("New post", "写文章") : t("Upload resource", "上传资源");
    const write = key === "resources" ? `<a class="edit-button" href="/admin/#write">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M17 3l4 4M10 14l-1 4 4-1L22 6l-4-4z"/></svg>
      ${t("Write text", "写纯文本")}</a>` : "";
    heading.insertAdjacentHTML("beforeend", `<div class="edit-actions">${write}<button class="edit-button" type="button" data-editor="${key}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>${label}
    </button></div>`);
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
    return `
      <label>${title} · ${locale}
        <input name="title${language}" ${required} ${primary && post ? "autofocus" : ""}
          placeholder="${post ? "" : t("Defaults to the file name", "留空则使用文件名")}">
      </label>
      <label>${body} · ${locale}
        <textarea name="${post ? "body" : "description"}${language}" rows="${post ? 6 : 3}"
          ${required} placeholder="${placeholder}"></textarea>
      </label>`;
  }

  function openEditor(kind) {
    const post = kind === "news";
    const dialog = document.createElement("dialog");
    dialog.className = "editor";
    dialog.setAttribute("aria-labelledby", "editor-title");
    dialog.innerHTML = `
      <form method="post">
        <div>
          <h2 id="editor-title">${post ? t("New post", "写文章") : t("Upload resource", "上传资源")}</h2>
          <p>${t("Saved on this computer. Visitors will see it when you publish the site.",
            "内容会保存在本机项目中，发布网站后访客才可见。")}</p>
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
          </div>` : `
          <label>${t("File · up to 50 MB", "选择文件 · 最大 50 MB")}
            <input name="file" type="file" required autofocus>
          </label>
          <div class="editor-row">
            <label>${t("Category", "资源分类")}
              <select name="category"></select>
            </label>
            <label>${t("Keywords (optional)", "关键词（选填）")}
              <input name="keywords" placeholder="${t("e.g. Python, statistics", "例如 Python、统计学")}">
            </label>
          </div>`}
        <label class="pin-option"><input type="checkbox" name="pinned">
          ${post ? t("Pin this post", "置顶这篇文章") : t("Pin this resource", "置顶这份资源")}
        </label>
        ${fields(post, t("En", "Zh"), true)}
        <button class="translation" type="button" aria-expanded="false" aria-controls="translation">
          ${t("Chinese translation (optional)", "英文版（选填）")}
        </button>
        <div id="translation" hidden>${fields(post, t("Zh", "En"), false)}</div>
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
    if (!post) {
      const category = form.elements.category;
      for (const [key, label] of Object.entries(resourceCategories)) {
        category.add(new Option(t(label.en, label.zh) || label.en || label.zh, key));
      }
      category.value = document.querySelector("#resource-category")?.value || "other";
    }
    const translate = form.querySelector(".translation");
    const secondary = form.querySelector("#translation");
    const cancel = form.querySelector(".cancel");
    const submit = form.querySelector('[type="submit"]');
    const alert = form.querySelector('[role="alert"]');
    const submitLabel = submit.textContent;

    translate.onclick = () => {
      secondary.hidden = !secondary.hidden;
      translate.setAttribute("aria-expanded", !secondary.hidden);
      if (!secondary.hidden) secondary.querySelector("input").focus();
    };
    cancel.onclick = () => dialog.close();
    dialog.oncancel = event => {
      if (submit.disabled) event.preventDefault();
    };
    dialog.onclose = () => dialog.remove();

    function showError(code) {
      const messages = {
        invalid_news: t("Enter a title, body and valid date.", "请填写标题、正文和有效日期。"),
        invalid_url: t("Use a full http:// or https:// link.", "请使用以 http:// 或 https:// 开头的完整链接。"),
        missing_file: t("Choose a file to upload.", "请选择一个文件。"),
        too_large: t("Choose a file no larger than 50 MB.", "请选择不超过 50 MB 的文件。"),
        forbidden: t("The editor restarted. Copy your draft and refresh.", "编辑器已重启，请先复制文稿，再刷新页面。"),
        offline: t("Check that the local editor is running.", "连接失败，请检查本机编辑器是否还在运行。")
      };
      alert.textContent = messages[code] || t("Could not save. Check the project files and permissions.",
        "保存失败，请检查项目文件的内容和写入权限。");
      alert.hidden = false;
      alert.scrollIntoView({ block: "nearest" });
      submit.disabled = cancel.disabled = false;
      submit.textContent = submitLabel;
    }

    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const data = new FormData(form);
      if (data.get("file")?.size > 50 * 1024 * 1024) return showError("too_large");
      alert.hidden = true;
      submit.disabled = cancel.disabled = true;
      submit.textContent = t("Saving…", "正在保存…");
      let result;
      try {
        const response = await fetch("/api/" + kind, {
          method: "POST", headers: { "X-Editor-Token": token }, body: data
        });
        result = await response.json();
      } catch {
        return showError("offline");
      }
      if (!result.ok) return showError(result.error);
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
