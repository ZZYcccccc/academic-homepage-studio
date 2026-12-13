// Only loaded by the local editor. A draft is never part of the site until explicitly saved.
function openTextWriter({ item, categories, project, onSave, onDraft }) {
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
        <span class="write-kind">纯文本资料</span>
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
        <textarea class="write-body" aria-label="正文" dir="auto"></textarea>
      </div>
      <aside id="write-panel" class="write-panel" aria-label="资料设置" hidden>
        <div class="write-row"><h2>资料设置</h2><button id="write-dismiss" aria-label="收起设置">${glyph("M5 5l14 14M5 19 19 5")}</button></div>
        <label>资源分类<select id="write-category"></select></label>
        <label>关键词<input id="write-keys" type="text" autocomplete="off"></label>
        <label><span id="write-desc-label">摘要</span><textarea id="write-desc" rows="4" placeholder="留空时使用正文开头"></textarea></label>
        <label class="write-pin"><input id="write-pinned" type="checkbox">置顶这份资源</label>
        <p>只写一种语言也可以。发布后访客可以在线阅读，或下载当前语言的 TXT 正文。</p>
        <button id="write-reset">舍弃未保存的修改</button>
      </aside>
    </div>
    <footer class="write-foot">
      <span id="write-status" role="status"></span>
      <span id="write-count"></span>
      <div class="write-tools">
        <select id="write-type" aria-label="写作字体">
          <option value="serif">宋体 / Georgia</option>
          <option value="sans">无衬线</option>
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
  const keywords = $("#write-keys");
  const pinned = $("#write-pinned");
  const desc = $("#write-desc");
  const sizeMenu = $("#write-type");
  const narrow = matchMedia("(max-width: 879px)");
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
  }
  for (const [value, label] of Object.entries(categories)) {
    cat.add(new Option(label.zh || label.en || value, value));
  }

  function resizeTitle() {
    const title = titles[lang];
    title.style.height = "auto";
    title.style.height = title.scrollHeight + "px";
  }
  function count() {
    const raw = bodies[lang].value;
    const chars = (raw.match(/\S/gu) || []).length;
    const words = (raw.match(/[\p{L}\p{N}]+(?:['’–-][\p{L}\p{N}]+)*/gu) || []).length;
    const paras = raw.trim() ? raw.trim().split(/\n\s*\n/).length : 0;
    $("#write-count").textContent = (lang === "en" ? words.toLocaleString() + " 词" : chars.toLocaleString() + " 字") +
      "　·　" + paras.toLocaleString() + " 段";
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
    $("#write-desc-label").textContent = code === "en" ? "摘要 · English" : "摘要 · 中文";
    resizeTitle();
    count();
  }
  function restore(record) {
    for (const code of ["zh", "en"]) {
      titles[code].value = record?.title?.[code] || "";
      bodies[code].value = record?.text?.[code] || "";
      descriptions[code] = record?.description?.[code] || "";
      bodies[code].scrollTop = 0;
    }
    pinned.checked = record?.pinned === true;
    cat.value = Object.hasOwn(categories, record?.category) ? record.category : "other";
    keywords.value = record?.keywords || "";
  }
  function read() {
    const values = pair => ({ zh: pair.zh.value, en: pair.en.value });
    return { id, kind: "text", title: values(titles), text: values(bodies),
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
      localStorage.setItem(key, JSON.stringify({ record: read(), lang }));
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
    bodies[lang].focus({ preventScroll: true });
  }
  function appearance(save = true) {
    if (!["serif", "sans", "mono"].includes(settings.type)) settings.type = "serif";
    if (!Number.isInteger(settings.size) || settings.size < 15 || settings.size > 28) settings.size = 19;
    if (typeof settings.night !== "boolean") settings.night = matchMedia("(prefers-color-scheme: dark)").matches;
    sizeMenu.value = dialog.dataset.type = settings.type;
    dialog.style.setProperty("--body-size", settings.size + "px");
    $("#write-less").disabled = settings.size <= 15;
    $("#write-more").disabled = settings.size >= 28;
    $("#write-size").textContent = settings.size;
    dialog.toggleAttribute("data-night", settings.night);
    $("#write-night").innerHTML = settings.night ? sun : moon;
    $("#write-night").title = settings.night ? "浅色模式" : "深色模式";
    if (save) try { localStorage.setItem(prefix + "appearance", JSON.stringify(settings)); } catch {}
  }
  function onInput(event) {
    if (event.target === sizeMenu) return;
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
    const record = read();
    for (const [field, label] of [["title", "标题"], ["text", "正文"]]) {
      if (Object.values(record[field]).some(value => value.trim())) continue;
      setOptions(false);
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
    saveButton.disabled = true;
    $("#write-saved").hidden = true;
    setState("正在保存…");
    try {
      await onSave(record, lang);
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
      setState("已保存到本机", "saved");
      warn("");
      if (dialog.hasAttribute("data-focus")) {
        clearTimeout(feedbackTimer);
        $("#write-saved").hidden = false;
        feedbackTimer = setTimeout(() => { $("#write-saved").hidden = true; }, 1500);
      }
    } catch (error) {
      setState("未保存到本机", "draft");
      warn(error.message);
    } finally {
      saving = false;
      saveButton.disabled = false;
    }
  }
  function leave() {
    if (saving) return;
    backup();
    if (changed && !cached && !confirm("浏览器无法暂存，退出会丢失未保存的内容。仍要退出吗？")) return;
    clearTimeout(countTimer);
    clearTimeout(feedbackTimer);
    window.removeEventListener("resize", layout);
    window.removeEventListener("beforeunload", guard);
    window.removeEventListener("pagehide", backup);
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
    if (controls.hidden) (titles[lang].value ? bodies : titles)[lang].focus();
  };
  $("#write-options").onclick = () => setOptions(controls.hidden);
  $("#write-dismiss").onclick = () => { setOptions(false); bodies[lang].focus(); };
  $("#write-focus").onclick = () => focusMode(true);
  $("#write-exit").onclick = () => focusMode(false);
  $("#write-back").onclick = leave;
  $("#write-night").onclick = () => { settings.night = !settings.night; appearance(); };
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
  document.addEventListener("visibilitychange", backup);
  const recovery = load(key);
  const restored = recovery?.record?.kind === "text";
  const source = restored ? recovery.record : item;
  restore(source);
  changed = cached = restored;
  setState(restored ? "已恢复浏览器草稿" : item ? "已打开本机资料" : "新建纯文本", restored ? "draft" : "");
  appearance(false);
  dialog.showModal();
  switchLanguage(restored ? recovery.lang === "en" ? "en" : "zh" : !source?.text?.zh && source?.text?.en ? "en" : "zh");
  (titles[lang].value ? bodies : titles)[lang].focus();
}
