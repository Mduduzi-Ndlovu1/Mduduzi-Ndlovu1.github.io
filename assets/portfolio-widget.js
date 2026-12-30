/*
 * AskMyDocs "Ask my portfolio" widget.
 *
 * Mode A (default): answers come from assets/portfolio-qa.json (precomputed with the real
 * AskMyDocs pipeline over portfolio-docs/) using a small in-browser relevance matcher.
 * Mode B: if window.ASKMYDOCS_CONFIG.liveApiUrl is set, questions are sent to the live
 * read-only AskMyDocs demo backend and the precomputed set is only used as a fallback.
 */
(function () {
  "use strict";

  var cfg = window.ASKMYDOCS_CONFIG || {};
  var card = document.getElementById("askCard");
  if (!card) return;

  var chipsEl = document.getElementById("askChips");
  var threadEl = document.getElementById("askThread");
  var form = document.getElementById("askForm");
  var input = document.getElementById("askInput");
  var submitBtn = document.getElementById("askSubmit");
  var badgeEl = document.getElementById("askModeBadge");
  var modeLabelEl = document.getElementById("askModeLabel");
  var corpusInfoEl = document.getElementById("askCorpusInfo");

  var liveUrl = String(cfg.liveApiUrl || "").replace(/\/+$/, "");
  var sourceBase = cfg.sourceBaseUrl || "https://github.com/Mduduzi-Ndlovu1/askmydocs/blob/main/portfolio-docs/";
  var state = { items: [], docs: [], model: "", busy: false };

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  function formatAnswer(text) {
    return esc(text).replace(/\[(\d+(?:\s*,\s*\d+)*)\]/g, '<span class="cite-ref">[$1]</span>').replace(/\n/g, "<br>");
  }

  // ---------------------------------------------------------------- relevance matching (Mode A)
  var STOP = new Set(("a an the and or but if then else for of to in on at by from with about as is are was were be been being " +
    "do does did doing have has had having i you he she it we they them his her its our your their this that these those what which " +
    "who whom whose when where why how can could should would will shall may might must not no yes than too very so such there here " +
    "into over under again further once any all both each few more most other some only own same just also me my mine us am per " +
    "please tell give list show know many much").split(" "));

  var SYNONYMS = {
    shipped: "built", ship: "built", created: "built", made: "built", projects: "project", work: "experience", job: "experience",
    roles: "role", relocating: "relocate", relocation: "relocate", located: "based", pay: "salary", compensation: "salary",
    weaknesses: "limitation", weakness: "limitation", limitations: "limitation", limitation: "limitation", evaluations: "evaluation",
    evaluate: "evaluation", results: "result", tests: "test", testing: "test", email: "contact", reach: "contact",
    contacting: "contact", technologies: "technolog", tech: "technolog", stack: "technolog", achieved: "result", shipped_work: "built"
  };

  function tokens(text) {
    var raw = String(text || "").toLowerCase().match(/[a-z0-9][a-z0-9'+-]*/g) || [];
    var out = [];
    raw.forEach(function (t) {
      t = t.replace(/['\u2019]s$/, "");
      if (STOP.has(t)) return;
      t = SYNONYMS[t] || t;
      if (t.length > 5 && /ies$/.test(t)) t = t.slice(0, -3) + "y";
      else if (t.length > 4 && /s$/.test(t) && !/ss$/.test(t)) t = t.slice(0, -1);
      if (t && !STOP.has(t)) out.push(t);
    });
    return out;
  }

  function normalise(text) { return tokens(text).join(" "); }

  function prepare(items) {
    var docs = items.map(function (item) {
      var body = [item.question, item.answer].concat((item.citations || []).map(function (c) {
        return (c.doc_title || "") + " " + (c.section || "");
      })).join(" ");
      return { item: item, qSet: new Set(tokens(item.question)), bodySet: new Set(tokens(body)), normQ: normalise(item.question) };
    });
    var n = docs.length || 1;
    var df = {};
    docs.forEach(function (d) { d.bodySet.forEach(function (t) { df[t] = (df[t] || 0) + 1; }); });
    docs.forEach(function (d) {
      d.weights = {};
      d.bodySet.forEach(function (t) { d.weights[t] = Math.log(1 + n / (1 + (df[t] || 0))); });
    });
    return docs;
  }

  function bestMatch(query) {
    if (!state.docs.length) return null;
    var nq = normalise(query);
    if (!nq) return null;
    var qTokens = Array.from(new Set(tokens(query)));
    if (!qTokens.length) return null;
    var exact = state.docs.find(function (d) { return d.normQ === nq; });
    if (exact) return { doc: exact, score: 99 };
    var best = null;
    state.docs.forEach(function (d) {
      var score = 0;
      qTokens.forEach(function (t) {
        var w = d.weights[t] || 0;
        if (!w) return;
        if (d.qSet.has(t)) score += 2.4 * w;
        else if (d.bodySet.has(t)) score += 1.0 * w;
      });
      score = score / qTokens.length;
      if (!best || score > best.score) best = { doc: d, score: score };
    });
    return best && best.score >= 0.75 ? best : null;
  }

  // ---------------------------------------------------------------- rendering
  function scrollThread() { threadEl.scrollTop = threadEl.scrollHeight; }
  function removeEmpty() { var el = document.getElementById("askEmpty"); if (el) el.remove(); }

  function addUser(question) {
    removeEmpty();
    var el = document.createElement("div");
    el.className = "ask-q";
    el.textContent = question;
    threadEl.appendChild(el);
    scrollThread();
  }

  function loadingEl(text) {
    var el = document.createElement("div");
    el.className = "ask-loading";
    el.innerHTML = '<span class="ask-spinner" aria-hidden="true"></span>' + esc(text);
    threadEl.appendChild(el);
    scrollThread();
    return el;
  }

  function citationCards(citations) {
    if (!citations || !citations.length) return "";
    var cards = citations.map(function (c) {
      var snippet = String(c.snippet || "").replace(/\s+/g, " ").trim();
      if (snippet.length > 190) snippet = snippet.slice(0, 187) + "\u2026";
      var href = sourceBase + encodeURIComponent(c.filename || "");
      return '<div class="ask-cite">' +
        '<div class="ask-cite-head"><span class="ask-cite-num">[' + esc(c.index) + ']</span> ' + esc(c.filename || c.doc_title || "source") +
        (c.section ? ' <span class="ask-cite-sec">\u00b7 ' + esc(c.section) + "</span>" : "") + "</div>" +
        '<div class="ask-cite-snip">' + esc(snippet) + "</div>" +
        '<a class="ask-cite-link" href="' + esc(href) + '" target="_blank" rel="noopener">Read source \u2197</a>' +
        "</div>";
    }).join("");
    return '<div class="ask-cites">' + cards + "</div>";
  }

  function addAnswer(item, opts) {
    opts = opts || {};
    var flagged = !!item.flagged;
    var refused = !!item.refused;
    var el = document.createElement("div");
    el.className = "ask-a" + (flagged ? " blocked" : refused ? " refused" : "");
    var tag;
    if (flagged) tag = '<span class="ask-tag blocked">Guardrail \u00b7 ' + esc(item.injection_flag || "blocked") + "</span>";
    else if (refused) tag = '<span class="ask-tag refused">Refused</span>';
    else if (item.meta && item.meta_kind === "document_list") tag = '<span class="ask-tag grounded">Guide</span>';
    else if (item.sales_pivot && !(item.citations && item.citations.length)) tag = '<span class="ask-tag grounded">Pitch</span>';
    else tag = '<span class="ask-tag grounded">Grounded</span>';
    var route = item.route || {};
    var meta = [];
    if (route.intent) meta.push("route: " + esc(route.intent) + " \u00b7 " + esc(route.engine || "?"));
    if (opts.live) meta.push("live" + (item.model ? " \u00b7 " + esc(item.model) : ""));
    else meta.push("precomputed" + (state.model ? " \u00b7 " + esc(state.model) : ""));
    var html = "";
    if (opts.notice) html += '<div class="ask-notice">' + esc(opts.notice) + "</div>";
    html += '<div class="ask-bubble">' + formatAnswer(item.answer || "") + "</div>" +
      citationCards(item.citations) +
      '<div class="ask-meta">' + tag + "<span>" + meta.join(" \u00b7 ") + "</span></div>";
    if (opts.live && item.request_id) {
      html += '<div class="ask-fb"><button type="button" data-rating="up" aria-label="Helpful answer" title="Helpful">\ud83d\udc4d</button>' +
        '<button type="button" data-rating="down" aria-label="Not helpful answer" title="Not helpful">\ud83d\udc4e</button></div>';
    }
    el.innerHTML = html;
    el._payload = {
      question: opts.question || "", intent: route.intent || "knowledge",
      model: item.model || "", request_id: item.request_id || ""
    };
    threadEl.appendChild(el);
    scrollThread();
  }

  function addFallback(reason) {
    removeEmpty();
    var el = document.createElement("div");
    el.className = "ask-a";
    var message = reason === "no-match"
      ? 'I don\u2019t have a precomputed answer for that one in this static preview \u2014 but here\u2019s what Mduduzi brings: 2+ years of full-stack delivery (React, Next.js, TypeScript, Node.js, Python/FastAPI) and AskMyDocs, a grounded AI assistant with 150+ tests. Email <a href="mailto:Mduduzindlovu02@gmail.com">Mduduzindlovu02@gmail.com</a> to discuss your role.'
      : 'The live demo backend is not reachable right now, and I could not match that question to the precomputed set. Try a suggested question or email <a href="mailto:Mduduzindlovu02@gmail.com">Mduduzindlovu02@gmail.com</a> &#8212; Mduduzi brings 2+ years of full-stack delivery (React, Next.js, TypeScript, Node.js, Python/FastAPI) and built AskMyDocs, a grounded AI assistant with 150+ tests.';
    el.innerHTML = '<div class="ask-bubble">' + message + "</div>" +
      '<div class="ask-meta"><span class="ask-tag refused">Preview</span><span>Mode A \u00b7 precomputed</span></div>';
    threadEl.appendChild(el);
    scrollThread();
  }

  // ---------------------------------------------------------------- live backend (Mode B)
  async function callLive(question) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, Number(cfg.timeoutMs) || 60000);
    try {
      var res = await fetch(liveUrl + (cfg.askPath || "/api/ask"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question }),
        signal: controller.signal
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(data.detail || ("HTTP " + res.status));
      if (!data || typeof data.answer !== "string") throw new Error("invalid response");
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  async function ask(question) {
    var q = String(question || "").trim();
    if (!q || state.busy) return;
    state.busy = true;
    submitBtn.disabled = true;
    addUser(q);
    input.value = "";
    var loader = loadingEl(liveUrl ? "Asking the live AskMyDocs demo\u2026" : "Looking up the closest cited answer\u2026");
    try {
      var answeredLive = false;
      var liveError = null;
      if (liveUrl) {
        try {
          var liveResult = await callLive(q);
          loader.remove();
          addAnswer(liveResult, { live: true, question: q });
          answeredLive = true;
        } catch (err) {
          liveError = (err && err.message) || "unreachable";
        }
      }
      if (!answeredLive) {
        if (loader.parentNode) loader.remove();
        var match = bestMatch(q);
        if (match) {
          addAnswer(match.doc.item, {
            live: false, question: q,
            notice: liveError ? "Live demo unavailable right now \u2014 showing the precomputed answer." : ""
          });
        } else {
          addFallback(liveError ? "live-unavailable" : "no-match");
        }
      }
    } finally {
      state.busy = false;
      submitBtn.disabled = false;
      input.focus();
    }
  }

  // ---------------------------------------------------------------- feedback (live answers only)
  threadEl.addEventListener("click", async function (ev) {
    var btn = ev.target && ev.target.closest ? ev.target.closest(".ask-fb button") : null;
    if (!btn || !liveUrl) return;
    var box = btn.closest(".ask-fb");
    var answerEl = btn.closest(".ask-a");
    var payload = answerEl && answerEl._payload;
    if (!payload || !box || box.dataset.sent) return;
    var buttons = box.querySelectorAll("button");
    Array.prototype.forEach.call(buttons, function (b) { b.disabled = true; });
    btn.classList.add("selected");
    try {
      var res = await fetch(liveUrl + (cfg.feedbackPath || "/api/feedback"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating: btn.dataset.rating, question: payload.question, intent: payload.intent,
          model: payload.model, request_id: payload.request_id
        })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      box.dataset.sent = "1";
      var note = document.createElement("span");
      note.className = "ask-fb-note";
      note.textContent = "Thanks for the feedback";
      box.appendChild(note);
    } catch (err) {
      Array.prototype.forEach.call(buttons, function (b) { b.disabled = false; });
      btn.classList.remove("selected");
      var note2 = document.createElement("span");
      note2.className = "ask-fb-note";
      note2.textContent = "Feedback unavailable";
      box.appendChild(note2);
    }
  });

  // ---------------------------------------------------------------- init
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    ask(input.value);
  });

  if (liveUrl) {
    badgeEl.textContent = "live demo connected";
    badgeEl.classList.add("live");
    if (modeLabelEl) modeLabelEl.textContent = "live answers from the AskMyDocs demo backend, with precomputed fallback";
    var footEl = document.getElementById("askFoot");
    if (footEl) footEl.innerHTML = "Live demo: answers are generated live by AskMyDocs running on Mduduzi\u2019s PC (qwen3:4b-instruct) over the same <code>portfolio-docs/</code> corpus, with citations. If the backend is offline, the widget automatically falls back to precomputed answers.";
  }

  fetch("assets/portfolio-qa.json", { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (data) {
      state.items = data.items || [];
      state.model = data.model || "";
      state.docs = prepare(state.items);
      if (corpusInfoEl) corpusInfoEl.textContent = "portfolio workspace \u00b7 " + ((data.corpus || []).length || state.items.length) + " public documents";
      var suggested = state.items.filter(function (it) { return it.suggested; });
      chipsEl.innerHTML = "";
      suggested.forEach(function (it) {
        var chip = document.createElement("button");
        chip.type = "button";
        chip.className = "ask-chip";
        chip.textContent = it.question;
        chip.addEventListener("click", function () { ask(it.question); });
        chipsEl.appendChild(chip);
      });
      card.classList.add("ready");
      window.__askmydocsWidget = { ready: true, items: state.items.length, live: !!liveUrl };
    })
    .catch(function (err) {
      chipsEl.innerHTML = '<span class="ask-chip-error">Could not load the precomputed answers (' + esc(err.message) + ").</span>";
    });
})();
