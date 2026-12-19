import { START, TOTAL_WEEKS, WEEKLY_GOAL_HOURS, PHASES, SHOPPING, TOOLS, CHANNELS } from "./roadmap.js";

const DAY = 24 * 60 * 60 * 1000;
const PLANNED_HOURS = PHASES.reduce((n, p) => n + p.hours, 0);
const ALL_LESSONS = PHASES.flatMap((p) => p.lessons);

let state = null;
let openPhases = null; // phase ids whose <details> is open; null = not initialised yet
let timerShown = null; // startedAt of the timer the controls were last set up for
let busy = false;

// ---------- small helpers ----------

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

const $ = (id) => document.getElementById(id);

function parseDay(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function dayString(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function todayDate() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

// Week number in the plan (1-based); dates before the start count as week 0.
function weekOf(date) {
  const days = Math.round((date - parseDay(START)) / DAY);
  return days < 0 ? 0 : Math.floor(days / 7) + 1;
}

function weekStart(week) {
  return new Date(parseDay(START).getTime() + (week - 1) * 7 * DAY);
}

const fmtShort = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const fmtDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const fmtLong = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

function fmtHours(minutes) {
  const hrs = minutes / 60;
  return `${hrs >= 10 ? Math.round(hrs) : Math.round(hrs * 10) / 10} h`;
}

function fmtDuration(minutes) {
  const hh = Math.floor(minutes / 60);
  const mm = minutes % 60;
  if (!hh) return `${mm} min`;
  return mm ? `${hh} h ${String(mm).padStart(2, "0")}` : `${hh} h`;
}

function phaseName(id) {
  if (id === 0) return "General";
  const p = PHASES.find((x) => x.id === id);
  return p ? `${p.id}. ${p.title}` : `Phase ${id}`;
}

function bar(fraction, cls = "") {
  const fill = h("span", { class: "bar-fill" });
  fill.style.width = `${Math.max(0, Math.min(1, fraction)) * 100}%`;
  return h("span", { class: `bar ${cls}`, role: "presentation" }, fill);
}

// ---------- API ----------

async function api(method, path, body) {
  const opts = { method, headers: {} };
  if (body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `${res.status} ${res.statusText}`);
  return data;
}

async function mutate(method, path, body) {
  if (busy) return;
  busy = true;
  try {
    state = await api(method, path, body);
    hideBanner();
    render();
  } catch (e) {
    showBanner(`Couldn't save: ${e.message}`);
    await load();
  } finally {
    busy = false;
  }
}

async function load() {
  try {
    state = await api("GET", "/api/state");
    hideBanner();
    render();
  } catch (e) {
    showBanner(`Couldn't load the tracker: ${e.message}`);
  }
}

function showBanner(msg) {
  $("banner").textContent = msg;
  $("banner").hidden = false;
}

function hideBanner() {
  $("banner").hidden = true;
}

// ---------- derived numbers ----------

function currentWeek() {
  return weekOf(todayDate());
}

function currentPhase() {
  const w = Math.max(1, Math.min(TOTAL_WEEKS, currentWeek()));
  return PHASES.find((p) => w >= p.weeks[0] && w <= p.weeks[1]) ?? PHASES[0];
}

function minutesByPhase() {
  const m = new Map();
  for (const s of state.sessions) m.set(s.phase, (m.get(s.phase) ?? 0) + s.minutes);
  return m;
}

function minutesByWeek() {
  const m = new Map();
  for (const s of state.sessions) {
    const w = Math.max(1, weekOf(parseDay(s.date)));
    m.set(w, (m.get(w) ?? 0) + s.minutes);
  }
  return m;
}

function lessonsDone(lessons = ALL_LESSONS) {
  return lessons.filter((l) => state.lessons[l.id]).length;
}

// Where the plan says you should be (in weeks of lessons), compared with lessons done.
function scheduleDelta() {
  const elapsedDays = Math.round((todayDate() - parseDay(START)) / DAY);
  if (elapsedDays < 0) return null;
  let doneWeeks = 0;
  for (const p of PHASES) {
    const span = p.weeks[1] - p.weeks[0] + 1;
    doneWeeks += (span * lessonsDone(p.lessons)) / p.lessons.length;
  }
  const expectedWeeks = Math.min(TOTAL_WEEKS, elapsedDays / 7);
  return doneWeeks - expectedWeeks;
}

// ---------- rendering ----------

function render() {
  if (!state) return;
  if (openPhases === null) openPhases = new Set([currentPhase().id]);
  renderLede();
  renderStats();
  renderTimer();
  renderWeeks();
  renderPhases();
  renderShopping();
  renderSessions();
}

function renderLede() {
  const w = currentWeek();
  const end = new Date(weekStart(TOTAL_WEEKS).getTime() + 6 * DAY);
  const where =
    w < 1
      ? `Starts ${fmtLong.format(parseDay(START))}`
      : w > TOTAL_WEEKS
        ? `Past the ${TOTAL_WEEKS}-week plan`
        : `Week ${w} of ${TOTAL_WEEKS} · phase ${currentPhase().id}, ${currentPhase().title.toLowerCase()}`;
  $("lede").textContent = `${where}. Target: running on the balcony by ${fmtLong.format(end)}.`;
}

function stat(label, value, sub, fraction, cls) {
  return h(
    "div",
    { class: `stat ${cls ?? ""}` },
    h("p", { class: "stat-label" }, label),
    h("p", { class: "stat-value" }, value),
    fraction != null ? bar(fraction) : null,
    h("p", { class: "stat-sub" }, sub),
  );
}

function renderStats() {
  const total = state.sessions.reduce((n, s) => n + s.minutes, 0);
  const done = lessonsDone();
  const w = currentWeek();
  const thisWeek = w >= 1 ? (minutesByWeek().get(w) ?? 0) : 0;
  const delta = scheduleDelta();

  let schedValue = "Not started";
  let schedSub = `Week 1 begins ${fmtShort.format(parseDay(START))}`;
  let schedCls = "";
  if (delta !== null) {
    if (Math.abs(delta) < 0.5) {
      schedValue = "On track";
      schedCls = "good";
    } else if (delta > 0) {
      schedValue = `${delta.toFixed(1)} wk ahead`;
      schedCls = "good";
    } else {
      schedValue = `${(-delta).toFixed(1)} wk behind`;
      schedCls = "warn";
    }
    schedSub = "Lessons done vs. the calendar";
  }

  $("stats").replaceChildren(
    stat("Time logged", fmtHours(total), `of ${PLANNED_HOURS} h planned`, total / 60 / PLANNED_HOURS),
    stat("Lessons", `${done} / ${ALL_LESSONS.length}`, `${Math.round((done / ALL_LESSONS.length) * 100)}% of the roadmap`, done / ALL_LESSONS.length),
    stat(
      "This week",
      fmtHours(thisWeek),
      w >= 1 && w <= TOTAL_WEEKS ? `goal ${WEEKLY_GOAL_HOURS} h · week ${w}` : `goal ${WEEKLY_GOAL_HOURS} h a week`,
      thisWeek / 60 / WEEKLY_GOAL_HOURS,
    ),
    stat("Schedule", schedValue, schedSub, null, schedCls),
  );
}

function fillPhaseSelect(select, selected) {
  select.replaceChildren(
    ...[0, ...PHASES.map((p) => p.id)].map((id) => h("option", { value: id, selected: id === selected }, phaseName(id))),
  );
}

function renderTimer() {
  const t = state.timer;
  const key = t ? t.startedAt : "";
  if (timerShown !== key) {
    // Only reset the controls when the timer itself changes, not on every refresh.
    timerShown = key;
    fillPhaseSelect($("timer-phase"), t ? t.phase : currentPhase().id);
    if (!t) $("timer-notes").value = "";
  }
  const actions = t
    ? [
        h("button", { class: "btn primary", type: "button", onclick: stopTimer }, "Stop & log"),
        h("button", { class: "btn ghost", type: "button", onclick: cancelTimer }, "Discard"),
      ]
    : [h("button", { class: "btn primary", type: "button", onclick: startTimer }, "Start session")];
  $("timer-actions").replaceChildren(...actions);
  document.querySelector(".timer").classList.toggle("running", Boolean(t));
  tick();
}

function tick() {
  const t = state?.timer;
  let secs = 0;
  if (t) secs = Math.max(0, Math.floor((Date.now() - new Date(t.startedAt).getTime()) / 1000));
  const hh = Math.floor(secs / 3600);
  const mm = String(Math.floor((secs % 3600) / 60)).padStart(2, "0");
  const ss = String(secs % 60).padStart(2, "0");
  $("clock").textContent = `${hh}:${mm}:${ss}`;
}

function startTimer() {
  mutate("POST", "/api/timer/start", { phase: Number($("timer-phase").value) });
}

function stopTimer() {
  mutate("POST", "/api/timer/stop", { phase: Number($("timer-phase").value), notes: $("timer-notes").value });
}

function cancelTimer() {
  if (confirm("Discard this session without logging it?")) mutate("DELETE", "/api/timer");
}

function renderWeeks() {
  const byWeek = minutesByWeek();
  const lastWeek = Math.max(TOTAL_WEEKS, ...byWeek.keys());
  const maxHours = Math.max(WEEKLY_GOAL_HOURS * 1.6, ...[...byWeek.values()].map((m) => m / 60));
  const now = currentWeek();
  const cols = [];
  for (let w = 1; w <= lastWeek; w++) {
    const hrs = (byWeek.get(w) ?? 0) / 60;
    const fill = h("span", { class: `week-bar ${hrs >= WEEKLY_GOAL_HOURS ? "met" : ""}` });
    fill.style.height = `${(hrs / maxHours) * 100}%`;
    const phase = PHASES.find((p) => w >= p.weeks[0] && w <= p.weeks[1]);
    cols.push(
      h(
        "div",
        {
          class: `week ${w === now ? "now" : ""} ${w > now ? "future" : ""} ${phase ? `ph${phase.id}` : ""}`,
          title: `Week ${w} (${fmtDay.format(weekStart(w))}): ${Math.round(hrs * 10) / 10} h`,
        },
        h("div", { class: "week-track" }, fill),
        h("span", { class: "week-label" }, `${w}`),
      ),
    );
  }
  const goal = h("div", { class: "goal-line" });
  // The tracks sit above a 22px label row; place the line on the same scale as the bars.
  goal.style.bottom = `calc(22px + (100% - 22px) * ${WEEKLY_GOAL_HOURS / maxHours})`;
  $("weeks").replaceChildren(h("div", { class: "weeks-inner" }, goal, ...cols));
  $("weeks-legend").textContent = `Dashed line: ${WEEKLY_GOAL_HOURS} h goal`;
}

function renderPhases() {
  const byPhase = minutesByPhase();
  const cur = currentPhase().id;
  const now = currentWeek();
  $("phases").replaceChildren(
    ...PHASES.map((p) => {
      const done = lessonsDone(p.lessons);
      const complete = done === p.lessons.length;
      const minutes = byPhase.get(p.id) ?? 0;
      const status = complete ? "Done" : p.id === cur && now >= 1 ? "Now" : now > p.weeks[1] ? "Overdue" : "Upcoming";
      const from = weekStart(p.weeks[0]);
      const to = new Date(weekStart(p.weeks[1]).getTime() + 6 * DAY);
      const details = h(
        "details",
        {
          class: `phase ph${p.id} ${complete ? "complete" : ""} ${status === "Now" ? "current" : ""}`,
          open: openPhases.has(p.id),
          ontoggle: (e) => (e.target.open ? openPhases.add(p.id) : openPhases.delete(p.id)),
        },
        h(
          "summary",
          {},
          h("span", { class: "phase-num" }, p.id),
          h(
            "span",
            { class: "phase-head" },
            h("span", { class: "phase-title" }, p.title),
            h(
              "span",
              { class: "phase-meta" },
              `Weeks ${p.weeks[0]}–${p.weeks[1]} · ${fmtDay.format(from)} – ${fmtDay.format(to)}`,
            ),
          ),
          h("span", { class: `pill ${status.toLowerCase()}` }, status),
          h(
            "span",
            { class: "phase-progress" },
            h("span", { class: "phase-count" }, `${done}/${p.lessons.length}`),
            bar(done / p.lessons.length),
          ),
        ),
        h(
          "div",
          { class: "phase-body" },
          h("p", { class: "phase-summary" }, p.summary),
          h(
            "p",
            { class: "phase-hours" },
            h("span", {}, `${fmtHours(minutes)} logged of ${p.hours} h planned`),
            bar(minutes / 60 / p.hours, minutes / 60 > p.hours ? "over" : ""),
          ),
          h(
            "ul",
            { class: "checklist" },
            ...p.lessons.map((l) =>
              h(
                "li",
                {},
                h(
                  "label",
                  { class: state.lessons[l.id] ? "checked" : "" },
                  h("input", {
                    type: "checkbox",
                    checked: Boolean(state.lessons[l.id]),
                    onchange: (e) => mutate("PUT", `/api/lessons/${l.id}`, { done: e.target.checked }),
                  }),
                  h("span", {}, l.title),
                ),
                l.res ? resourceLinks(l.res) : null,
              ),
            ),
          ),
          h("p", { class: "kit-label" }, "Parts"),
          h("p", { class: "chips" }, ...p.kit.map((k) => h("span", { class: "chip" }, k))),
        ),
      );
      return details;
    }),
  );
}

// Links sit outside the checkbox label, so clicking one never ticks the lesson.
function resourceLinks(res) {
  return h(
    "p",
    { class: "res" },
    ...res.map((r) =>
      h(
        "a",
        {
          class: `res-link ${r.kind}`,
          href: r.url,
          target: "_blank",
          rel: "noopener noreferrer",
          title: `${r.kind === "video" ? "Video" : "Simulator"}: ${r.title} (${r.by})`,
        },
        h("span", { class: "res-icon", "aria-hidden": "true" }, r.kind === "video" ? "▶" : "⚡"),
        h("span", {}, r.title),
        h("span", { class: "res-by" }, r.by),
      ),
    ),
  );
}

function renderTools() {
  const item = (t) =>
    h(
      "li",
      {},
      h("a", { href: t.url, target: "_blank", rel: "noopener noreferrer" }, t.name),
      h("span", { class: "muted small" }, t.what),
    );
  $("tools").replaceChildren(...TOOLS.map(item));
  $("channels").replaceChildren(...CHANNELS.map(item));
}

function renderShopping() {
  const total = SHOPPING.reduce((n, s) => n + s.price, 0);
  const left = SHOPPING.filter((s) => !state.shopping[s.id]).reduce((n, s) => n + s.price, 0);
  $("shop-total").textContent = `≈ ${left} € left of ${total} €`;
  $("shopping").replaceChildren(
    ...SHOPPING.map((s) =>
      h(
        "li",
        {},
        h(
          "label",
          { class: state.shopping[s.id] ? "checked" : "" },
          h("input", {
            type: "checkbox",
            checked: Boolean(state.shopping[s.id]),
            onchange: (e) => mutate("PUT", `/api/shopping/${s.id}`, { done: e.target.checked }),
          }),
          h("span", { class: "shop-main" }, h("span", {}, s.name), s.note ? h("span", { class: "muted small" }, s.note) : null),
          h("span", { class: `tag ${s.when === "Now" ? "now" : ""}` }, s.when),
          h("span", { class: "price" }, `${s.price} €`),
        ),
      ),
    ),
  );
}

function renderSessions() {
  const list = [...state.sessions].sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));
  $("sessions-count").textContent = list.length ? `${list.length} session${list.length > 1 ? "s" : ""}` : "";
  if (!list.length) {
    $("sessions").replaceChildren(h("li", { class: "empty" }, "No sessions yet. Start the timer or log one by hand."));
    return;
  }
  $("sessions").replaceChildren(
    ...list.map((s) =>
      h(
        "li",
        {},
        h("span", { class: "s-date" }, fmtShort.format(parseDay(s.date))),
        h("span", { class: "s-dur" }, fmtDuration(s.minutes)),
        h(
          "span",
          { class: "s-main" },
          h("span", { class: `chip ph${s.phase}` }, s.phase === 0 ? "General" : `Phase ${s.phase}`),
          s.notes ? h("span", { class: "s-notes" }, s.notes) : null,
        ),
        h(
          "button",
          {
            class: "icon-btn",
            type: "button",
            "aria-label": `Delete session of ${s.date}`,
            title: "Delete",
            onclick: () => {
              if (confirm(`Delete the ${fmtDuration(s.minutes)} session of ${fmtShort.format(parseDay(s.date))}?`))
                mutate("DELETE", `/api/sessions/${s.id}`);
            },
          },
          "×",
        ),
      ),
    ),
  );
}

// ---------- manual log form ----------

function setupForm() {
  const form = $("log-form");
  form.date.value = dayString(todayDate());
  fillPhaseSelect(form.phase, currentPhase().id);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const minutes = Number(form.hours.value || 0) * 60 + Number(form.minutes.value || 0);
    if (minutes < 1) {
      showBanner("A session needs at least one minute.");
      return;
    }
    await mutate("POST", "/api/sessions", {
      date: form.date.value,
      minutes,
      phase: Number(form.phase.value),
      notes: form.notes.value,
    });
    form.notes.value = "";
  });
}

setupForm();
renderTools();
load();
setInterval(tick, 1000);
// Pick up changes made on another device.
setInterval(() => document.visibilityState === "visible" && !busy && load(), 30000);
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && load());
