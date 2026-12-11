// Friday Quizmas Tasks: loader → name/class/skill → timed quiz → result → answers lesson.
import { QUIZZES } from "./questions.js";
import { saveResult, flush } from "./storage.js";
import { startSnow } from "./snow.js";

const CFG = window.FQ_CONFIG;
const $ = (id) => document.getElementById(id);
const ACTIVE_KEY = `${CFG.QUIZ_ID}_active`;
const L = "ABCD";

// Classes taking part (no Basic 1–3 quiz yet) and the quiz group each one uses.
const CLASSES = [
  { group: "b46", name: "Basic 4–6", items: [["B4", "Basic 4", 4], ["B5", "Basic 5", 5], ["B6", "Basic 6", 6]] },
  { group: "jss", name: "JSS 1–3", items: [["J1", "JSS 1", 7], ["J2", "JSS 2", 8], ["J3", "JSS 3", 9]] },
  { group: "ss", name: "SS 1–3", items: [["S1", "SS 1", 10], ["S2", "SS 2", 11], ["S3", "SS 3", 12]] },
];
const SKILLS = [
  { id: "coding", name: "Coding", ic: "💻" },
  { id: "graphics", name: "Graphic Design", ic: "🎨" },
  { id: "video", name: "Video Editing", ic: "🎬" },
];

const safe = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mmss = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const longTime = (s) => { s = Math.round(s); const m = Math.floor(s / 60), r = s % 60; return m ? `${m} min${r ? ` ${r} sec` : ""}` : `${r} sec`; };

// Text with HTML tags inside it: escape it, then show each <tag> as code.
const rich = (t) => esc(t).replace(/&lt;[!\/]?[a-zA-Z](?:[^&]|&quot;|&amp;)*?&gt;/g, (m) => `<code>${m}</code>`);
// Options that are pure code (a tag, a CSS rule or a selector) are shown fully as code.
const isCode = (t) => (/^</.test(t) && !t.replace(/<[^>]*>/g, "").trim()) || /^[.#*]?[a-z-]+\s*(\{|:)/.test(t) || /^[a-z-]+: [^;]+;( and [a-z-]+: [^;]+;)?$/.test(t);
const optHTML = (t) => (isCode(t) ? `<code>${esc(t)}</code>` : rich(t));

// A small highlighter for the HTML and CSS snippets.
function highlight(src) {
  return src.split("\n").map((line) => {
    let out = "";
    const html = /<[!/]?[a-zA-Z]/.test(line);
    const re = html
      ? /(<\/?[!\w-]+)|(\s[\w-]+)(?==)|("[^"]*")|(\/?>)/g
      : /([.#]?[\w*-]+)(?=\s*\{)|([\w-]+)(?=\s*:)|([{};:])/g;
    let last = 0, m;
    while ((m = re.exec(line))) {
      out += esc(line.slice(last, m.index));
      const cls = html ? ["tk-tag", "tk-attr", "tk-str", "tk-tag"][[1, 2, 3, 4].find((i) => m[i] !== undefined) - 1]
        : ["tk-sel", "tk-prop", "tk-punc"][[1, 2, 3].find((i) => m[i] !== undefined) - 1];
      out += `<span class="${cls}">${esc(m[0])}</span>`;
      last = m.index + m[0].length;
    }
    out += esc(line.slice(last));
    return `<span class="ln">${out || " "}</span>`;
  }).join("");
}

// A scene box (e.g. a list of keyframes) is shown as plain lines, without code colours.
const boxHTML = (q) => q.code ? highlight(q.code) : q.scene.split("\n").map((l) => `<span class="ln">${esc(l)}</span>`).join("");

// ------------------------------------------------------------------ screens
function show(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
  window.scrollTo(0, 0);
}
let toastT;
function toast(msg, ms = 3200) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("show"), ms);
}
function openModal(id) { $(id).hidden = false; const b = $(id).querySelector("button"); if (b) setTimeout(() => b.focus(), 50); }
function closeModal(id) { $(id).hidden = true; }

// ------------------------------------------------------------------ 1. loader
function runLoader() {
  const tips = ["Wrapping up your questions…", "Hanging the ornaments…", "Warming up the timer…", "Almost ready…"];
  const total = Math.max(5, CFG.LOADER_SECONDS || 5) * 1000, t0 = performance.now();
  return new Promise((done) => {
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / total);
      $("loadFill").style.width = `${Math.round(p * 100)}%`;
      $("loadTip").textContent = tips[Math.min(tips.length - 1, Math.floor(p * tips.length))];
      if (p < 1) requestAnimationFrame(step); else setTimeout(done, 250);
    };
    requestAnimationFrame(step);
  });
}

// ------------------------------------------------------------------ 2. entry
const entry = { cls: null, skill: null };
function quizFor(skill, group) { return QUIZZES[skill] && QUIZZES[skill][group]; }

function buildEntry() {
  $("classPicker").innerHTML = CLASSES.map((g) => `
    <div class="cgroup"><small>${g.name}</small><div class="crow">
      ${g.items.map(([id, label, n]) => `<button type="button" class="pick" data-id="${id}" aria-pressed="false">${label}<small>Grade ${n}</small></button>`).join("")}
    </div></div>`).join("");
  $("skillPicker").innerHTML = SKILLS.map((s) => {
    const ready = !!QUIZZES[s.id];
    return `<button type="button" class="pick" data-skill="${s.id}" aria-pressed="false" ${ready ? "" : "disabled"}><span class="ic">${s.ic}</span>${s.name}${ready ? "" : "<small>Coming soon</small>"}</button>`;
  }).join("");
  $("classPicker").addEventListener("click", (e) => {
    const b = e.target.closest(".pick"); if (!b) return;
    const g = CLASSES.find((c) => c.items.some((i) => i[0] === b.dataset.id));
    const it = g.items.find((i) => i[0] === b.dataset.id);
    entry.cls = { id: it[0], label: it[1], n: it[2], group: g.group, groupName: g.name };
    markPicked("#classPicker .pick", b);
    updateInfo();
  });
  $("skillPicker").addEventListener("click", (e) => {
    const b = e.target.closest(".pick"); if (!b || b.disabled) return;
    entry.skill = b.dataset.skill;
    markPicked("#skillPicker .pick", b);
    updateInfo();
  });
  $("entryForm").addEventListener("submit", (e) => { e.preventDefault(); startQuiz(); });
}
function markPicked(sel, btn) {
  document.querySelectorAll(sel).forEach((b) => { b.classList.toggle("sel", b === btn); b.setAttribute("aria-pressed", b === btn); });
  $("entryError").textContent = "";
}
function updateInfo() {
  const q = entry.cls && quizFor(entry.skill, entry.cls.group);
  $("quizInfo").hidden = !q;
  if (q) $("quizInfo").innerHTML = `<span>📚 <b>${esc(q.title)}</b></span><span>❓ <b>${q.questions.length}</b> questions</span><span>⏱️ <b>${q.minutes}</b> minutes</span><span>When time runs out, your answers are submitted automatically.</span>`;
}

// ------------------------------------------------------------------ 3. quiz
let S = null;      // the running quiz (also kept in localStorage, so a refresh doesn't reset the timer)
let tickT = null;
const Q = () => quizFor(S.skill, S.cls.group);
const questionAt = (pos) => Q().questions[S.order[pos]];

function startQuiz() {
  const name = $("playerName").value.trim().replace(/\s+/g, " ");
  const err = $("entryError");
  if (name.length < 3 || !/[a-zA-Z]/.test(name)) { err.textContent = "Please type your full name."; $("playerName").focus(); return; }
  if (!entry.cls) { err.textContent = "Please pick your class."; return; }
  if (!entry.skill) { err.textContent = "Please pick your skill."; return; }
  const quiz = quizFor(entry.skill, entry.cls.group);
  if (!quiz) { err.textContent = "This quiz isn't ready yet. Please ask your teacher."; return; }
  const now = Date.now();
  S = {
    name, cls: entry.cls, skill: entry.skill, pos: 0,
    order: shuffle(quiz.questions.map((_, i) => i)),
    optOrder: quiz.questions.map((q) => shuffle(q.o.map((_, i) => i))),
    answers: quiz.questions.map(() => null),   // original option index chosen, per original question
    startedAt: now, deadline: now + quiz.minutes * 60000, warned: {},
  };
  safe.set(ACTIVE_KEY, S);
  beginQuiz();
}

function beginQuiz() {
  const quiz = Q(), skill = SKILLS.find((s) => s.id === S.skill);
  $("qWho").textContent = S.name;
  $("qMeta").textContent = `${S.cls.label} · ${skill.name} · ${quiz.questions.length} questions`;
  $("dots").innerHTML = S.order.map((_, p) => `<button type="button" class="dot" data-p="${p}" aria-label="Question ${p + 1}">${p + 1}</button>`).join("");
  show("quiz");
  renderQuestion();
  clearInterval(tickT);
  tick();
  tickT = setInterval(tick, 250);
}

function renderQuestion() {
  const quiz = Q(), n = quiz.questions.length, qi = S.order[S.pos], q = quiz.questions[qi];
  $("qCount").textContent = `Question ${S.pos + 1} of ${n}`;
  const answered = S.answers.filter((a) => a !== null).length;
  $("qAnswered").textContent = `${answered} of ${n} answered`;
  $("progFill").style.width = `${(answered / n) * 100}%`;
  const card = $("qcard");
  if (card.dataset.pos !== String(S.pos)) { card.dataset.pos = S.pos; card.style.animation = "none"; void card.offsetWidth; card.style.animation = ""; }
  $("qCode").hidden = !(q.code || q.scene);
  $("qCode").classList.toggle("scene", !!q.scene);
  if (q.code || q.scene) $("qCode").firstElementChild.innerHTML = boxHTML(q);
  $("qText").innerHTML = rich(q.q);
  $("options").innerHTML = S.optOrder[qi].map((oi, k) => `
    <button type="button" class="opt${S.answers[qi] === oi ? " sel" : ""}" role="radio" aria-checked="${S.answers[qi] === oi}" data-oi="${oi}">
      <span class="L">${L[k]}</span><span class="T">${optHTML(q.o[oi])}</span>
    </button>`).join("");
  document.querySelectorAll(".dot").forEach((d) => {
    const p = +d.dataset.p;
    d.classList.toggle("cur", p === S.pos);
    d.classList.toggle("done", S.answers[S.order[p]] !== null);
  });
  $("prevBtn").disabled = S.pos === 0;
  $("nextBtn").textContent = S.pos === n - 1 ? "Finish ✓" : "Next →";
}

$("options").addEventListener("click", (e) => {
  const b = e.target.closest(".opt"); if (!b || !S) return;
  const qi = S.order[S.pos];
  S.answers[qi] = +b.dataset.oi;
  safe.set(ACTIVE_KEY, S);
  renderQuestion();
});
$("options").addEventListener("keydown", (e) => {
  if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
  const opts = [...document.querySelectorAll(".opt")], i = opts.indexOf(document.activeElement);
  if (i < 0) return;
  e.preventDefault();
  opts[(i + (e.key === "ArrowDown" ? 1 : opts.length - 1)) % opts.length].focus();
});
$("dots").addEventListener("click", (e) => { const d = e.target.closest(".dot"); if (!d) return; S.pos = +d.dataset.p; safe.set(ACTIVE_KEY, S); renderQuestion(); });
$("prevBtn").addEventListener("click", () => { if (S.pos > 0) { S.pos--; safe.set(ACTIVE_KEY, S); renderQuestion(); } });
$("nextBtn").addEventListener("click", () => {
  if (S.pos < S.order.length - 1) { S.pos++; safe.set(ACTIVE_KEY, S); renderQuestion(); }
  else askSubmit();
});
$("submitBtn").addEventListener("click", askSubmit);

function askSubmit() {
  const n = S.answers.length, answered = S.answers.filter((a) => a !== null).length, left = (S.deadline - Date.now()) / 1000;
  $("cText").innerHTML = `You have answered <b>${answered} of ${n}</b> questions and still have <b>${mmss(left)}</b> left.` +
    (answered < n ? `<br>${n - answered} unanswered question${n - answered > 1 ? "s" : ""} will score 0.` : "") +
    `<br>Once you submit, you can't change your answers.`;
  openModal("confirmModal");
}
$("cNo").addEventListener("click", () => closeModal("confirmModal"));
$("cYes").addEventListener("click", () => { closeModal("confirmModal"); finish("Submitted early"); });

function tick() {
  if (!S) return;
  const total = Q().minutes * 60, left = Math.max(0, (S.deadline - Date.now()) / 1000);
  $("tText").textContent = mmss(Math.ceil(left));
  $("tArc").style.strokeDashoffset = String(119.4 * (1 - left / total));
  const t = $("timer");
  t.classList.toggle("warn", left <= total * 0.25 && left > 60);
  t.classList.toggle("danger", left <= 60);
  $("timer").setAttribute("aria-label", `${mmss(Math.ceil(left))} left`);
  for (const [mark, msg] of [[300, "⏱️ 5 minutes left!"], [60, "⏰ 1 minute left! Check your answers."]]) {
    if (total > mark && left <= mark && !S.warned[mark]) { S.warned[mark] = true; safe.set(ACTIVE_KEY, S); toast(msg); }
  }
  if (left <= 0) finish("Time up");
}

// ------------------------------------------------------------------ 4. results
let R = null;
function finish(how) {
  if (!S || S.done) return;
  S.done = true;
  clearInterval(tickT);
  closeModal("confirmModal");
  const quiz = Q(), n = quiz.questions.length, allowed = quiz.minutes * 60;
  const spent = Math.min(allowed, Math.round((Date.now() - S.startedAt) / 1000));
  const correct = quiz.questions.filter((q, i) => S.answers[i] === q.a).length;
  const pct = Math.round((correct / n) * 100);
  R = { S, quiz, correct, n, pct, spent, how };
  safe.del(ACTIVE_KEY);
  showResults();
  if (how === "Time up") openModal("timeupModal");

  const skill = SKILLS.find((s) => s.id === S.skill);
  const detail = S.order.map((qi, p) => {
    const a = S.answers[qi], q = quiz.questions[qi];
    return `Q${p + 1}: ${a === null ? "–" : a === q.a ? "✓" : "✗"}`;
  }).join("  ");
  const now = new Date();
  saveResult({
    type: "friday", quiz: CFG.QUIZ_ID, timestamp: now.toISOString(),
    name: S.name, grade: S.cls.label, gradeNumber: S.cls.n, group: S.cls.groupName,
    skill: skill.name, quizTitle: quiz.title, score: correct, maxScore: n, percent: pct,
    secondsSpent: spent, secondsAllowed: allowed, timeSpent: longTime(spent), ended: how,
    answers: detail, device: matchMedia("(pointer: coarse)").matches ? "Phone/Tablet" : "Computer",
  }).then(saved);
}
function saved(status) {
  const el = $("saveStatus");
  el.classList.toggle("ok", status === "sent");
  el.textContent = status === "sent" ? "✓ Your result has been saved." :
    status === "queued" ? "✓ Saved on this device (score sheet not connected yet)." :
    "✓ Saved on this device. It will be sent when the internet is back.";
}

function showResults() {
  const { S: s, correct, n, pct, spent, how } = R;
  const first = s.name.split(" ")[0];
  const [title, badge] = pct === 100 ? [`Perfect, ${first}! 🎉`, "💯 Perfect score"] :
    pct >= 80 ? [`Excellent work, ${first}!`, "⭐ Star coder"] :
    pct >= 60 ? [`Good job, ${first}!`, "🔥 On the right track"] :
    pct >= 40 ? [`Nice try, ${first}!`, "🚀 Keep practising"] : [`Don't give up, ${first}!`, "🌱 Learning mode"];
  $("resKicker").textContent = how === "Time up" ? "Time's up · auto-submitted" : "Quiz submitted";
  $("resTitle").textContent = title;
  $("resBadge").textContent = badge;
  $("resScore").textContent = correct;
  $("resMax").textContent = `/ ${n}`;
  $("sCorrect").textContent = `${correct}/${n}`;
  $("sPct").textContent = `${pct}%`;
  $("sTime").textContent = mmss(spent);
  $("resEnded").textContent = `${s.cls.label} · ${how === "Time up" ? "Submitted automatically when time ran out" : "Submitted with time to spare"} · ${longTime(spent)} used`;
  $("saveStatus").textContent = "Saving your result…";
  $("saveStatus").classList.remove("ok");
  $("rArc").style.strokeDashoffset = "326.7";
  show("results");
  requestAnimationFrame(() => requestAnimationFrame(() => { $("rArc").style.strokeDashoffset = String(326.7 * (1 - pct / 100)); }));
}
$("tuOk").addEventListener("click", () => closeModal("timeupModal"));
$("newBtn").addEventListener("click", () => {
  S = null; R = null;
  $("playerName").value = "";
  entry.cls = null;
  document.querySelectorAll("#classPicker .pick").forEach((b) => { b.classList.remove("sel"); b.setAttribute("aria-pressed", "false"); });
  updateInfo();
  show("entry");
  flush();
});

// ------------------------------------------------------------------ 5. the answers lesson
let lp = 0, introDone = false, lessonTimers = [];
$("lessonBtn").addEventListener("click", () => {
  if (!R) return;
  lp = 0;
  const s = R.S;
  $("lTiles").innerHTML = s.order.map((qi, p) => {
    const a = s.answers[qi], st = a === null ? "skip" : a === R.quiz.questions[qi].a ? "right" : "wrong";
    return `<button type="button" class="tile ${st}" data-p="${p}" aria-label="Question ${p + 1}: ${st === "right" ? "correct" : st === "wrong" ? "wrong" : "not answered"}">${p + 1}</button>`;
  }).join("");
  $("lSub").textContent = `${s.name.split(" ")[0]}, you got ${R.correct} of ${R.n}. Let's go through them.`;
  openModal("lessonModal");
  renderLesson();
});
$("lTiles").addEventListener("click", (e) => { const t = e.target.closest(".tile"); if (!t) return; lp = +t.dataset.p; renderLesson(); });
$("lPrev").addEventListener("click", () => { if (lp > 0) { lp--; renderLesson(); } });
$("lNext").addEventListener("click", () => { if (lp < R.n - 1) { lp++; renderLesson(); } else closeModal("lessonModal"); });
$("lClose").addEventListener("click", () => closeModal("lessonModal"));
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!$("lessonModal").hidden) closeModal("lessonModal");
  else if (!$("confirmModal").hidden) closeModal("confirmModal");
});

function renderLesson() {
  lessonTimers.forEach(clearTimeout); lessonTimers = [];
  const s = R.S, qi = s.order[lp], q = R.quiz.questions[qi], a = s.answers[qi];
  const letter = (oi) => L[s.optOrder[qi].indexOf(oi)];
  const st = a === null ? "skip" : a === q.a ? "right" : "wrong";
  document.querySelectorAll(".tile").forEach((t) => t.classList.toggle("cur", +t.dataset.p === lp));
  const cur = document.querySelector(".tile.cur"); if (cur) cur.scrollIntoView({ block: "nearest", inline: "center" });
  $("lPos").textContent = `${lp + 1} / ${R.n}`;
  $("lPrev").disabled = lp === 0;
  $("lNext").textContent = lp === R.n - 1 ? "Done ✓" : "Next →";

  const msgs = [];
  if (!introDone) {
    introDone = true;
    msgs.push(["coach", `<h4>Hi ${esc(s.name.split(" ")[0])}! 👋</h4>I'm your Quizmas Coach. For each question I'll show what you picked, the right answer, <b>why</b> it's right, and an example. Tap the numbers above to jump around.`]);
  }
  msgs.push(["coach", `<h4>Question ${lp + 1}</h4>${q.code || q.scene ? `<pre class="code${q.scene ? " scene" : ""}"><code>${boxHTML(q)}</code></pre>` : ""}${rich(q.q)}`]);
  msgs.push(["me", a === null ? "<i>I didn't answer this one.</i>" : `I picked <b>${letter(a)}.</b> ${optHTML(q.o[a])}`]);
  const verdict = st === "right" ? `<span class="tag right">✓ Correct</span>` : st === "wrong" ? `<span class="tag wrong">✗ Not quite</span>` : `<span class="tag skip">Not answered</span>`;
  msgs.push(["coach", `${verdict}<span class="ans good">The answer is <b>${letter(q.a)}.</b> ${optHTML(q.o[q.a])}</span><br><b>Why:</b> ${rich(q.why)}`]);
  msgs.push(["coach", `<b>💡 Example:</b> ${rich(q.ex)}`]);

  const chat = $("chat");
  chat.innerHTML = "";
  let delay = 0;
  msgs.forEach(([who, html], i) => {
    const isCoach = who === "coach";
    if (isCoach && i > 0) {
      lessonTimers.push(setTimeout(() => {
        const t = document.createElement("div");
        t.className = "bubble typing"; t.innerHTML = "<i></i><i></i><i></i>"; t.dataset.typing = "1";
        chat.appendChild(t); chat.scrollTop = chat.scrollHeight;
      }, delay));
      delay += 550;
    }
    lessonTimers.push(setTimeout(() => {
      chat.querySelectorAll("[data-typing]").forEach((x) => x.remove());
      const b = document.createElement("div");
      b.className = `bubble${isCoach ? "" : " me"}`;
      b.innerHTML = html;
      chat.appendChild(b);
      chat.scrollTop = chat.scrollHeight;
    }, delay));
    delay += isCoach ? 250 : 350;
  });
}

// ------------------------------------------------------------------ start
buildEntry();
startSnow($("snow"));
flush();
runLoader().then(() => {
  const saved = safe.get(ACTIVE_KEY, null);
  if (saved && saved.name && quizFor(saved.skill, saved.cls && saved.cls.group) && !saved.done) {
    S = saved;
    S.warned = S.warned || {};
    beginQuiz();                         // carry on with the same timer
    if (Date.now() < S.deadline) toast("Welcome back! Your timer kept running.");
  } else {
    show("entry");
    setTimeout(() => $("playerName").focus(), 300);
  }
});
window.__FQ = { get S() { return S; }, get R() { return R; } };
