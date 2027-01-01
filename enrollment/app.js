// Enrollment application. Posts to the Worker, which saves it in Airtable.
// Add ?demo to the address to try the form without sending anything.
(function () {
  "use strict";
  var API = ((window.R2R_CONFIG || {}).API_BASE || "").replace(/\/+$/, "");
  var DEMO = !API || new URLSearchParams(location.search).has("demo");
  var form = document.getElementById("enroll-form");
  var error = document.getElementById("form-error");
  var button = document.getElementById("submit-btn");
  var success = document.getElementById("success");
  var $ = function (s) { return form.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(form.querySelectorAll(s)); };
  if (DEMO) button.textContent = "Submit (preview, nothing is sent)";
  var label = button.textContent;

  function checked(name) { return $$('[name="' + name + '"]:checked').map(function (i) { return i.value; }); }
  function phone(raw) {
    var d = String(raw || "").replace(/\D/g, "");
    if (d.length === 10) return "+1" + d;
    if (d.length === 11 && d[0] === "1") return "+" + d;
    return null;
  }
  function isSchoolHouse() { return form.elements.location.value.indexOf("RootEd School House") === 0; }
  function reveal() {
    document.getElementById("which-days").hidden = checked("daysNeeded")[0] !== "Part week";
    document.getElementById("project-days").hidden = !isSchoolHouse();
  }
  form.addEventListener("change", reveal);
  form.addEventListener("input", function (e) {
    var box = e.target.closest(".group, label.check.invalid");
    e.target.classList.remove("invalid");
    if (box) box.classList.remove("invalid");
  });

  function validate() {
    var bad = [];
    function mark(el, ok) { el.classList.toggle("invalid", !ok); if (!ok) bad.push(el); }
    $$("input, select").forEach(function (el) {
      if (el.type === "radio" || el.name === "website") return;
      if (el.type === "checkbox") { if (el.required) mark(el.closest("label"), el.checked); return; }
      var v = el.value.trim();
      var ok = !el.required || !!v;
      if (v && el.type === "email") ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      if (v && el.type === "tel") ok = !!phone(v);
      mark(el, ok);
    });
    $$("[data-required]").forEach(function (g) { mark(g, checked(g.dataset.group).length > 0); });
    if (!bad.length) return true;
    bad.sort(function (a, b) { return a.compareDocumentPosition(b) & 4 ? -1 : 1; });
    var d = bad[0].closest("details");
    if (d) d.open = true;
    (bad[0].matches("input, select") ? bad[0] : bad[0].querySelector("input")).focus({ preventScroll: true });
    bad[0].scrollIntoView({ behavior: "smooth", block: "center" });
    fail("Please check the highlighted fields.");
    return false;
  }
  function fail(msg) { error.textContent = msg; error.hidden = false; }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    error.hidden = true;
    if (!validate()) return;
    var p = {};
    $$("input, select, textarea").forEach(function (el) {
      if (el.type !== "radio" && el.type !== "checkbox") p[el.name] = el.value.trim();
    });
    p.g1Phone = phone(p.g1Phone);
    p.g2Phone = p.g2Phone ? phone(p.g2Phone) : "";
    p.daysNeeded = checked("daysNeeded")[0];
    if (p.daysNeeded !== "Part week") p.whichDays = "";
    p.projectDays = isSchoolHouse() ? checked("projectDays")[0] : "";
    p.learningSupport = checked("learningSupport")[0];
    p.contactBy = checked("contactBy");
    p.tuition = checked("tuition");
    p.accurate = form.elements.accurate.checked;
    p.understands = form.elements.understands.checked;

    button.disabled = true;
    button.textContent = "Sending…";
    var req = DEMO ? Promise.resolve({ ok: true }) : fetch(API + "/enroll", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p)
    }).then(function (r) { return r.json(); });
    req.then(function (res) {
      if (!res.ok) throw new Error(res.error || "server");
      document.getElementById("success-body").textContent = DEMO
        ? "This was a preview, so nothing was sent."
        : "We have your application for " + (p.childNickname || p.childName) + ". We'll review it and may invite you to a short family conversation. Then we'll follow up by email with a decision or a waitlist update.";
      form.hidden = true;
      success.hidden = false;
      success.focus();
      success.scrollIntoView({ block: "center" });
    }).catch(function () {
      fail("Your application didn't go through. Your answers are still here, so please try again, or email admin@roottorisemicroschool.com.");
      button.disabled = false;
      button.textContent = label;
    });
  });
  reveal();
})();
