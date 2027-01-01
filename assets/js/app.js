/* ضحكة — small site script: language switch, day picker, opening status, WhatsApp booking */
(function () {
  "use strict";

  var html = document.documentElement;
  var body = document.body;
  var LANG_KEY = "dahka-lang";
  var lang = "ar";

  /* ---------------- language ---------------- */
  var i18nNodes = Array.prototype.slice.call(document.querySelectorAll("[data-en]"));
  var placeholderNodes = Array.prototype.slice.call(document.querySelectorAll("[data-en-placeholder]"));

  i18nNodes.forEach(function (el) {
    el.dataset.ar = el.textContent.trim();
  });
  placeholderNodes.forEach(function (el) {
    el.dataset.arPlaceholder = el.getAttribute("placeholder") || "";
  });

  function applyLang(next) {
    lang = next === "en" ? "en" : "ar";
    var en = lang === "en";

    i18nNodes.forEach(function (el) {
      el.textContent = en ? el.dataset.en : el.dataset.ar;
    });
    placeholderNodes.forEach(function (el) {
      el.setAttribute("placeholder", en ? el.dataset.enPlaceholder : el.dataset.arPlaceholder);
    });

    html.lang = en ? "en" : "ar";
    html.dir = en ? "ltr" : "rtl";
    body.classList.toggle("en", en);
    var btn = document.getElementById("langBtn");
    if (btn) {
      btn.textContent = en ? "AR" : "EN";
      btn.setAttribute("aria-label", en ? "التبديل للعربية" : "Switch to English");
    }
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    buildDays();
    renderStatus();
    clearErrors();
    resetNote();
  }

  /* ---------------- dates and opening hours ---------------- */
  // clinic: Saturday–Thursday 11:00–21:00, Friday closed. Times are Egypt local.
  var TZ = "Africa/Cairo";
  var OPEN_H = 11;
  var CLOSE_H = 21;
  var DAY_NAMES = {
    ar: ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"],
    en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
  };

  function cairoNow() {
    // get a Date object whose local fields read as Cairo wall-clock time
    var parts = new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, hour12: false,
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", weekday: "short"
    }).formatToParts(new Date());
    var map = {};
    parts.forEach(function (p) { map[p.type] = p.value; });
    var wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[map.weekday];
    return {
      y: +map.year, m: +map.month, d: +map.day,
      h: +map.hour % 24, min: +map.minute, wd: wd
    };
  }

  function isClosedDay(wd) { return wd === 5; }

  function nextOpenDayName(fromWd) {
    // the day the clinic next opens, starting from the given weekday
    for (var i = 0; i < 7; i++) {
      var wd = (fromWd + i) % 7;
      if (!isClosedDay(wd)) return DAY_NAMES[lang][wd];
    }
    return "";
  }

  function fmtHour(h) {
    if (lang === "en") {
      var hh = h % 12 === 0 ? 12 : h % 12;
      return hh + (h < 12 ? " am" : " pm");
    }
    var a = h % 12 === 0 ? 12 : h % 12;
    return a + " " + (h < 12 ? "ص" : "م");
  }

  function statusText() {
    var t = cairoNow();
    var en = lang === "en";
    if (isClosedDay(t.wd)) {
      return {
        open: false,
        text: en
          ? "Closed today — back " + nextOpenDayName(6) + " at 11 am"
          : "مقفول النهاردة — بنفتح " + nextOpenDayName(6) + " ١١ ص"
      };
    }
    if (t.h >= OPEN_H && t.h < CLOSE_H) {
      return {
        open: true,
        text: en ? "Open now — until " + fmtHour(CLOSE_H) : "مفتوح دلوقتي — لحد " + fmtHour(CLOSE_H)
      };
    }
    if (t.h < OPEN_H) {
      return { open: false, text: en ? "Closed now — we open at 11 am" : "مقفول دلوقتي — بنفتح ١١ ص" };
    }
    var nextDay = nextOpenDayName((t.wd + 1) % 7);
    return {
      open: false,
      text: en ? "Closed now — back " + nextDay + " at 11 am" : "مقفول دلوقتي — بنفتح " + nextDay + " ١١ ص"
    };
  }

  function renderStatus() {
    var s = statusText();
    ["statusText", "statusText2"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = s.text;
    });
    ["statusDot", "statusDot2"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.classList.toggle("closed", !s.open);
    });
  }

  /* ---------------- day picker ---------------- */
  var daySelect = document.getElementById("fDay");

  function buildDays() {
    if (!daySelect) return;
    var previous = daySelect.value;
    var t = cairoNow();
    var today = new Date(Date.UTC(t.y, t.m - 1, t.d));
    var fmt = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "ar-EG", {
      weekday: "long", day: "numeric", month: "long", timeZone: "UTC"
    });
    var first = document.createElement("option");
    first.value = "";
    first.textContent = lang === "en" ? "Choose a day" : "اختار يوم";
    daySelect.innerHTML = "";
    daySelect.appendChild(first);

    var added = 0;
    for (var i = 0; i < 21 && added < 12; i++) {
      var d = new Date(today.getTime() + i * 86400000);
      var wd = d.getUTCDay();
      if (isClosedDay(wd)) continue;
      if (i === 0 && t.h >= 18) continue; // too late to ask for today
      var iso = d.toISOString().slice(0, 10);
      var opt = document.createElement("option");
      opt.value = iso;
      var label = fmt.format(d);
      if (i === 0) label = (lang === "en" ? "Today, " : "النهاردة، ") + label;
      else if (i === 1) label = (lang === "en" ? "Tomorrow, " : "بكره، ") + label;
      opt.textContent = label;
      daySelect.appendChild(opt);
      added++;
    }
    if (previous) daySelect.value = previous;
  }

  /* ---------------- validation ---------------- */
  var form = document.getElementById("bookForm");
  var nameInput = document.getElementById("fName");
  var serviceSelect = document.getElementById("fService");
  var slotSelect = document.getElementById("fSlot");
  var formNote = document.getElementById("formNote");
  var NOTE = { ar: "", en: "" };
  if (formNote) {
    NOTE.ar = formNote.dataset.ar || formNote.textContent.trim();
    NOTE.en = formNote.dataset.en || NOTE.ar;
  }

  var MESSAGES = {
    ar: {
      name: "اكتب اسمك الأول (حرفين على الأقل).",
      service: "اختار محتاج إيه، ولو مش متأكد اختار «مش متأكد».",
      day: "اختار اليوم اللي يناسبك.",
      slot: "اختار الفترة اللي تناسبك.",
      ready: "طلبك جاهز — لو واتساب مفتحش، اضغط هنا.",
      link: "افتح واتساب"
    },
    en: {
      name: "Please write your name (two letters at least).",
      service: "Pick what you need — “Not sure yet” is fine.",
      day: "Pick a day that suits you.",
      slot: "Pick a time window.",
      ready: "Your request is ready — if WhatsApp did not open, tap here.",
      link: "Open WhatsApp"
    }
  };

  function resetNote() {
    if (!formNote) return;
    formNote.classList.remove("ready");
    formNote.textContent = NOTE[lang] || "";
  }

  function fieldOf(el) { return el.closest(".field"); }

  function setError(el, key) {
    var field = fieldOf(el);
    if (!field) return;
    var err = field.querySelector(".err");
    field.classList.add("invalid");
    if (err) {
      err.textContent = MESSAGES[lang][key];
      err.hidden = false;
    }
    el.setAttribute("aria-invalid", "true");
  }

  function clearError(el) {
    var field = fieldOf(el);
    if (!field) return;
    var err = field.querySelector(".err");
    field.classList.remove("invalid");
    if (err) { err.hidden = true; err.textContent = ""; }
    el.removeAttribute("aria-invalid");
  }

  function clearErrors() {
    [nameInput, serviceSelect, daySelect, slotSelect].forEach(function (el) {
      if (el) clearError(el);
    });
  }

  [nameInput, serviceSelect, daySelect, slotSelect].forEach(function (el) {
    if (!el) return;
    el.addEventListener("input", function () { clearError(el); });
    el.addEventListener("change", function () { clearError(el); });
  });

  /* ---------------- booking -> whatsapp ---------------- */
  function labelOf(select) {
    var opt = select.options[select.selectedIndex];
    return opt ? opt.textContent.trim() : "";
  }

  function buildMessage(name, service, day, slot) {
    if (lang === "en") {
      return [
        "Appointment request — Dahka Dental Studio",
        "",
        "Name: " + name,
        "Needs: " + service,
        "Preferred day: " + day,
        "Preferred time: " + slot
      ].join("\n");
    }
    return [
      "طلب حجز — عيادة ضحكة",
      "",
      "الاسم: " + name,
      "الخدمة: " + service,
      "اليوم المناسب: " + day,
      "الوقت المناسب: " + slot
    ].join("\n");
  }

  function waUrl(text) {
    return "https://wa.me/?text=" + encodeURIComponent(text);
  }

  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      clearErrors();

      var name = (nameInput.value || "").trim();
      var ok = true;
      if (name.length < 2) { setError(nameInput, "name"); ok = false; }
      if (!serviceSelect.value) { setError(serviceSelect, "service"); ok = false; }
      if (!daySelect.value) { setError(daySelect, "day"); ok = false; }
      if (!slotSelect.value) { setError(slotSelect, "slot"); ok = false; }

      if (!ok) {
        var firstBad = form.querySelector(".field.invalid input, .field.invalid select");
        if (firstBad) firstBad.focus();
        resetNote();
        return;
      }

      var url = waUrl(buildMessage(name, labelOf(serviceSelect), labelOf(daySelect), labelOf(slotSelect)));

      if (formNote) {
        formNote.classList.add("ready");
        formNote.innerHTML = "";
        formNote.appendChild(document.createTextNode(MESSAGES[lang].ready + " "));
        var a = document.createElement("a");
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = MESSAGES[lang].link;
        a.style.textDecoration = "underline";
        a.style.fontWeight = "600";
        formNote.appendChild(a);
      }

      var win = window.open(url, "_blank", "noopener");
      if (!win) window.location.href = url;
    });
  }

  /* ---------------- misc ---------------- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  var mobileCta = document.querySelector(".mobile-cta");
  if (mobileCta) {
    var onScroll = function () {
      mobileCta.classList.toggle("show", window.scrollY > 420);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  var stored = null;
  try { stored = localStorage.getItem(LANG_KEY); } catch (e) {}
  applyLang(stored === "en" ? "en" : "ar");

  var langBtn = document.getElementById("langBtn");
  if (langBtn) {
    langBtn.addEventListener("click", function () {
      applyLang(lang === "en" ? "ar" : "en");
    });
  }

  // keep the status line honest if the page stays open across the hour
  setInterval(renderStatus, 60000);
})();
