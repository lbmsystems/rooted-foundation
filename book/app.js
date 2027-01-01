// Personal tour link: /book/?k=<Lead record ID>. The family's details stay in Airtable;
// this page only ever receives their first name, location and tour time.
// Add ?demo to try it without booking anything.
(function () {
  "use strict";
  var API = ((window.R2R_CONFIG || {}).API_BASE || "").replace(/\/+$/, "");
  var params = new URLSearchParams(location.search);
  var DEMO = params.has("demo"), K = params.get("k") || "";
  var TZ = "America/New_York";
  var ADDRESS = {
    "RootEd School House (5700 Colfax)": "5700 Colfax Avenue, Alexandria, VA",
    "Microschool & Project Center (4700 King)": "4700 King Street, Alexandria, VA"
  };
  var $ = function (id) { return document.getElementById(id); };
  var form = $("book-form"), loc = $("location"), days = $("slot-days"), times = $("slot-times");
  var slots = [], picked = null, first = "", hadTour = false;

  function fmt(iso, o) { o.timeZone = TZ; return new Date(iso).toLocaleString("en-US", o); }
  function when(iso) { return fmt(iso, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }); }
  function dayKey(iso) { return new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ }); }
  function message(title, body, href, label) {
    $("loading").hidden = true; form.hidden = true;
    $("message-title").textContent = title; $("message-body").textContent = body;
    if (href) { $("message-link").href = href; $("message-link").textContent = label; }
    $("message").hidden = false; $("message").focus();
  }
  function fail(msg) { $("form-error").textContent = msg; $("form-error").hidden = false; }
  function post(action, body) {
    return fetch(API + "/rebook/" + action, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
    }).then(function (r) { return r.json(); });
  }
  function getSlots() {
    if (!DEMO) return fetch(API + "/slots").then(function (r) { if (!r.ok) throw new Error("slots"); return r.json(); });
    var out = [];
    for (var d = 1; out.length < 24; d++) {
      var day = new Date(); day.setUTCDate(day.getUTCDate() + d);
      if (day.getUTCDay() !== 1 && day.getUTCDay() !== 5) continue;
      [[13, 0], [13, 30], [15, 0], [18, 0]].forEach(function (t) {
        var s = new Date(day); s.setUTCHours(t[0], t[1], 0, 0);
        out.push({ id: "demo" + out.length, start: s.toISOString(), spotsLeft: 4, location: null });
      });
    }
    return Promise.resolve({ slots: out });
  }

  function visible() { return slots.filter(function (s) { return !s.location || s.location === loc.value; }); }
  function press(box, on) { Array.prototype.forEach.call(box.children, function (c) { c.setAttribute(box === days ? "aria-selected" : "aria-checked", c === on ? "true" : "false"); }); }
  function arrows() {
    $("days-prev").disabled = days.scrollLeft <= 2;
    $("days-next").disabled = days.scrollLeft >= days.scrollWidth - days.clientWidth - 2;
  }
  function render() {
    days.innerHTML = ""; times.innerHTML = ""; picked = null;
    if (!loc.value) { $("slot-status").textContent = "Choose a location above to see tour times."; arrows(); return; }
    var list = visible();
    if (!list.length) { $("slot-status").textContent = "There are no open tour times right now. Reply to our email and we’ll find a time."; arrows(); return; }
    $("slot-status").textContent = "Times shown in Eastern Time.";
    var seen = {};
    list.forEach(function (s) {
      var k = dayKey(s.start);
      if (seen[k]) return;
      var b = document.createElement("button");
      b.type = "button"; b.className = "day-btn"; b.setAttribute("role", "tab");
      b.innerHTML = '<span class="dow">' + fmt(s.start, { weekday: "short" }) + '</span><span class="dnum">' + fmt(s.start, { day: "numeric" }) + '</span><span class="mon">' + fmt(s.start, { month: "short" }) + "</span>";
      b.addEventListener("click", function () { pickDay(k, b); });
      seen[k] = b; days.appendChild(b);
    });
    var k0 = Object.keys(seen)[0];
    pickDay(k0, seen[k0]);
    days.scrollLeft = 0; arrows();
  }
  function pickDay(k, btn) {
    press(days, btn); times.innerHTML = ""; picked = null;
    visible().filter(function (s) { return dayKey(s.start) === k; }).forEach(function (s) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "time-btn"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", "false");
      b.textContent = fmt(s.start, { hour: "numeric", minute: "2-digit" });
      if (s.spotsLeft === 1) { var m = document.createElement("small"); m.textContent = "1 spot left"; b.appendChild(m); }
      b.addEventListener("click", function () { press(times, b); picked = s; $("form-error").hidden = true; });
      times.appendChild(b);
    });
  }
  function loadSlots() { return getSlots().then(function (d) { slots = (d.slots || []).sort(function (a, b) { return a.start < b.start ? -1 : 1; }); render(); }); }

  loc.addEventListener("change", render);
  $("days-prev").addEventListener("click", function () { days.scrollBy({ left: -days.clientWidth * 0.8 }); });
  $("days-next").addEventListener("click", function () { days.scrollBy({ left: days.clientWidth * 0.8 }); });
  days.addEventListener("scroll", arrows, { passive: true });
  window.addEventListener("resize", arrows);

  var btn = $("submit-btn");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    $("form-error").hidden = true;
    if (!loc.value) return fail("Please choose a location.");
    if (!picked) return fail("Please pick a tour time.");
    var label = btn.textContent, slot = picked, place = loc.value;
    btn.disabled = true; btn.textContent = "Booking…";
    (DEMO ? Promise.resolve({ ok: true }) : post("save", { k: K, slotId: slot.id, location: place })).then(function (r) {
      if (r.ok) return message("See you soon" + (first ? ", " + first : "") + "!", DEMO
        ? "This was a preview, so nothing was booked."
        : "Your visit is " + (hadTour ? "moved to " : "booked for ") + when(slot.start) + " at " + ADDRESS[place] + ". We’ll email you a confirmation and a reminder the day before.");
      btn.disabled = false; btn.textContent = label;
      if (r.error === "slot_full" || r.error === "location_mismatch") { fail("That time just filled up. Please choose another."); return loadSlots(); }
      fail("Something went wrong. Please try again, or reply to our email.");
    }).catch(function () {
      btn.disabled = false; btn.textContent = label;
      fail("We couldn’t reach our server. Please check your connection and try again.");
    });
  });

  // ---------- Start ----------
  var open = DEMO ? Promise.resolve({ ok: true, first: "Pat", location: "RootEd School House (5700 Colfax)", tour: "" })
    : K ? post("open", { k: K }) : Promise.resolve({ ok: false, error: "not_found" });
  open.then(function (r) {
    if (r.error === "closed") return message("Let’s set this up by email", "Reply to any email from us, or write to admin@roottorisemicroschool.com, and we’ll find a time for your visit.");
    if (r.error === "not_found") return message("This link isn’t working", "It may be incomplete. You can still schedule a tour on our visit page.", "/visit/", "Schedule a tour");
    if (!r.ok) throw new Error(r.error);
    first = r.first;
    if (first) $("title").textContent = "Hi " + first + ", pick a tour time.";
    if (r.tour) {
      hadTour = true;
      $("current").textContent = "You’re booked for " + when(r.tour) + ". Pick a new time below to move your visit.";
      $("current").hidden = false; btn.textContent = "Move my visit";
    }
    if (r.location) loc.value = r.location;
    return loadSlots().then(function () { $("loading").hidden = true; form.hidden = false; arrows(); });
  }).catch(function () {
    message("We couldn’t load tour times", "Please refresh the page, or reply to our email and we’ll find a time.");
  });
})();
