// Only loaded by the local editor. A draft is never part of the site until explicitly saved.
function openTextWriter({ item, categories, tags, removal, project, onSave, onDraft, defaultStatus = "published" }) {
  if (document.querySelector("#writer")) return;
  const dialog = document.createElement("dialog");
  dialog.id = "writer";
  dialog.setAttribute("aria-label", "纯文本写作");
  const glyph = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const moon = glyph("M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z");
  const sun = glyph("M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1");
  const focus = glyph("M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5");
  dialog.innerHTML = `
    <header class="write-bar">
      <div class="write-row">
        <button id="write-back" aria-label="返回资源">${glyph("m15 5-7 7 7 7")}<span class="write-caption">资源</span></button>
        <span class="write-kind">纯文本</span>
      </div>
      <div class="write-language" role="group" aria-label="写作语言">
        <button data-write-lang="zh">中文</button><button data-write-lang="en" lang="en">English</button>
      </div>
      <div class="write-row">
        <button id="write-focus" title="专注写作" aria-label="专注写作">${focus}<span class="write-caption">专注</span></button>
        <button id="write-options" aria-controls="write-panel" aria-expanded="false" title="资料设置" aria-label="资料设置">
          ${glyph("M4 7h5m4 0h7M4 17h8m4 0h4M9 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0zm3 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0z")}
          <span class="write-caption">设置</span>
        </button>
        <button id="write-save" aria-label="保存到本机" aria-keyshortcuts="Meta+s Control+s" title="保存到本机 (⌘S / Ctrl+S)">保存<span class="write-caption">到本机</span></button>
      </div>
    </header>
    <div class="write-stage">
      <div class="write-sheet">
        <textarea class="write-title" rows="1" aria-label="标题" dir="auto" spellcheck="false"></textarea>
        <div class="write-toolbar" hidden>
          <div class="write-modes" role="group" aria-label="Markdown 视图">
            <button data-write-view="source" aria-pressed="true">编辑</button>
            <button data-write-view="live" aria-pressed="false">实时预览</button>
            <button data-write-view="preview" aria-pressed="false">排版预览</button>
          </div>
          <label class="write-insert">＋ 公式
            <select aria-label="插入 LaTeX 公式" data-write-formula>
              <option value="" disabled selected>插入 LaTeX 公式</option>
              <option value="inline">行内公式　$…$</option>
              <option value="display">独立公式　$$…$$</option>
              <option value="matrix">矩阵</option>
              <option value="aligned">多行对齐</option>
            </select>
          </label>
        </div>
        <div class="write-canvas">
          <textarea class="write-body" aria-label="正文" dir="auto"></textarea>
          <article class="markdown-body" tabindex="0" aria-label="排版预览" hidden></article>
        </div>
      </div>
      <aside id="write-panel" class="write-panel" aria-label="资料设置" hidden>
        <div class="write-row"><h2>资料设置</h2><button id="write-dismiss" aria-label="收起设置">${glyph("M5 5l14 14M5 19 19 5")}</button></div>
        <div class="write-row write-format">
          <label class="write-pin"><input id="write-markdown" type="checkbox"><span>Markdown 排版<small>支持 LaTeX 公式</small></span></label>
          <button id="write-copy" type="button" aria-live="polite">复制全文</button>
        </div>
        <div class="write-category">
          <div class="write-row">
            <label for="write-category">资源分类</label>
            <span class="category-actions">
              <button id="write-add-category" aria-haspopup="dialog">+ 添加分类</button>
              <button data-delete-category aria-haspopup="dialog">删除分类</button>
            </span>
          </div>
          <select id="write-category"></select>
        </div>
        <div id="write-tags"></div>
        <label>关键词<input id="write-keys" type="text" autocomplete="off" placeholder="例如 Python、统计学"></label>
        <label><span id="write-desc-label">摘要</span><textarea id="write-desc" rows="4" placeholder="留空时使用正文开头"></textarea></label>
        <label>资源状态<select id="write-visibility">
          <option value="published">已发布 · 随网站发布</option>
          <option value="draft">草稿 · 仅本机</option>
          <option value="archived">已归档 · 仅本机</option>
        </select></label>
        <label class="write-pin"><input id="write-pinned" type="checkbox">置顶这份资源</label>
        <details class="write-release">
          <summary>时间与版本</summary>
          <label>发布日期<input id="write-date" type="date" min="0001-01-01" max="9999-12-31">
            <small>留空沿用创建日期。此项只影响显示。</small></label>
          <label>版本号<input id="write-version" maxlength="48" placeholder="v1.0"></label>
          <label>更新说明（随当前版本公开）<textarea id="write-note" rows="3" maxlength="2000"></textarea></label>
          <small>保存后可在资源管理中查看或恢复历史版本。</small>
        </details>
        <p>可只写一种语言。发布后，访客可以在线阅读或下载 TXT 文件。</p>
        <button id="write-reset">舍弃未保存的修改</button>
      </aside>
    </div>
    <footer class="write-foot">
      <span id="write-status" role="status"></span>
      <span id="write-count"></span>
      <div class="write-tools">
        <select id="write-type" aria-label="写作字体">
          <option value="sans">系统字体</option>
          <option value="serif">宋体 / Georgia</option>
          <option value="mono">等宽</option>
        </select>
        <button id="write-less" aria-label="缩小字号">A−</button>
        <span id="write-size"></span>
        <button id="write-more" aria-label="放大字号">A+</button>
        <button id="write-night" aria-label="切换深浅色"></button>
      </div>
    </footer>
    <button id="write-exit">${glyph("M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5")}退出专注</button>
    <p id="write-alert" role="alert" hidden></p>
    <p id="write-saved" role="status" hidden>已保存到本机</p>`;
  document.body.append(dialog);
  const $ = selector => dialog.querySelector(selector);
  const controls = $("#write-panel");
  const status = $("#write-status");
  const message = $("#write-alert");
  const saveButton = $("#write-save");
  const cat = $("#write-category");
  const picker = resourceCategoryPicker(cat, $("#write-add-category"), categories, removal);
  const tagPicker = resourceTagPicker($("#write-tags"), tags, item?.tags, () => {
    $("#write-tags").dispatchEvent(new Event("input", { bubbles: true }));
  });
  const keywords = $("#write-keys");
  const formatted = $("#write-markdown");
  const copy = $("#write-copy");
  let view = "source", previewTimer;
  const pinned = $("#write-pinned");
  const desc = $("#write-desc");
  const sizeMenu = $("#write-type");
  const narrow = matchMedia("(max-width: 879px)");
  const darkMode = matchMedia("(prefers-color-scheme: dark)");
  const prefix = project + ".writing.";
  let key = prefix + (item ? "entry." + item.id : "new");
  let editVersion = 0, feedbackTimer;
  let lang = "zh", timer, countTimer, saving = false, changed = false, cached = false;
  const id = item?.id || crypto.randomUUID();
  let base = item;
  const load = name => {
    try { return JSON.parse(localStorage.getItem(name)); } catch { return null; }
  };
  const clearCache = () => { try { localStorage.removeItem(key); } catch {} };
  const settings = load(prefix + "appearance") || {};
  const languageButtons = dialog.querySelectorAll("[data-write-lang]");
  const sheets = { zh: $(".write-sheet"), en: $(".write-sheet").cloneNode(true) };
  controls.before(sheets.en);
  const titles = {}, bodies = {}, descriptions = {};
  for (const code of ["zh", "en"]) {
    const english = code === "en";
    sheets[code].lang = english ? "en" : "zh-CN";
    titles[code] = sheets[code].querySelector(".write-title");
    bodies[code] = sheets[code].querySelector(".write-body");
    titles[code].placeholder = english ? "Title" : "标题";
    bodies[code].placeholder = english ? "Start writing…" : "开始写作…";
    titles[code].onkeydown = event => {
      if (event.key === "Enter" && !event.isComposing) {
        event.preventDefault();
        bodies[code].focus();
      }
    };
    titles[code].oninput = resizeTitle;
    bodies[code].onscroll = () => {
      if (lang === code && view === "live") syncPreview();
    };
    const insert = sheets[code].querySelector("[data-write-formula]");
    insert.onchange = () => {
      insertFormula(insert.value);
      insert.value = "";
    };
  }
  function resizeTitle() {
    const title = titles[lang];
    title.style.height = "auto";
    title.style.height = title.scrollHeight + "px";
  }
  function insertFormula(kind) {
    const field = bodies[lang];
    const start = field.selectionStart, end = field.selectionEnd;
    const selection = field.value.slice(start, end);
    const samples = {
      inline: "x^2",
      display: "E = mc^2",
      matrix: String.raw`\begin{bmatrix}
  a & b \\
  c & d
\end{bmatrix}`,
      aligned: String.raw`\begin{aligned}
  f(x) &= x^2 + 2x + 1 \\
       &= (x+1)^2
\end{aligned}`
    };
    const formula = selection || samples[kind];
    const inline = kind === "inline";
    const before = inline ? "$" : (start && field.value[start - 1] !== "\n" ? "\n" : "") + "$$\n";
    const after = inline ? "$" : "\n$$" + (field.value[end] === "\n" ? "" : "\n");
    field.focus({ preventScroll: true });
    // Native text insertion keeps the user's undo history where supported.
    if (!document.execCommand?.("insertText", false, before + formula + after)) {
      field.setRangeText(before + formula + after, start, end);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
    field.setSelectionRange(start + before.length, start + before.length + formula.length);
  }
  function syncPreview() {
    const field = bodies[lang];
    const article = sheets[lang].querySelector("article");
    const range = field.scrollHeight - field.clientHeight;
    const progress = range > 0 ? field.scrollTop / range : field.selectionStart / (field.value.length || 1);
    article.scrollTop = progress * (article.scrollHeight - article.clientHeight);
  }
  function renderPreview() {
    const article = sheets[lang].querySelector("article");
    const text = bodies[lang].value;
    article.classList.toggle("write-empty", !text);
    article.replaceChildren(text ? resourceTypes.markdown(text, { language: "zh", editing: true })
      : "行内公式用 $x^2$，独立公式用 $$E = mc^2$$。");
    if (view === "live") syncPreview();
    else article.scrollTop = 0;
  }
  function viewMode(next) {
    clearTimeout(previewTimer);
    view = formatted.checked ? next : "source";
    const sheet = sheets[lang];
    sheet.dataset.view = view;
    $(".write-kind").textContent = formatted.checked ? "Markdown" : "纯文本";
    sheet.querySelector(".write-toolbar").hidden = !formatted.checked;
    sheet.querySelector(".write-insert").hidden = view === "preview";
    for (const option of sheet.querySelectorAll("[data-write-view]")) {
      option.setAttribute("aria-pressed", String(option.dataset.writeView === view));
    }
    bodies[lang].hidden = view === "preview";
    sheet.querySelector("article").hidden = view === "source";
    resizeTitle();
    if (view !== "source") renderPreview();
  }
  function focusBody() {
    (view === "preview" ? sheets[lang].querySelector("article") : bodies[lang]).focus({ preventScroll: true });
  }
  for (const button of dialog.querySelectorAll("[data-write-view]")) {
    button.onclick = () => {
      viewMode(button.dataset.writeView);
      focusBody();
    };
  }
  formatted.onchange = () => viewMode("live");
  copy.onclick = async () => {
    const text = bodies[lang].value;
    copy.textContent = !text ? "正文为空" : await resourceTypes.copy(text) ? "已复制" : "复制失败";
    setTimeout(() => { copy.textContent = "复制全文"; }, 1700);
  };
  function count() {
    const raw = bodies[lang].value;
    const chars = (raw.match(/\S/gu) || []).length;
    const words = (raw.match(/[\p{L}\p{N}]+(?:['’–-][\p{L}\p{N}]+)*/gu) || []).length;
    const paras = raw.trim() ? raw.trim().split(/\n\s*\n/).length : 0;
    $("#write-count").textContent = (lang === "en" ? words.toLocaleString() + " 词" : chars.toLocaleString() + " 字") +
      " · " + paras.toLocaleString() + " 段";
  }
  function switchLanguage(code) {
    lang = code;
    for (const option of languageButtons) {
      const name = option.dataset.writeLang;
      const active = name === code;
      option.setAttribute("aria-pressed", String(active));
      sheets[name].hidden = !active;
      titles[name].id = active ? "write-title" : "";
      bodies[name].id = active ? "write-body" : "";
    }
    desc.value = descriptions[code];
    viewMode(view);
    $("#write-desc-label").textContent = code === "en" ? "摘要 · English" : "摘要 · 中文";
    count();
  }
  function restore(record, newCategory, pendingTags, pendingText) {
    for (const code of ["zh", "en"]) {
      titles[code].value = record?.title?.[code] || "";
      bodies[code].value = record?.text?.[code] || "";
      descriptions[code] = record?.description?.[code] || "";
      bodies[code].scrollTop = 0;
    }
    pinned.checked = record?.pinned === true;
    $("#write-visibility").value = record?.status || (item ? "published" : defaultStatus);
    formatted.checked = record?.markdown === true;
    view = formatted.checked ? "live" : "source";
    picker.reset(record?.category, newCategory);
    tagPicker.reset(record?.tags, pendingTags, pendingText);
    keywords.value = record?.keywords || "";
    $("#write-version").value = record?.version || "v1.0";
    $("#write-date").value = record?.publishedOn || "";
    $("#write-note").value = record?.versionNote || "";
  }
  function read() {
    const values = pair => ({ zh: pair.zh.value, en: pair.en.value });
    const ids = tagPicker.ids();
    return { id, kind: "text", title: values(titles), text: values(bodies), ...(ids.length ? { tags: ids } : {}),
      status: $("#write-visibility").value,
      version: $("#write-version").value.trim() || "v1.0", publishedOn: $("#write-date").value,
      versionNote: $("#write-note").value.trim(), ...(item?.historyPublic ? { historyPublic: true } : {}),
      ...(formatted.checked ? { markdown: true } : {}),
      description: { ...descriptions }, category: cat.value, keywords: keywords.value, pinned: pinned.checked };
  }
  function setState(text, state = "") {
    status.textContent = text;
    status.dataset.state = state;
  }
  function backup() {
    clearTimeout(timer);
    if (!changed || cached) return;
    try {
      const pendingTags = Object.fromEntries(Object.entries(tagPicker.labels())
        .filter(([id]) => !Object.hasOwn(removal.saved.resourceTags, id)));
      const baseLabels = base && { category: base.category || "other", tags: base.tags || [] };
      const release = { version: base?.version || "v1.0", publishedOn: base?.publishedOn || "", versionNote: base?.versionNote || "" };
      localStorage.setItem(key, JSON.stringify({ record: read(), lang, baseLabels, release, newCategory: picker.newCategory(),
        pendingTags, pendingText: tagPicker.pendingText() }));
      cached = true;
      setState("草稿已暂存于此浏览器", "draft");
    } catch {
      setState("无法暂存，请保存到本机", "draft");
    }
  }
  function warn(text) {
    message.textContent = text;
    message.hidden = !text;
  }
  function setOptions(open) {
    controls.hidden = !open;
    $("#write-options").setAttribute("aria-expanded", String(open));
    sheets[lang].inert = open && narrow.matches;
    resizeTitle();
  }
  function layout() { setOptions(!controls.hidden); }
  function focusMode(active) {
    dialog.toggleAttribute("data-focus", active);
    setOptions(false);
    focusBody();
  }
  function appearance(save = true) {
    if (!["serif", "sans", "mono"].includes(settings.type)) settings.type = "sans";
    if (!Number.isInteger(settings.size) || settings.size < 15 || settings.size > 28) settings.size = 19;
    const night = typeof settings.night === "boolean" ? settings.night : darkMode.matches;
    sizeMenu.value = dialog.dataset.type = settings.type;
    dialog.style.setProperty("--body-size", settings.size + "px");
    $("#write-less").disabled = settings.size <= 15;
    $("#write-more").disabled = settings.size >= 28;
    $("#write-size").textContent = settings.size;
    dialog.toggleAttribute("data-night", night);
    $("#write-night").innerHTML = night ? sun : moon;
    $("#write-night").title = night ? "切换到浅色模式" : "切换到深色模式";
    $("#write-night").setAttribute("aria-pressed", String(night));
    if (save) try { localStorage.setItem(prefix + "appearance", JSON.stringify(settings)); } catch {}
  }
  function syncTheme() { appearance(false); }
  function onInput(event) {
    if (event.target === sizeMenu || event.target.matches("[data-write-formula]")) return;
    if (event.target === bodies[lang] && view === "live") {
      clearTimeout(previewTimer);
      previewTimer = setTimeout(renderPreview, 110);
    }
    editVersion++;
    $("#write-saved").hidden = true;
    if (event.target === desc) descriptions[lang] = desc.value;
    warn("");
    clearTimeout(timer);
    clearTimeout(countTimer);
    changed = true;
    cached = false;
    setState("正在输入…");
    countTimer = setTimeout(count, 130);
    timer = setTimeout(backup, 500);
  }
  async function save() {
    if (saving) return;
    if (!$("#write-date").validity.valid) {
      setOptions(true);
      $(".write-release").open = true;
      $("#write-date").reportValidity();
      return;
    }
    tagPicker.commit();
    const record = read();
    for (const [field, label] of [["title", "标题"], ["text", "正文"]]) {
      if (record.status !== "published" && [...Object.values(record.title), ...Object.values(record.text)].some(v => v.trim())) break;
      if (Object.values(record[field]).some(value => value.trim())) continue;
      setOptions(false);
      if (view === "preview") viewMode("source");
      warn("请填写" + label + "后再保存。");
      (field === "title" ? titles : bodies)[lang].focus();
      return;
    }
    for (const code of ["zh", "en"]) {
      record.title[code] = record.title[code].replace(/[\n\r]+/g, " ").trim();
    }
    backup();
    const version = editVersion;
    saving = true;
    $("[data-delete-category]").disabled = true;
    saveButton.disabled = true;
    $("#write-saved").hidden = true;
    setState("正在保存…");
    try {
      await onSave(record, lang, picker.newCategory(), tagPicker.labels());
      clearCache();
      key = prefix + "entry." + id;
      base = record;
      // Keep the text field focused. Typing during a save belongs to the next draft.
      if (version !== editVersion) {
        cached = false;
        backup();
        return;
      }
      changed = cached = false;
      for (const code of ["zh", "en"]) {
        if (titles[code].value !== record.title[code]) titles[code].value = record.title[code];
      }
      resizeTitle();
      const message = record.status === "draft" ? "已存入草稿箱" : record.status === "archived" ? "已归档" : "已保存到本机";
      setState(message, "saved");
      warn("");
      if (dialog.hasAttribute("data-focus")) {
        clearTimeout(feedbackTimer);
        $("#write-saved").textContent = message;
        $("#write-saved").hidden = false;
        feedbackTimer = setTimeout(() => { $("#write-saved").hidden = true; }, 1500);
      }
    } catch (error) {
      setState("未保存到本机", "draft");
      warn(error.message);
    } finally {
      saving = false;
      $("[data-delete-category]").disabled = false;
      saveButton.disabled = false;
    }
  }
  function leave() {
    if (saving) return;
    backup();
    if (changed && !cached && !confirm("浏览器无法暂存，退出会丢失未保存的内容。仍要退出吗？")) return;
    clearTimeout(countTimer);
    clearTimeout(feedbackTimer);
    clearTimeout(previewTimer);
    window.removeEventListener("resize", layout);
    window.removeEventListener("beforeunload", guard);
    window.removeEventListener("pagehide", backup);
    darkMode.removeEventListener("change", syncTheme);
    document.removeEventListener("visibilitychange", backup);
    dialog.close();
    dialog.remove();
    if (changed && cached) onDraft?.(base);
  }
  function guard(event) {
    backup();
    if (changed && !cached) {
      event.preventDefault();
      event.returnValue = "";
    }
  }
  dialog.oninput = onInput;
  for (const option of languageButtons) option.onclick = () => {
    switchLanguage(option.dataset.writeLang);
    layout();
    if (controls.hidden) {
      if (titles[lang].value || view === "preview") focusBody();
      else titles[lang].focus();
    }
  };
  $("#write-options").onclick = () => setOptions(controls.hidden);
  $("#write-dismiss").onclick = () => { setOptions(false); focusBody(); };
  $("#write-focus").onclick = () => focusMode(true);
  $("#write-exit").onclick = () => focusMode(false);
  $("#write-back").onclick = leave;
  $("#write-night").onclick = () => {
    settings.night = !dialog.hasAttribute("data-night");
    if (settings.night === darkMode.matches) delete settings.night;
    appearance();
  };
  $("#write-more").onclick = () => { settings.size++; appearance(); };
  $("#write-less").onclick = () => { settings.size--; appearance(); };
  sizeMenu.onchange = () => { settings.type = sizeMenu.value; appearance(); };
  saveButton.onclick = save;
  $("#write-reset").onclick = () => {
    if (saving || !confirm("舍弃这篇资料所有未保存的修改？已保存的版本会保留。")) return;
    clearTimeout(timer);
    clearCache();
    changed = cached = false;
    restore(base);
    switchLanguage(lang);
    warn("");
    setState(base ? "已保存到本机" : "新建纯文本");
    setOptions(false);
    titles[lang].focus();
  };
  dialog.oncancel = event => {
    event.preventDefault();
    if (dialog.hasAttribute("data-focus")) focusMode(false);
    else if (!controls.hidden) setOptions(false);
    else leave();
  };
  dialog.onkeydown = event => {
    if (event.isComposing || !(event.metaKey || event.ctrlKey)) return;
    if (event.key.toLowerCase() === "s") {
      event.preventDefault();
      event.stopPropagation();
      save();
    }
  };
  window.addEventListener("resize", layout);
  window.addEventListener("beforeunload", guard);
  window.addEventListener("pagehide", backup);
  darkMode.addEventListener("change", syncTheme);
  document.addEventListener("visibilitychange", backup);
  const recovery = load(key);
  const restored = recovery?.record?.kind === "text";
  const source = restored ? recovery.record : item;
  if (restored && item) {
    // Recovering an older browser draft must not expose a newly hidden entry.
    if (item.status === "archived" || item.status === "draft" || !source.status) source.status = item.status;
    for (const key of ["version", "publishedOn", "versionNote"]) {
      if (!recovery.release || source[key] === recovery.release[key]) source[key] = item[key];
    }
    // The manager may have moved the resource or merged tags while the draft was closed.
    const previous = recovery.baseLabels;
    if (!recovery.newCategory && (source.category === previous?.category || !Object.hasOwn(categories, source.category))) {
      source.category = item.category;
    }
    const selected = source.tags || [];
    const current = item.tags || [];
    if (previous) {
      // Replay only the writer's additions and removals on the current assignments.
      source.tags = current.filter(id => !previous.tags.includes(id) || selected.includes(id));
      source.tags.push(...selected.filter(id => !previous.tags.includes(id) || recovery.pendingTags?.[id]));
    } else if (!recovery.pendingTags || selected.some(id => !Object.hasOwn(tags, id) && !recovery.pendingTags[id])) {
      // Older drafts lack a baseline. Keep current tags if the draft predates tags or has stale IDs.
      source.tags = [...current, ...selected];
    }
  }
  restore(source, restored ? recovery.newCategory : undefined, recovery?.pendingTags, recovery?.pendingText);
  changed = cached = restored;
  setState(restored ? "已恢复浏览器草稿" : item ? "已打开本机资料" : "新建纯文本", restored ? "draft" : "");
  appearance(false);
  dialog.showModal();
  switchLanguage(restored ? recovery.lang === "en" ? "en" : "zh" : !source?.text?.zh && source?.text?.en ? "en" : "zh");
  (titles[lang].value ? bodies : titles)[lang].focus();
}
