// Progressive enhancement for the docs. Every page reads fine without this file.
(function () {
  "use strict";
  var doc = document.getElementById("content");
  if (!doc) return;
  var L = window.NC_I18N || { optional: "Optional", soon: "Coming soon", required: "required", copy: "Copy", copied: "Copied", copy_code: "Copy code", copy_fail: "Could not copy", anchor: "Link to this section" };

  // ---- theme -------------------------------------------------------------
  var root = document.documentElement;
  function isDark() {
    var t = root.getAttribute("data-theme");
    return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  }
  var themeBtn = document.querySelector(".theme-btn");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = isDark() ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("nc-docs-theme", next); } catch (e) {}
      // diagrams are drawn with the theme they loaded in
      if (document.querySelector(".mermaid")) location.reload();
    });
  }

  // ---- mobile menu -------------------------------------------------------
  var menuBtn = document.querySelector(".menu-btn");
  var sidebar = document.getElementById("sidebar");
  function setMenu(open) {
    if (!menuBtn || !sidebar) return;
    sidebar.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  if (menuBtn) {
    menuBtn.addEventListener("click", function () { setMenu(!sidebar.classList.contains("open")); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
    document.addEventListener("click", function (e) {
      if (sidebar.classList.contains("open") && !sidebar.contains(e.target) && !menuBtn.contains(e.target)) setMenu(false);
    });
  }

  // ---- tags: "(coming soon)" and "(optional)" become small labels ---------
  var TAG = /\((optional, coming soon|coming soon|optional)\)/i;
  function tag(text, cls) {
    var s = document.createElement("span");
    s.className = "tag " + cls;
    s.textContent = text;
    return s;
  }
  var walker = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT, {
    acceptNode: function (n) {
      if (!TAG.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
      for (var p = n.parentNode; p && p !== doc; p = p.parentNode) {
        if (/^(PRE|CODE|SCRIPT)$/.test(p.nodeName)) return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  var nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(function (n) {
    var m = TAG.exec(n.nodeValue);
    var before = n.nodeValue.slice(0, m.index).replace(/\s+$/, "");
    var after = n.nodeValue.slice(m.index + m[0].length);
    var frag = document.createDocumentFragment();
    if (before) frag.appendChild(document.createTextNode(before));
    var kind = m[1].toLowerCase();
    if (kind.indexOf("optional") === 0) frag.appendChild(tag(L.optional, "tag-opt"));
    if (kind.indexOf("coming soon") !== -1) frag.appendChild(tag(L.soon, "tag-soon"));
    if (after) frag.appendChild(document.createTextNode(after));
    n.parentNode.replaceChild(frag, n);
  });

  // "required" in a table becomes a label too
  doc.querySelectorAll("td strong").forEach(function (s) {
    if (/^required/i.test(s.textContent.trim())) { s.textContent = L.required; s.classList.add("tag", "tag-req"); }
  });

  // a table row that starts with an arrow is a subsection of the row above it
  doc.querySelectorAll("td:first-child").forEach(function (td) {
    var n = td.firstChild;
    if (n && n.nodeType === 3 && /^\s*↳\s*/.test(n.nodeValue)) {
      n.nodeValue = n.nodeValue.replace(/^\s*↳\s*/, "");
      var arrow = document.createElement("span");
      arrow.className = "sub-arrow";
      arrow.textContent = "↳";
      arrow.setAttribute("aria-hidden", "true");
      td.insertBefore(arrow, td.firstChild);
      td.parentNode.classList.add("sub-row");
    }
  });

  // ---- endpoint headings: method badge + path ----------------------------
  doc.querySelectorAll("h3, h4").forEach(function (h) {
    var code = h.querySelector("code");
    if (!code) return;
    var m = /^(GET|POST|PUT|PATCH|DELETE)\s+(\S.*)$/.exec(code.textContent.trim());
    if (!m) return;
    var badge = document.createElement("span");
    badge.className = "method m-" + m[1].toLowerCase();
    badge.textContent = m[1];
    code.textContent = m[2];
    code.classList.add("path");
    h.insertBefore(badge, code);
  });

  // ---- tables: rounded, scrollable; hide an empty header row --------------
  doc.querySelectorAll("table").forEach(function (t) {
    var head = t.querySelector("thead");
    if (head && Array.prototype.every.call(head.querySelectorAll("th"), function (th) { return !th.textContent.trim(); })) head.remove();
    var wrap = document.createElement("div");
    wrap.className = "tw";
    t.parentNode.insertBefore(wrap, t);
    wrap.appendChild(t);
  });

  // ---- code blocks: copy button -------------------------------------------
  function copyText(text, done) {
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (e) {}
      ta.remove(); done();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }
  function flash(btn, label) {
    var old = btn.dataset.label || btn.textContent;
    btn.dataset.label = old;
    btn.textContent = label;
    setTimeout(function () { btn.textContent = old; }, 1800);
  }
  doc.querySelectorAll("pre").forEach(function (pre) {
    if (pre.querySelector("code.language-mermaid")) return;
    var box = pre.closest(".highlighter-rouge");
    if (!box) {
      box = document.createElement("div");
      box.className = "code";
      pre.parentNode.insertBefore(box, pre);
      box.appendChild(pre);
    }
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "copy";
    btn.textContent = L.copy;
    btn.setAttribute("aria-label", L.copy_code);
    btn.addEventListener("click", function () {
      copyText(pre.textContent.replace(/\n$/, ""), function () { flash(btn, L.copied); });
    });
    box.appendChild(btn);
  });

  // ---- copy the whole page as Markdown ------------------------------------
  var copyPage = document.querySelector(".copy-page");
  if (copyPage) {
    copyPage.addEventListener("click", function () {
      fetch(copyPage.dataset.md).then(function (r) { return r.text(); }).then(function (md) {
        copyText(md, function () { flash(copyPage, L.copied); });
      }, function () { flash(copyPage, L.copy_fail); });
    });
  }

  // ---- heading anchors ----------------------------------------------------
  doc.querySelectorAll("h2[id], h3[id]").forEach(function (h) {
    var a = document.createElement("a");
    a.className = "anchor";
    a.href = "#" + h.id;
    a.textContent = "#";
    a.setAttribute("aria-label", L.anchor);
    h.appendChild(a);
  });

  // ---- a link to a folded section opens it --------------------------------
  function openTarget() {
    var id = decodeURIComponent(location.hash.slice(1));
    var el = id && document.getElementById(id);
    if (el && el.tagName === "DETAILS") { el.open = true; el.scrollIntoView(); }
  }
  addEventListener("hashchange", openTarget);
  openTarget();

  // ---- on this page -------------------------------------------------------
  var toc = document.querySelector(".toc");
  var list = document.getElementById("toc-list");
  if (toc && list) {
    var targets = Array.prototype.slice.call(doc.querySelectorAll("h2[id], details.section[id]"));
    if (targets.length >= 3) {
      var links = [];
      function addItem(el, sub) {
        var src = el.tagName === "DETAILS" ? el.querySelector("summary") : el;
        var clone = src.cloneNode(true);
        clone.querySelectorAll(".tag, .anchor").forEach(function (n) { n.remove(); });
        var li = document.createElement("li");
        if (sub) li.className = "sub";
        var a = document.createElement("a");
        a.href = "#" + el.id;
        a.textContent = clone.textContent.trim();
        li.appendChild(a);
        list.appendChild(li);
        links.push({ el: el, a: a });
      }
      targets.forEach(function (el) {
        addItem(el, false);
        // the flows inside Sessions (headings without a method badge) are listed under it
        if (el.id === "sessions") {
          for (var n = el.nextElementSibling; n && n.tagName !== "H2"; n = n.nextElementSibling) {
            if (n.tagName === "H3" && n.id && !n.querySelector(".method")) addItem(n, true);
          }
        }
      });
      toc.hidden = false;
      var current = null;
      function spy() {
        var y = window.scrollY + 120, hit = links[0];
        links.forEach(function (l) { if (l.el.getBoundingClientRect().top + window.scrollY <= y) hit = l; });
        if (hit !== current) {
          if (current) current.a.classList.remove("active");
          hit.a.classList.add("active");
          current = hit;
        }
      }
      addEventListener("scroll", spy, { passive: true });
      addEventListener("resize", spy);
      spy();
    }
  }

  // ---- diagrams -----------------------------------------------------------
  var blocks = doc.querySelectorAll("pre > code.language-mermaid");
  if (blocks.length) {
    import("https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs").then(function (mod) {
      blocks.forEach(function (code) {
        var div = document.createElement("div");
        div.className = "mermaid";
        div.textContent = code.textContent;
        var holder = code.closest(".highlighter-rouge") || code.parentElement;
        holder.replaceWith(div);
      });
      // draw with the page's own colors and fonts, so diagrams match in both themes
      var css = getComputedStyle(root);
      function v(name) { return css.getPropertyValue(name).trim(); }
      mod.default.initialize({
        startOnLoad: false,
        theme: "base",
        themeVariables: {
          fontFamily: v("--sans"), fontSize: "14px",
          primaryColor: v("--surface"), primaryTextColor: v("--text"), primaryBorderColor: v("--line-strong"),
          lineColor: v("--text-muted"), secondaryColor: v("--surface-sunken"), tertiaryColor: v("--bg"),
          actorBkg: v("--surface"), actorBorder: v("--line-strong"), actorTextColor: v("--text"), actorLineColor: v("--line-strong"),
          signalColor: v("--text-muted"), signalTextColor: v("--text"),
          labelBoxBkgColor: v("--surface-sunken"), labelBoxBorderColor: v("--line-strong"), labelTextColor: v("--text"),
          noteBkgColor: v("--mint-soft"), noteBorderColor: v("--mint"), noteTextColor: v("--text"),
          activationBkgColor: v("--surface-sunken"), activationBorderColor: v("--line-strong"),
          sequenceNumberColor: v("--on-action")
        }
      });
      return mod.default.run();
    });
  }
})();
