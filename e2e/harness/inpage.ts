/**
 * Element resolution that runs inside the page. Shipped as plain JavaScript
 * source so it is identical under every engine and never depends on how the
 * test runner transpiles functions.
 *
 * A locator is a chain of steps. Role and label matching follow the ARIA
 * accessible-name rules closely enough for this app: aria-labelledby,
 * aria-label, <label>, then content for name-from-content roles, then title
 * and placeholder. Elements outside the accessibility tree are excluded from
 * role queries.
 */
export const INPAGE_ENGINE = String.raw`
(function () {
  if (window.__atlasLocate) return;
  function norm(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }
  function matches(text, m) {
    if (!m) return true;
    var t = norm(text);
    if (m.re !== undefined) return new RegExp(m.re, m.flags).test(t);
    if (m.exact) return t === m.value;
    return t.toLowerCase().indexOf(norm(m.value).toLowerCase()) !== -1;
  }
  function styleHidden(el) {
    if (el.checkVisibility) return !el.checkVisibility({ visibilityProperty: true });
    var st = getComputedStyle(el);
    return st.display === "none" || st.visibility === "hidden";
  }
  function outsideA11yTree(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentElement) {
      if (e.getAttribute("aria-hidden") === "true") return true;
      if (e.hasAttribute("inert")) return true;
    }
    return styleHidden(el);
  }
  var IMPLICIT = [
    ["button", "button,input[type=button],input[type=submit],input[type=reset],input[type=image],summary"],
    ["link", "a[href],area[href]"],
    ["heading", "h1,h2,h3,h4,h5,h6"],
    ["option", "option"],
    ["dialog", "dialog"],
    ["searchbox", "input[type=search]"],
    ["textbox", "input:not([type]),input[type=text],input[type=email],input[type=tel],input[type=url],input[type=password],textarea"],
    ["checkbox", "input[type=checkbox]"],
    ["radio", "input[type=radio]"],
    ["slider", "input[type=range]"],
    ["spinbutton", "input[type=number]"],
    ["listbox", "select[multiple],select[size]:not([size='1']):not([size='0'])"],
    ["combobox", "select"],
    ["navigation", "nav"],
    ["main", "main"],
    ["banner", "header"],
    ["contentinfo", "footer"],
    ["complementary", "aside"],
    ["article", "article"],
    ["region", "section[aria-label],section[aria-labelledby]"],
    ["form", "form"],
    ["list", "ul,ol,menu"],
    ["listitem", "li"],
    ["table", "table"],
    ["row", "tr"],
    ["cell", "td"],
    ["columnheader", "th"],
    ["img", "img:not([alt=''])"],
    ["progressbar", "progress"],
    ["separator", "hr"],
    ["group", "fieldset,details,optgroup"]
  ];
  function roleOf(el) {
    var explicit = el.getAttribute("role");
    if (explicit) return explicit.trim().split(/\s+/)[0];
    for (var i = 0; i < IMPLICIT.length; i++) if (el.matches(IMPLICIT[i][1])) return IMPLICIT[i][0];
    return "";
  }
  function headingLevel(el) {
    var native = /^H([1-6])$/.exec(el.tagName);
    if (native) return Number(native[1]);
    var level = Number(el.getAttribute("aria-level"));
    if (Number.isInteger(level) && level >= 1) return level;
  }
  function contentText(el) {
    var out = "";
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) { out += n.textContent; continue; }
      if (n.nodeType !== 1) continue;
      if (n.getAttribute("aria-hidden") === "true" || styleHidden(n)) continue;
      if (n.tagName === "IMG") { out += " " + (n.getAttribute("alt") || "") + " "; continue; }
      if (n.tagName === "SCRIPT" || n.tagName === "STYLE") continue;
      var label = n.getAttribute("aria-label");
      var inline = getComputedStyle(n).display.indexOf("inline") === 0;
      var inner = label ? label : contentText(n);
      out += inline ? inner : " " + inner + " ";
    }
    return out;
  }
  function byIds(ids) {
    return ids.split(/\s+/).map(function (id) {
      var r = document.getElementById(id); return r ? contentText(r) : "";
    }).join(" ");
  }
  function labelName(el) {
    var lb = el.getAttribute("aria-labelledby");
    if (lb) { var t = norm(byIds(lb)); if (t) return t; }
    var al = el.getAttribute("aria-label");
    if (al && norm(al)) return norm(al);
    if (el.labels && el.labels.length) {
      var parts = [];
      for (var i = 0; i < el.labels.length; i++) parts.push(contentText(el.labels[i]));
      var lt = norm(parts.join(" ")); if (lt) return lt;
    }
    return "";
  }
  var FROM_CONTENT = ["button","link","heading","option","tab","menuitem","menuitemcheckbox","menuitemradio","switch","checkbox","radio","cell","columnheader","rowheader","gridcell","row","treeitem","tooltip","listitem"];
  function accName(el) {
    var n = labelName(el); if (n) return n;
    if (el.tagName === "INPUT" && /^(button|submit|reset)$/.test(el.type)) return norm(el.value || (el.type === "submit" ? "Submit" : ""));
    if (el.tagName === "IMG") return norm(el.getAttribute("alt"));
    if (FROM_CONTENT.indexOf(roleOf(el)) !== -1) { var c = norm(contentText(el)); if (c) return c; }
    var title = el.getAttribute("title"); if (title) return norm(title);
    var ph = el.getAttribute("placeholder"); if (ph) return norm(ph);
    return "";
  }
  function descendants(root) { return Array.prototype.slice.call(root.querySelectorAll("*")); }
  var SKIP_TEXT = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, HEAD: 1, TITLE: 1, META: 1, LINK: 1 };
  function step(roots, s) {
    if (s.kind === "nth") {
      var index = s.index < 0 ? roots.length + s.index : s.index;
      return roots[index] ? [roots[index]] : [];
    }
    var out = [];
    roots.forEach(function (root) {
      var found = [];
      if (s.kind === "css") found = Array.prototype.slice.call(root.querySelectorAll(s.selector));
      else if (s.kind === "testid") found = Array.prototype.slice.call(root.querySelectorAll("[data-testid=" + JSON.stringify(s.value) + "]"));
      else if (s.kind === "role") {
        found = descendants(root).filter(function (el) {
          if (roleOf(el) !== s.role) return false;
          if (s.role === "heading" && s.level !== undefined && headingLevel(el) !== s.level) return false;
          if (outsideA11yTree(el)) return false;
          return s.name ? matches(accName(el), s.name) : true;
        });
      } else if (s.kind === "label") {
        found = descendants(root).filter(function (el) {
          var n = labelName(el); return n !== "" && matches(n, s.text);
        });
      } else if (s.kind === "placeholder") {
        found = Array.prototype.slice.call(root.querySelectorAll("[placeholder]")).filter(function (el) {
          return matches(el.getAttribute("placeholder"), s.text);
        });
      } else if (s.kind === "text") {
        found = descendants(root).filter(function (el) {
          if (SKIP_TEXT[el.tagName]) return false;
          if (!matches(el.textContent, s.text)) return false;
          for (var c = el.firstElementChild; c; c = c.nextElementSibling) {
            if (!SKIP_TEXT[c.tagName] && matches(c.textContent, s.text)) return false;
          }
          return true;
        });
      }
      found.forEach(function (el) { if (out.indexOf(el) === -1) out.push(el); });
    });
    if (s.kind === "hasText") return roots.filter(function (el) { return matches(el.textContent, s.text); });
    out.sort(function (a, b) { return a.compareDocumentPosition(b) & 4 ? -1 : 1; });
    return out;
  }
  window.__atlasLocate = function (chain) {
    var current = [document.documentElement];
    var first = true;
    for (var i = 0; i < chain.length; i++) {
      var s = chain[i];
      if (s.kind === "nth" || s.kind === "hasText") { current = step(current, s); continue; }
      if (first && s.kind === "css") {
        current = Array.prototype.slice.call(document.querySelectorAll(s.selector));
      } else {
        current = step(current, s);
      }
      first = false;
    }
    return current;
  };
  window.__atlasVisible = function (el) {
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && !styleHidden(el);
  };
})();
`;
