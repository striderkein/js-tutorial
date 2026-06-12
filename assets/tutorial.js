/* ================================================================
   ゼロからのJavaScriptノート — デモ実行・進捗管理
   ビルドツールなし。このファイルを <script defer> で読むだけ。
   ================================================================ */

(function () {
  "use strict";

  /* ---------- 値の表示用フォーマット ---------- */

  function format(value) {
    if (typeof value === "string") return value;
    if (value === null) return "null";
    if (value === undefined) return "undefined";
    if (typeof value === "function") {
      return "ƒ " + (value.name || "(無名関数)");
    }
    try {
      return JSON.stringify(value, null, 1).replace(/\n\s*/g, " ");
    } catch (e) {
      return String(value);
    }
  }

  function appendLine(consoleEl, parts, kind) {
    var line = document.createElement("span");
    line.textContent = parts.map(format).join(" ") + "\n";
    if (kind) line.className = "log-" + kind;
    consoleEl.appendChild(line);
  }

  /* ---------- JS デモ: console を捕まえて実行 ---------- */

  function runJsDemo(code, consoleEl) {
    consoleEl.textContent = "";
    var fakeConsole = {
      log: function () { appendLine(consoleEl, [].slice.call(arguments)); },
      error: function () { appendLine(consoleEl, [].slice.call(arguments), "error"); },
      warn: function () { appendLine(consoleEl, [].slice.call(arguments), "warn"); },
      info: function () { appendLine(consoleEl, [].slice.call(arguments), "info"); }
    };
    try {
      // async/await もそのまま書けるように非同期関数として実行する
      var AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
      var fn = new AsyncFunction("console", '"use strict";\n' + code);
      fn(fakeConsole).catch(function (err) {
        appendLine(consoleEl, ["エラー: " + err.message], "error");
      });
    } catch (err) {
      appendLine(consoleEl, ["エラー: " + err.message], "error");
    }
  }

  /* ---------- DOM デモ: iframe の中で実行 ---------- */

  var domDemoSeq = 0;

  function runDomDemo(code, iframe, consoleEl) {
    consoleEl.textContent = "";
    var id = "dom-demo-" + (++domDemoSeq);
    iframe.dataset.demoId = id;

    // iframe 内の console.log を親ページに転送する仕掛け
    var bridge =
      "<script>\n" +
      "(function () {\n" +
      "  function send(kind, args) {\n" +
      "    parent.postMessage({ jsNote: true, id: '" + id + "', kind: kind,\n" +
      "      parts: args.map(function (a) { try { return typeof a === 'string' ? a : JSON.stringify(a); } catch (e) { return String(a); } }) }, '*');\n" +
      "  }\n" +
      "  ['log', 'error', 'warn', 'info'].forEach(function (kind) {\n" +
      "    var orig = console[kind];\n" +
      "    console[kind] = function () { send(kind, [].slice.call(arguments)); orig.apply(console, arguments); };\n" +
      "  });\n" +
      "  window.onerror = function (msg) { send('error', ['エラー: ' + msg]); };\n" +
      "})();\n" +
      "<\/script>\n";

    var style =
      "<style>body{font-family:'Zen Kaku Gothic New',sans-serif;padding:14px;color:#2e4063;}" +
      "button{font-family:inherit;cursor:pointer;}</style>";

    iframe.srcdoc = "<!DOCTYPE html><html><head><meta charset='utf-8'>" + style + bridge + "</head><body>" + code + "</body></html>";
  }

  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data || !data.jsNote) return;
    var iframe = document.querySelector('iframe[data-demo-id="' + data.id + '"]');
    if (!iframe) return;
    var consoleEl = iframe.closest(".demo").querySelector(".demo-console");
    if (!consoleEl) return;
    appendLine(consoleEl, data.parts, data.kind === "log" ? null : data.kind);
  });

  /* ---------- デモの組み立て ---------- */

  function autoSize(textarea) {
    textarea.style.height = "auto";
    textarea.style.height = textarea.scrollHeight + 2 + "px";
  }

  document.querySelectorAll(".demo").forEach(function (demo) {
    var textarea = demo.querySelector("textarea");
    var consoleEl = demo.querySelector(".demo-console");
    var runBtn = demo.querySelector(".run");
    var resetBtn = demo.querySelector(".reset");
    var iframe = demo.querySelector("iframe.demo-view");
    var isDom = demo.dataset.mode === "dom";
    if (!textarea || !runBtn) return;

    // 行頭の余計なインデントを落として初期コードを整える
    var initial = textarea.value.replace(/^\n/, "").replace(/\s+$/, "");
    textarea.value = initial;
    autoSize(textarea);

    textarea.addEventListener("input", function () { autoSize(textarea); });

    // Tab キーでスペース2つ
    textarea.addEventListener("keydown", function (e) {
      if (e.key === "Tab") {
        e.preventDefault();
        var s = textarea.selectionStart;
        textarea.setRangeText("  ", s, textarea.selectionEnd, "end");
      }
      // Cmd/Ctrl + Enter で実行
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        runBtn.click();
      }
    });

    runBtn.addEventListener("click", function () {
      if (isDom) {
        runDomDemo(textarea.value, iframe, consoleEl);
      } else {
        runJsDemo(textarea.value, consoleEl);
      }
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        textarea.value = initial;
        autoSize(textarea);
        consoleEl.textContent = "";
        if (iframe) iframe.removeAttribute("srcdoc");
      });
    }
  });

  /* ---------- 進捗 (localStorage) ---------- */

  var KEY_PREFIX = "jsnote-done-";

  // 章ページ: 完了ボタン
  var doneBtn = document.querySelector(".done-btn");
  if (doneBtn) {
    var chapter = doneBtn.dataset.chapter;
    var key = KEY_PREFIX + chapter;

    function render() {
      var done = localStorage.getItem(key) === "1";
      doneBtn.classList.toggle("is-done", done);
      doneBtn.textContent = done ? "✓ この章は読み終えた！" : "この章を読み終えた";
    }

    doneBtn.addEventListener("click", function () {
      var done = localStorage.getItem(key) === "1";
      if (done) localStorage.removeItem(key);
      else localStorage.setItem(key, "1");
      render();
    });

    render();
  }

  // index: 完了マーク
  document.querySelectorAll(".toc-card[data-chapter]").forEach(function (card) {
    if (localStorage.getItem(KEY_PREFIX + card.dataset.chapter) === "1") {
      card.classList.add("is-done");
    }
  });
})();
