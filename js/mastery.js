/* mastery.js: the adaptive part of the app.
   - Mastery per exam objective, worked out from every answer: placement test, quizzes, mocks, the daily
     session and the questions inside the courses. Recent answers count more; certain-but-wrong counts most.
   - A review queue: a question you get wrong comes back after 1 day, then 3, then 7, until you get it right each time.
   - "Learn this" links from a wrong answer to the course chapter (or lesson) that teaches it.
   - The daily session: recap, one chapter, a 10-question quiz, 5 timed subnetting questions, due flashcards.
   - The exam-ready bar: the last two full mocks at 85%+ and every domain at 80%+ mastery. */
(function (A) {
  "use strict";
  var h = A.h, frame = A.frame, DOMAINS = A.DOMAINS;
  var READY_MOCK = 85, READY_DOMAIN = 0.8, PRIOR = 0.4, PRIOR_W = 2, HALF_LIFE = 45;

  /* ---------- which chapter teaches a question (matched on the question's topic) ---------- */
  var CH = {
    subnet: [[/./, 6]],
    trunk: [[/802\.1Q|Native VLAN/, 1], [/DTP/, 2], [/Allowed VLAN|show interfaces trunk/, 3]],
    etherchannel: [[/EtherChannel modes/, 1], [/EtherChannel|etherchannel/, 2]],
    stp: [[/Root bridge|priority|Extended system|Root primary/i, 1], [/Root port|Designated|show spanning/, 2], [/RSTP|Rapid/, 3], [/BPDU|PortFast|Root guard|Loop guard|Err-disable|protection/, 4]],
    voice: [[/voice|Voice|PoE/, 1]],
    ipv6: [[/abbreviation/, 1], [/EUI/, 2], [/address types/, 3], [/prefix sizing/, 0]],
    routes: [[/source codes|entries|Local routes/, 0], [/Longest prefix|Default route|Equal-cost/, 1], [/Administrative|Route selection/, 2], [/Floating/, 4], [/static|Static|Host routes|IPv6 static/, 3], [/IPv6 routing table/, 0]],
    ospf: [[/cost/, 1], [/adjacency|neighbour states/, 2], [/router ID|DR\/BDR/, 3], [/OSPFv3|network statement|passive|interface configuration|default route/, 4], [/./, 0]],
    fhrp: [[/HSRP/, 1], [/VRRP|virtual MAC/, 2]],
    nat: [[/terminology|verification/, 1], [/Static NAT|Dynamic NAT|PAT/, 0], [/troubleshooting/, 2]],
    acl: [[/processing|Implicit deny/, 0], [/Wildcard|host and any/, 1], [/number ranges|type and placement|established/, 2], [/direction|per interface|Named|VTY|Router-generated/, 3]]
  };
  A.chapterFor = function (q) {
    var cs = A.COURSES.filter(function (c) { return (c.obj || []).indexOf(q.objective) >= 0; }), i, j;
    for (i = 0; i < cs.length; i++) { var m = CH[cs[i].id] || []; for (j = 0; j < m.length; j++) if (m[j][0].test(q.topic || "")) return { course: cs[i], at: m[j][1] }; }
    return null;
  };
  /* A button under a wrong answer: open the chapter (or lesson) that teaches it, then come back. */
  A.studyLink = function (q, back) {
    var c = A.chapterFor(q), lesson = !c && A.lessons().filter(function (d) { return d.objective === q.objective; })[0];
    if (!c && !lesson) return null;
    var label = c ? c.course.title.replace(/ from zero$/, "") + ", chapter " + (c.at + 1) + ": " + c.course.chapters[c.at].t : "Lesson " + q.objective + ": " + lesson.title.replace(/^[\d.]+\s*/, "");
    return h("div", { class: "panel stack tight learn-link" }, [h("span", { class: "eyebrow", text: "Learn this properly" }), h("span", { class: "small", text: label }),
      h("button", { class: "btn ghost", type: "button", text: c ? "Open the chapter" : "Open the lesson", onclick: function () {
        if (c) A.runCourse(c.course.id, c.at, back, { one: true, doneText: "Back to the question" }); else A.runLesson(lesson, 0, back); } })]);
  };

  /* ---------- course questions ---------- */
  A.noteCourseAnswer = function (obj, ok) {
    var ca = A.ST.learn.ca || (A.ST.learn.ca = {}), e = ca[obj] || (ca[obj] = [0, 0]);
    e[0] += ok ? 1 : 0; e[1] += 1; A.touch("learn");
  };

  /* ---------- review queue: back after 1, 3 and 7 days ---------- */
  var GAPS = [1, 3, 7];
  function rv() { return A.ST.learn.rv || (A.ST.learn.rv = {}); }
  A.reviewNote = function (q, ok) {
    if (!q || !A.D.byId[q.id]) return;
    var r = rv(), e = r[q.id], t = A.today();
    if (!ok) r[q.id] = { d: A.today(GAPS[0]), s: 0 };
    else if (e && e.d <= t) { e.s += 1; if (e.s >= GAPS.length) delete r[q.id]; else e.d = A.today(GAPS[e.s]); }
    A.touch("learn");
  };
  var baseRecord = A.recordAnswer;
  A.recordAnswer = function (q, ok) { baseRecord(q, ok); A.reviewNote(q, ok); };
  A.reviewDue = function () {
    var r = rv(), t = A.today();
    return Object.keys(r).filter(function (id) { return r[id].d <= t && A.D.byId[id]; }).sort(function (a, b) { return r[a].d < r[b].d ? -1 : r[a].d > r[b].d ? 1 : 0; }).map(function (id) { return A.D.byId[id]; });
  };
  A.reviewWaiting = function () { return Object.keys(rv()).length; };

  /* ---------- mastery ---------- */
  function decay(ts) { var age = (Date.now() - new Date(ts).getTime()) / 864e5; return Math.pow(0.5, Math.max(0, age) / HALF_LIFE); }
  A.objectives = function () { return Object.keys(A.D.plan.objectives || {}).sort(function (a, b) { var x = a.split("."), y = b.split("."); return x[0] - y[0] || x[1] - y[1]; }); };
  /* returns { "1.4": { m: 0..1, n: answers counted }, ... } */
  A.masteryAll = function () {
    var acc = {}, p = A.LS.get("placement");
    function add(o, ok, w, d) { var e = acc[o] || (acc[o] = [0, 0, 0]); e[0] += ok * d; e[1] += w * d; e[2] += w; }
    if (p && p.complete) {
      var d0 = decay(p.finished);
      p.answers.forEach(function (a) {
        if (a.correct) add(a.objective, a.conf === 1 ? 0.5 : 1, 1, d0);
        else add(a.objective, 0, a.conf === 3 ? 3 : a.conf === 2 ? 2 : 1, d0);
      });
    }
    A.H.forEach(function (r) {
      if (r.kind !== "quiz" && r.kind !== "mock") return;
      var d = decay(r.ts), o;
      if (r.mx) { for (o in r.mx) { var e = acc[o] || (acc[o] = [0, 0, 0]); e[0] += r.mx[o][0] * d; e[1] += r.mx[o][1] * d; e[2] += r.mx[o][1]; } }
      else if (r.by_objective) { for (o in r.by_objective) { var b = r.by_objective[o]; add(o, 0, 0, 0); acc[o][0] += b[0] * d; acc[o][1] += b[1] * d; acc[o][2] += b[1]; } }
    });
    var ca = A.ST.learn.ca || {}, o2;
    for (o2 in ca) { var c = acc[o2] || (acc[o2] = [0, 0, 0]); c[0] += ca[o2][0] * 0.5; c[1] += ca[o2][1] * 0.5; c[2] += ca[o2][1] * 0.5; }
    var out = {};
    A.objectives().forEach(function (o) { var e = acc[o] || [0, 0, 0]; out[o] = { m: (e[0] + PRIOR * PRIOR_W) / (e[1] + PRIOR_W), n: Math.round(e[2]) }; });
    return out;
  };
  A.domainMastery = function (all) {
    all = all || A.masteryAll(); var out = {};
    Object.keys(DOMAINS).forEach(function (d) { var os = A.objectives().filter(function (o) { return o.split(".")[0] === d; });
      out[d] = os.length ? os.reduce(function (a, o) { return a + (all[o].n ? all[o].m : 0); }, 0) / os.length : 0; });   /* an objective you have never answered counts as 0 */
    return out;
  };
  /* weakest first; only objectives that have questions to practise */
  function ranked(all) {
    var has = {}; A.D.questions.forEach(function (q) { has[q.objective] = 1; });
    return A.objectives().filter(function (o) { return has[o]; }).sort(function (a, b) { return all[a].m - all[b].m || DOMAINS[b.split(".")[0]][1] - DOMAINS[a.split(".")[0]][1]; });
  }
  A.weakObjectives = function () { var all = A.masteryAll(); return ranked(all).filter(function (o) { return all[o].m < 0.6; }); };
  A.nextStudy = function () {
    var all = A.masteryAll(), list = ranked(all), i, c;
    if (!A.placementDone() && !A.H.some(function (r) { return r.kind === "quiz" || r.kind === "mock"; })) return null;
    for (i = 0; i < list.length && all[list[i]].m < READY_DOMAIN; i++) {
      c = A.COURSES.filter(function (k) { return (k.obj || []).indexOf(list[i]) >= 0 && !A.courseFinished(k); })[0];
      if (c) return { course: c, objective: list[i] };
    }
    return list.length ? { objective: list[0] } : null;
  };

  /* ---------- exam ready ---------- */
  A.examReady = function () {
    var mocks = A.hist("mock").filter(function (m) { return m.full; }).slice(-2), good = mocks.filter(function (m) { return m.percent >= READY_MOCK; }).length;
    var dm = A.domainMastery(), score = Math.min(good, 2) / 2 * 30;
    Object.keys(DOMAINS).forEach(function (d) { score += Math.min(1, dm[d] / READY_DOMAIN) * 14; });
    var domOK = Object.keys(DOMAINS).every(function (d) { return dm[d] >= READY_DOMAIN; });
    return { score: Math.round(score), mocks: mocks, good: good, dm: dm, ready: good >= 2 && domOK };
  };
  A.examReadyPanel = function (compact) {
    var r = A.examReady();
    var kids = [h("div", { class: "bar-head" }, [h("strong", { text: r.ready ? "Exam ready" : "Exam ready: " + r.score + "%" }), h("span", { class: "small muted", text: r.ready ? "Book it" : "Goal 100%" })]),
      h("div", { class: "track big" }, [h("div", { class: "fill", style: "width:" + r.score + "%" })]),
      h("p", { class: "small muted", text: "Needs: your last two full mocks at " + READY_MOCK + "%+ (" + (r.mocks.length ? r.mocks.map(function (m) { return Math.round(m.percent) + "%"; }).join(", ") : "none yet") + ") and every domain at " + Math.round(READY_DOMAIN * 100) + "%+ mastery." })];
    if (!compact) Object.keys(DOMAINS).forEach(function (d) { var v = Math.round(r.dm[d] * 100);
      kids.push(h("div", { class: "stack tight" + A.tone(d) }, [h("div", { class: "bar-head" }, [h("span", {}, [h("span", { class: "dot", "aria-hidden": "true" }), d + ". " + DOMAINS[d][0]]), h("span", { text: v + "%" + (v >= 80 ? " ✓" : "") })]),
        h("div", { class: "track goal" }, [h("div", { class: "fill", style: "width:" + v + "%" })])])); });
    return h("div", { class: "panel bars ready-panel", id: "exam-ready" }, kids);
  };

  /* ---------- a quiz that asks how sure you are, and teaches on a wrong answer ---------- */
  A.runSessionQuiz = function (label, qs, opts) {
    opts = opts || {};
    var i = 0, sheet = [], mx = {}, started = Date.now();
    function finish() {
      if (sheet.length) { var s = A.summarise(sheet); s.kind = "quiz"; s.label = label; s.mx = mx; s.sure_wrong = sheet.filter(function (x) { return !x.correct && x.conf === 3; }).length; s.duration_s = Math.round((Date.now() - started) / 1000); A.addHistory(s); opts.onDone(s); }
      else opts.onDone(null);
    }
    function step() {
      if (i >= qs.length) return finish();
      var q = qs[i], layout = A.newLayout(q), out = h("div", { class: "stack" }), conf = [], given = null, res = null;
      var ui = A.questionUI(q, layout, function () { conf.forEach(function (b) { b.disabled = ui.value() === null; }); });
      [["Guess", 1], ["Fairly sure", 2], ["Certain", 3]].forEach(function (c) { conf.push(h("button", { class: "btn", type: "button", disabled: true, text: c[0], onclick: function () { submit(c[1]); } })); });
      var confRow = h("div", { class: "stack tight" }, [h("p", { class: "small muted", text: "How sure are you? Tapping one checks your answer." }), h("div", { class: "row" }, conf)]);
      function submit(c) {
        given = ui.value(); if (given === null) return;
        var ok = A.isCorrect(q, given), w = ok ? 1 : c === 3 ? 3 : c === 2 ? 2 : 1, e = mx[q.objective] || (mx[q.objective] = [0, 0]);
        e[0] += ok ? (c === 1 ? 0.5 : 1) : 0; e[1] += w;
        A.recordAnswer(q, ok); res = { q: q, correct: ok, conf: c }; reveal();
      }
      function reveal() {
        ui.el.hidden = true; confRow.hidden = true;
        var msg = res.correct ? (res.conf === 1 ? "Correct, but you guessed. It will come back." : "Correct.") : res.conf === 3 ? "Incorrect, and you were certain. This is the most useful kind of mistake to fix." : "Incorrect.";
        A.setKids(out, [h("p", { class: "qtext", text: q.question }), q.exhibit ? A.exhibit(q.exhibit) : null,
          h("p", { class: "verdict " + (res.correct ? "ok" : "bad"), text: msg }), A.reviewUI(q, given, layout),
          res.correct ? null : h("p", { class: "small muted", text: "This question comes back tomorrow, then in 3 days, then in a week." }),
          res.correct ? null : A.studyLink(q, function () { paint(); reveal(); }),
          h("button", { class: "btn", type: "button", id: "sq-next", text: i + 1 < qs.length ? "Next question" : "Finish", onclick: function () { sheet.push(res); i++; step(); } })]);
        window.scrollTo(0, 0);
      }
      function paint() {
        frame({ title: label, back: function () { finish(); }, backLabel: "Stop" }, [
          A.plate("Question " + (i + 1) + " of " + qs.length, "Objective " + q.objective, qs.length, function (k) { return k < sheet.length ? (sheet[k].correct ? "done" : "bad") : k === i ? "now" : ""; }),
          DOMAINS[q.domain] ? h("span", { class: "eyebrow pill" + A.tone(q.domain), text: "Domain " + q.domain + " · " + DOMAINS[q.domain][0] }) : null,
          ui.el, confRow, out]);
      }
      paint();
    }
    if (!qs.length) return opts.onDone(null);
    step();
  };

  /* ---------- recap: due reviews first, then older questions from topics you have studied ---------- */
  A.recapSet = function (size) {
    size = size || 8;
    var out = A.reviewDue().slice(0, size), seen = {}, st = A.ST.qstats.stats, cutoff = Date.now() - 3 * 864e5;
    out.forEach(function (q) { seen[q.id] = 1; });
    if (out.length < 5) {
      var studied = {};
      A.COURSES.forEach(function (c) { if (A.courseDone(c.id) > 0) (c.obj || []).forEach(function (o) { studied[o] = 1; }); });
      A.lessons().forEach(function (d) { if (A.lessonDone(d.objective)) studied[d.objective] = 1; });
      var pool = A.D.questions.filter(function (q) { var e = st[q.id]; return studied[q.objective] && !seen[q.id] && (!e || e.t < cutoff); });
      pool.sort(function (a, b) { var x = st[a.id], y = st[b.id]; return (x ? x.t : 0) - (y ? y.t : 0) || Math.random() - 0.5; });
      out = out.concat(A.pickQ(pool.slice(0, 30), 5 - out.length));
    }
    return out;
  };

  /* ---------- the daily session ---------- */
  var STAGES = [["recap", "Recap", "Questions due back today, and older ones from topics you have studied"], ["learn", "Learn", "One chapter on your weakest topic"], ["quiz", "Test", "10 questions on that topic"], ["subnet", "Subnetting", "5 questions against the clock"], ["cards", "Flashcards", "The cards due today"]];
  function state() {
    var s = A.LS.get("session");
    if (s && s.day === A.today()) return s;
    var ns = A.nextStudy() || { objective: (ranked(A.masteryAll())[0] || "1.3") }, all = A.masteryAll();
    s = { day: A.today(), started: Date.now(), target: ns.objective, course: ns.course ? ns.course.id : null, before: all[ns.objective] ? all[ns.objective].m : 0, done: {}, notes: {} };
    A.LS.set("session", s); return s;
  }
  function save(s) { A.LS.set("session", s); }
  function learnPlan(s) {
    var c = s.course && A.COURSES.filter(function (k) { return k.id === s.course; })[0];
    if (c && !A.courseFinished(c)) { var at = Math.min(A.courseDone(c.id), c.chapters.length - 1); return { text: c.title.replace(/ from zero$/, "") + ", chapter " + (at + 1) + " of " + c.chapters.length + ": " + c.chapters[at].t, go: function (back) { A.runCourse(c.id, at, back, { one: true, doneText: "Back to today's session" }); } }; }
    var lesson = A.lessons().filter(function (d) { return d.objective === s.target && !A.lessonDone(d.objective); })[0];
    if (lesson) return { text: "Lesson: " + lesson.title.replace(/^[\d.]+\s*/, ""), go: function (back) { A.runLesson(lesson, 0, back); } };
    return null;
  }
  A.sessionMenu = function () {
    var s = state(), next = STAGES.filter(function (st) { return !s.done[st[0]]; })[0], lp = learnPlan(s), objName = A.objName(s.target);
    var recapN = A.recapSet().length, due = A.dueCards().length;
    if (!recapN && !s.done.recap) { s.done.recap = true; s.notes.recap = "Nothing due yet"; save(s); return A.sessionMenu(); }
    if (!lp && !s.done.learn) { s.done.learn = true; s.notes.learn = "Course done for this topic. Straight to questions"; save(s); return A.sessionMenu(); }
    if (!next) return finished(s);
    var items = STAGES.map(function (st, k) {
      var sub = s.notes[st[0]] || (st[0] === "recap" ? recapN + " questions" + (A.reviewDue().length ? ", " + Math.min(A.reviewDue().length, 8) + " of them due back" : "")
        : st[0] === "learn" ? (lp ? lp.text : st[2]) : st[0] === "quiz" ? "10 questions on " + s.target + " " + objName : st[0] === "cards" ? (due ? due + " due" : "up to 20 new cards") : st[2]);
      return { name: (k + 1) + ". " + st[1], sub: sub, badge: s.done[st[0]] ? "done" : st === next ? "next" : null, done: !!s.done[st[0]], go: function () { run(st[0]); } };
    });
    frame({ title: "Today's session", tab: "home", back: A.home, backLabel: "Today" }, [
      h("div", { class: "stack tight" }, [h("span", { class: "eyebrow", text: "Today's focus · objective " + s.target }), h("h1", { text: objName || "Today's session" }),
        h("p", { class: "muted", text: "About 40 minutes. Picked because it is your weakest topic right now (" + Math.round(s.before * 100) + "% mastery). You can stop between steps and carry on later today." })]),
      h("button", { class: "btn", type: "button", id: "session-go", text: (Object.keys(s.notes).some(function (k) { return /^Done/.test(s.notes[k]); }) ? "Carry on: " : "Start: ") + next[1], onclick: function () { run(next[0]); } }),
      A.modeList(items)]);
  };
  function mark(stage, note) { var s = state(); s.done[stage] = true; if (note) s.notes[stage] = note; save(s); A.sessionMenu(); }
  function run(stage) {
    var s = state(), back = A.sessionMenu;
    if (stage === "recap") return A.runSessionQuiz("Recap", A.recapSet(), { onDone: function (r) { mark("recap", r ? "Done: " + r.correct + " of " + r.total : null); } });
    if (stage === "learn") { var lp = learnPlan(s); if (!lp) return mark("learn");
      var c0 = s.course ? A.courseDone(s.course) : 0, l0 = A.lessonDone(s.target);
      return lp.go(function () { var moved = s.course ? A.courseDone(s.course) > c0 : A.lessonDone(s.target) && !l0; if (moved) mark("learn", "Done: " + lp.text); else back(); }); }
    if (stage === "quiz") { var pool = A.D.questions.filter(function (q) { return q.objective === s.target; });
      return A.runSessionQuiz("Test: objective " + s.target, A.pickQ(pool, 10), { onDone: function (r) { mark("quiz", r ? "Done: " + r.correct + " of " + r.total + (r.sure_wrong ? ", " + r.sure_wrong + " certain but wrong" : "") : null); } }); }
    if (stage === "subnet") return A.runDrill("Daily session", A.genV4, 5, { backTo: back, onDone: function (rec) { mark("subnet", rec ? "Done: " + rec.correct + " of " + rec.total + ", " + rec.avg_time.toFixed(0) + "s average" : null); } });
    if (stage === "cards") { if (!A.dueCards().length && A.D.flashcards.every(function (k) { return A.ST.cards.cards[k.id]; })) return mark("cards", "Nothing due today");
      return A.cardsToday(function () { mark("cards", "Done"); }); }
  }
  function finished(s) {
    var all = A.masteryAll(), after = all[s.target] ? all[s.target].m : 0;
    if (!s.logged) { s.logged = true; save(s); A.addHistory({ kind: "session", target: s.target, before: s.before, after: after, duration_s: Math.round((Date.now() - s.started) / 1000) }); }
    var diff = Math.round((after - s.before) * 100);
    frame({ title: "Session done", tab: "home", back: A.home, backLabel: "Today" }, [
      h("div", { class: "stack tight" }, [h("span", { class: "eyebrow", text: "Today's session complete" }), h("h1", { text: "Done for today" }),
        h("p", { class: "muted", text: "Objective " + s.target + " went from " + Math.round(s.before * 100) + "% to " + Math.round(after * 100) + "% mastery" + (diff > 0 ? " (+" + diff + ")." : ". It went down today, which is normal while a topic is new: the questions you missed come back tomorrow.") })]),
      A.modeList(STAGES.map(function (st) { return { name: st[1], sub: s.notes[st[0]] || "Done", badge: "done", done: true, go: function () {} }; })),
      A.reviewWaiting() ? h("p", { class: "small muted", text: A.reviewWaiting() + " questions are waiting to come back on later days." }) : null,
      A.examReadyPanel(false),
      h("button", { class: "btn", type: "button", text: "Back to Today", onclick: A.home })]);
  }
  A.sessionDoneToday = function () { var s = A.LS.get("session"); return !!(s && s.day === A.today() && s.logged); };
  A.sessionHero = function () {
    var s = A.LS.get("session"), today = s && s.day === A.today(), n = today ? Object.keys(s.notes).filter(function (k) { return /^Done/.test(s.notes[k]); }).length : 0, done = A.sessionDoneToday();
    var ns = today ? { objective: s.target } : A.nextStudy();
    return h("button", { class: "hero", type: "button", id: "session-hero", onclick: A.sessionMenu }, [
      h("span", { class: "eyebrow", text: done ? "Done today ✓" : n ? "In progress · " + n + " of 5 steps done" : "About 40 minutes" }),
      h("span", { class: "hero-title", text: done ? "Today's session is complete" : n ? "Carry on with today's session" : "Start today's session" }),
      h("span", { class: "hero-sub", text: done ? "Come back tomorrow. Anything you got wrong is scheduled to come back." : "Recap, one chapter, a 10-question test, 5 subnetting, flashcards." + (ns && ns.objective ? " Focus: " + ns.objective + " " + A.objName(ns.objective) + "." : "") }),
      h("span", { class: "hero-go", text: done ? "See the summary ›" : (n ? "Carry on" : "Start") + " ›" })]);
  };
})(window.CCNA);
