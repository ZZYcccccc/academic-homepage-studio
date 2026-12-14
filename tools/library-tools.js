// Local editor only. Nothing in this dialog publishes, deletes or overwrites a resource.
function showLibraryTools({ data, saved, readFile, check, nameOf, reveal, importRows }) {
  const dialog = document.createElement("dialog");
  dialog.id = "library-tools";
  dialog.setAttribute("aria-labelledby", "library-tools-title");
  const rows = data.resources.filter(row => row.status !== "trashed");
  const files = rows.filter(row => row.file && !/^https?:/i.test(row.file));
  const links = rows.filter(row => row.kind === "link" && row.url);
  const savedLinks = new Map(saved.resources.filter(row => row.kind === "link" && row.status !== "trashed")
    .map(row => [row.id, row.url]));
  dialog.innerHTML = `
    <header><h2 id="library-tools-title">资源工具</h2>
      <button class="icon" data-tools-close aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </header>
    <nav aria-label="选择工具">
      <button data-tool="duplicates" aria-pressed="true">重复文件</button>
      <button data-tool="links" aria-pressed="false">检查链接</button>
      <button data-tool="transfer" aria-pressed="false">导入导出</button>
    </nav>
    <div data-panel="duplicates">
      <p>按文件内容比对 ${files.length} 份本机附件，包括草稿和归档。文件名不同也能识别，仅列出结果。</p>
      <button class="primary" data-check-files>检测重复文件</button>
    </div>
    <div data-panel="links" hidden>
      <p>检查时会访问已保存的外链目标，包括草稿和归档。共 ${links.length} 份外链，未保存的网址和非公网地址会跳过。需要登录或访问受限时，结果显示为「无法确认」。</p>
      <button class="primary" data-check-links>开始检查</button>
    </div>
    <div data-panel="transfer" hidden>
      <p>资源数据包包含当前列表、草稿、归档、分类、标签和附件，含未保存的修改。回收站和历史版本不包含在内。请妥善保管 JSON 文件。</p>
      <div class="tool-actions">
        <button class="primary" data-export-resources>导出资源数据</button>
        <button class="outline" data-import-resources>导入资源数据</button>
        <input type="file" accept=".json,application/json" data-import-file hidden>
      </div>
      <p>只接受本工具导出的 JSON。导入时会创建新草稿，合并分类和标签，保留原有资源。单个附件最多 50 MB，附件合计最多 90 MB。</p>
    </div>
    <p role="status" aria-live="polite"></p>
    <div class="tool-results"></div>
    <button class="primary" data-accept-import hidden>导入到草稿箱</button>`;
  document.body.append(dialog);
  const el = selector => dialog.querySelector(selector);
  const status = el('[role="status"]');
  const list = el(".tool-results");
  const accept = el("[data-accept-import]");
  const input = el("[data-import-file]");
  const buttons = [...dialog.querySelectorAll("nav button, [data-panel] button")];
  let pending;
  function clear() {
    pending = null;
    accept.hidden = true;
    status.textContent = "";
    status.classList.remove("danger");
    list.replaceChildren();
    input.value = "";
  }
  const stop = () => {
    if (!dialog.open) throw new Error("已取消");
  };
  async function run(task) {
    clear();
    for (const button of buttons) button.disabled = true;
    try {
      await task();
    } catch (error) {
      status.textContent = error.message || "操作未完成，请重试。";
      status.classList.add("danger");
    } finally {
      for (const button of buttons) button.disabled = false;
    }
  }
  for (const button of dialog.querySelectorAll("[data-tool]")) {
    button.onclick = () => {
      clear();
      for (const tab of dialog.querySelectorAll("[data-tool]")) tab.setAttribute("aria-pressed", String(tab === button));
      for (const panel of dialog.querySelectorAll("[data-panel]")) panel.hidden = button.dataset.tool !== panel.dataset.panel;
    };
  }
  function result(item, text, warning = false) {
    const button = document.createElement("button");
    button.type = "button";
    const label = document.createElement("span");
    label.textContent = nameOf(item);
    const detail = document.createElement("small");
    detail.textContent = text;
    if (warning) detail.className = "danger";
    button.append(label, detail);
    button.title = "定位这份资源";
    button.onclick = () => { dialog.close(); reveal(item); };
    list.append(button);
  }
  el("[data-tools-close]").onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  el("[data-check-files]").onclick = () => run(async () => {
    const hashes = new Map();
    const groups = new Map();
    const missing = [];
    for (const [index, item] of files.entries()) {
      stop();
      status.textContent = `正在比对 ${index + 1} / ${files.length}…`;
      if (!hashes.has(item.file)) {
        try {
          const bytes = await readFile(item);
          const digest = await crypto.subtle.digest("SHA-256", bytes);
          hashes.set(item.file, new Uint8Array(digest).join("-"));
        } catch {
          missing.push(item);
          continue;
        }
      }
      const key = hashes.get(item.file);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    const duplicates = [...groups.values()].filter(group => group.length > 1);
    status.textContent = (duplicates.length ? `找到 ${duplicates.length} 组相同附件。点按结果定位资料。` :
      files.length ? "可读取的附件中没有重复文件。" : "暂无本机附件。") + (missing.length ? `另有 ${missing.length} 份无法读取。` : "");
    duplicates.forEach((group, index) => {
      for (const item of group) result(item, `第 ${index + 1} 组 · ${item.filename || item.file.split("/").pop()}`);
    });
    for (const item of missing) result(item, "无法读取", true);
  });
  el("[data-check-links]").onclick = () => run(async () => {
    const labels = { ok: "可访问", broken: "已失效", uncertain: "无法确认", skipped: "已跳过" };
    const cache = new Map();
    let broken = 0, unknown = 0;
    for (const [index, item] of links.entries()) {
      stop();
      status.textContent = `正在检查 ${index + 1} / ${links.length}…`;
      const eligible = item.url === savedLinks.get(item.id);
      if (eligible && !cache.has(item.url)) cache.set(item.url, await check(item.id));
      const { state, code } = eligible ? cache.get(item.url) : { state: "skipped" };
      if (state === "broken") broken++;
      else if (state !== "ok") unknown++;
      result(item, labels[state] + (code ? " · " + code : eligible ? "" : " · 待保存"), state === "broken");
    }
    status.textContent = links.length
      ? `共 ${links.length} 份，失效 ${broken} 份，无法确认或跳过 ${unknown} 份。点按结果可编辑。` : "暂无外部链接。";
  });
  el("[data-export-resources]").onclick = () => run(async () => {
    status.textContent = "正在整理资源和附件…";
    const text = await resourceTransfer.pack(data, row => { stop(); return readFile(row); });
    stop();
    const link = document.createElement("a");
    link.download = "homepage-resources-" + new Date().toISOString().slice(0, 10) + ".json";
    link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    dialog.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    status.textContent = `已导出 ${rows.length} 份资源。该文件仅供本机备份和迁移使用。`;
  });
  el("[data-import-resources]").onclick = () => input.click();
  input.onchange = () => {
    const file = input.files[0];
    if (!file) return;
    run(async () => {
      if (file.size > resourceTransfer.maxBytes) throw Error("数据文件超过 128 MB。");
      status.textContent = "正在校验数据…";
      pending = resourceTransfer.unpack(await file.text(), data);
      stop();
      status.textContent = `将添加 ${pending.resources.length} 份草稿、${pending.files.size} 个附件。已有资源和分享链接保持不变。`;
      accept.hidden = false;
    });
  };
  accept.onclick = () => {
    try {
      importRows(pending);
      dialog.close();
    } catch (error) {
      status.classList.add("danger");
      status.textContent = error.message;
    }
  };
  dialog.showModal();
}
