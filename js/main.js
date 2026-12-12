/* main.js: starts the app, wires the bottom tab bar and registers the offline service worker. */
(function (A) {
  "use strict";
  var h = A.h;
  var routes = { home: function () { A.home(); }, learn: function () { A.learnMenu(); }, subnet: function () { A.subnetMenu(); }, cards: function () { A.cardsMenu(); }, quiz: function () { A.quizMenu(); }, more: function () { A.moreMenu(); } };
  document.getElementById("tabs").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-tab]");
    if (b && A.D) routes[b.dataset.tab]();
  });

  /* Reopen the screen that was in use if the phone closed the app in the last 12 hours. Quizzes and drills restart
     from their menu (their questions are made fresh each time); chapters and lessons reopen on the same page. */
  function resume() {
    var saved = A.LS.get("here"), r = saved && saved.r;
    try {
      if (!r || Date.now() - saved.t > 12 * 3600000) return A.home();
      if (r.c === "course" && A.COURSES.some(function (c) { return c.id === r.id; })) A.runCourse(r.id, r.at);
      else if (r.c === "lesson" && A.lessons().some(function (d) { return d.objective === r.obj; })) A.runLesson(A.lessons().filter(function (d) { return d.objective === r.obj; })[0], r.at);
      else if (r.c === "tab" && routes[r.tab]) routes[r.tab]();
      else return A.home();
      if (r.tab !== "home") A.toast("Back where you left off.");
    } catch (e) { A.home(); }
  }

  function start() {
    A.loadState();
    Promise.all([A.loadData(), A.connectCloud()]).then(resume, function () {
      A.frame({ title: "CCNA 200-301 v2.0" }, [
        h("div", { class: "notice", text: "The practice content could not be loaded. If this is your first visit you need a connection once; after that the app works offline." }),
        h("button", { class: "btn", type: "button", text: "Try again", onclick: start })]);
    });
  }
  start();

  /* Offline support. The service worker keeps a full copy of the app on the phone. */
  if ("serviceWorker" in navigator && !A.hosted) {
    /* A phone keeps a home-screen app alive for days, so also look for a new version every time the app comes back to the front. */
    var check = function () { navigator.serviceWorker.getRegistration().then(function (reg) { if (reg) reg.update(); }).catch(function () { /* offline */ }); };
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").then(check, function () { /* offline support unavailable: the app still works online */ }); });
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") check(); });
    /* When a new version is saved the page is deliberately NOT reloaded: a reload in the middle of reading looks like
       the app refreshing itself, and if the server briefly hands out old and new copies it can repeat. The new
       version is used the next time the app opens. */
  }
})(window.CCNA);
