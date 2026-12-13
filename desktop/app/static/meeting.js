// 회의록 비서의 화면: 탭, 일정판, 녹음·메모. app.js의 도구(api, el, button, add, showError, $)를 쓴다.
// 일정은 서버(/api/schedule)에, 메모는 이 브라우저(localStorage)에 둔다. 엔진 이름은 다루지 않는다.

// ---- 탭 ----

function showView(id) {
  for (const tab of document.querySelectorAll(".tab")) tab.classList.toggle("active", tab.dataset.view === (id === "view-review" ? "view-record" : id));
  for (const view of document.querySelectorAll(".view")) view.hidden = view.id !== id;
  window.scrollTo(0, 0);
  if (id === "view-schedule" || id === "view-record") loadSchedule().catch(showError);
  if (id === "view-archive") loadArchive().catch(showError);
}
for (const tab of document.querySelectorAll(".tab")) tab.onclick = () => showView(tab.dataset.view);

// ---- 대화 ----

function openChat(open = true) {
  $("chat-window").hidden = !open;
  if (open) {
    $("chat-dot").hidden = true;
    scrollDown();
    $("text").focus();
  }
}
$("chat-bubble").onclick = () => openChat($("chat-window").hidden);
$("close-chat").onclick = () => openChat(false);
// 챗봇 창이 닫혀 있을 때 새 답이 오면 빨간 점을 띄운다
// 처음 대화를 그릴 때는 띄우지 않는다
let chatLoaded = false;
setTimeout(() => { chatLoaded = true; }, 1500);
new MutationObserver(() => { if (chatLoaded && $("chat-window").hidden) $("chat-dot").hidden = false; })
  .observe($("log"), { childList: true });
// 입력칸은 글에 맞춰 늘어난다
$("text").addEventListener("input", () => {
  $("text").style.height = "auto";
  $("text").style.height = Math.min($("text").scrollHeight, 140) + "px";
});

// ---- 설정: 엔진 ----

function openSettings(open = true) { $("settings").hidden = !open; if (open) loadEngines().catch(showError); }
$("open-settings").onclick = () => openSettings(true);
$("close-settings").onclick = () => openSettings(false);
$("settings").onclick = (event) => { if (event.target === $("settings")) openSettings(false); };
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!$("note").hidden) closeNote();
  else if (!$("settings").hidden) openSettings(false);
  else if (!$("chat-window").hidden) openChat(false);
});

// ---- 일정판 ----

let schedule = [];
const pad = (n) => String(n).padStart(2, "0");
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

function dayLabel(key) {
  const d = new Date(key + "T00:00");
  const diff = Math.round((d - new Date(dayKey(new Date()) + "T00:00")) / 86400000);
  const near = { 0: " · 오늘", 1: " · 내일", [-1]: " · 어제" }[diff] || "";
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})${near}`;
}

function timeLabel(e) {
  if (e.allDay) return "하루 종일";
  const start = new Date(e.start);
  const end = new Date(start.getTime() + e.minutes * 60000);
  return `${pad(start.getHours())}:${pad(start.getMinutes())}–${pad(end.getHours())}:${pad(end.getMinutes())}`;
}

async function loadSchedule() {
  schedule = (await api("GET", "/api/schedule")).events;
  renderSchedule();
}

function renderSchedule() {
  const today = dayKey(new Date());
  const open = schedule.filter((e) => !e.done && e.start.slice(0, 10) >= today).length;
  $("schedule-count").hidden = !open;
  $("schedule-count").textContent = open;
  const next = $("upcoming");
  next.replaceChildren();
  const upcoming = schedule.filter(e => !e.done && e.start.slice(0, 10) >= today);
  const late = schedule.filter(e => !e.done && e.start.slice(0, 10) < today);
  if (late.length) next.append(button("기한이 지난 일정 " + late.length + "건을 확인해 주세요.", () => showView("view-schedule"), "overdue"));
  for (const e of upcoming.slice(0, 3)) {
    const card = button("", () => showView("view-schedule"), "next-event");
    card.append(el("span", "", dayLabel(e.start.slice(0,10))), el("b", "", e.title), el("span","",timeLabel(e)));
    next.append(card);
  }
  if (!upcoming.length && !late.length) next.append(el("p","empty","아직 일정이 없습니다. 회의록에서 확인한 일정을 여기에 모아 보세요."));
  const list = $("schedule-list");
  list.innerHTML = "";
  const shown = schedule.filter((e) => $("s-show-done").checked || !e.done);
  if (!shown.length) {
    list.append(el("p", "empty", "일정이 없습니다. 대화의 답에서 \"일정판에 담기\"를 누르거나 위 칸에서 더해 보세요."));
    return;
  }
  const days = {};
  for (const e of shown) (days[e.start.slice(0, 10)] ||= []).push(e);
  for (const key of Object.keys(days).sort()) {
    const day = el("div", "day" + (key === today ? " today" : ""));
    day.append(el("h3", "", (key < today ? "지난 일정 · " : "") + key.slice(0,4) + "년 " + dayLabel(key)));
    for (const e of days[key]) day.append(eventRow(e));
    list.append(day);
  }
}

function eventRow(e) {
  const row = el("div", "event" + (e.done ? " done" : ""));
  const check = el("input");
  check.type = "checkbox";
  check.checked = e.done;
  check.title = "끝냄";
  check.onchange = () => api("POST", `/api/schedule/${e.id}`, { done: check.checked }).then(loadSchedule).catch(showError);
  const what = el("div");
  what.append(el("div", "title", e.title));
  if (e.memo) what.append(el("div", "where", e.memo));
  if (e.location) what.append(el("div", "where", e.location));
  const remove = button("지우기", () => {
    if (confirm(`"${e.title}" 일정을 지울까요?`)) api("DELETE", `/api/schedule/${e.id}`).then(loadSchedule).catch(showError);
  }, "link");
  row.append(check, el("span", "when", timeLabel(e)), what, remove);
  return row;
}

$("s-show-done").onchange = renderSchedule;

$("schedule-form").onsubmit = async (event) => {
  event.preventDefault();
  const time = $("s-time").value;
  const item = { title: $("s-title").value, start: `${$("s-date").value}T${time || "00:00"}`,
                 minutes: Number($("s-minutes").value), allDay: !time, location: $("s-location").value };
  try {
    const {added} = await api("POST", "/api/schedule", { events: [item] });
    toast(added.length ? "일정을 추가했습니다." : "이미 있는 일정입니다.");
    $("s-title").value = $("s-location").value = $("s-time").value = "";
    await loadSchedule();
  } catch (e) { showError(e); }
};
$("s-date").value = dayKey(new Date());

function downloadText(text, name, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = el("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$("s-export").onclick = async () => {
  const events = schedule.filter((e) => !e.done);
  if (!events.length) return alert("내보낼 일정이 없습니다.");
  try {
    const data = await api("POST", "/api/calendar", { events });
    downloadText(data.ics, `회의일정-${dayKey(new Date())}.ics`, "text/calendar");
  } catch (e) { showError(e); }
};

// 대화의 답에서 일정 줄을 일정판에 담는다. app.js의 calendarButton이 부른다.
async function addToSchedule(text) {
  const data = await api("POST", "/api/schedule", { text });
  await loadSchedule();
  const skipped = data.added.length ? "" : " 이미 담긴 일정입니다.";
  add("note", `일정판에 ${data.added.length}개를 담았습니다.${skipped} 위의 "일정판" 탭에서 볼 수 있습니다.`);
  showView("view-schedule");
}

// ---- 메모: 이 브라우저에 저장 ----

const MEMO_KEY = "meeting-memo";
const memo = $("memo");
$("meeting-date").value = localStorage.getItem("meeting-date") || dayKey(new Date());
$("meeting-title").value = localStorage.getItem("meeting-title") || "";
memo.value = localStorage.getItem(MEMO_KEY) || "";
for (const id of ["meeting-date","meeting-title"]) $(id).addEventListener("input", saveMemo);
function saveMemo() {
  try {
    localStorage.setItem(MEMO_KEY, memo.value);
    for (const id of ["meeting-date","meeting-title"]) localStorage.setItem(id, $(id).value);
  } catch { $("memo-status").textContent = "자동 저장 실패 · 파일로 저장해 주세요."; }
  $("memo-count").textContent = `${memo.value.length.toLocaleString()}자`;
}
memo.addEventListener("input", saveMemo);
saveMemo();

function appendMemo(line) {
  memo.value += (memo.value && !memo.value.endsWith("\n") ? "\n" : "") + line;
  memo.scrollTop = memo.scrollHeight;
  saveMemo();
}

// 엔진 없이 바로 고치는 것
const LOCAL = {
  fillers: (t) => t.replace(/(^|\s)(으?음+|어+|아+|에+|저기|뭐지)(?=[\s,.?!]|$)[,.]?/g, "$1").replace(/[ \t]{2,}/g, " "),
  spaces: (t) => t.split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim(),
  stamp: (t) => t.replace(/^\[\d{2}:\d{2}(:\d{2})?\]\s*/gm, ""),
};
for (const b of document.querySelectorAll("[data-local]")) {
  b.onclick = () => {
    const kind = b.dataset.local;
    b.closest("details").open = false;
    if (kind === "archive") return saveToArchive(memo.value, $("meeting-title").value, $("meeting-date").value).catch(showError);
    if (kind === "save") return downloadText(memo.value, `회의메모-${dayKey(new Date())}.txt`, "text/plain");
    if (kind === "clear") { if (memo.value && confirm("메모를 비울까요?")) { memo.value = ""; saveMemo(); } return; }
    memo.value = LOCAL[kind](memo.value);
    saveMemo();
  };
}

// 엔진에게 맡기는 글 바꾸기. 버튼은 custom/변환.json에서 온다
async function loadTransforms() {
  const { buttons } = await api("GET", "/api/transforms");
  const box = $("transform-list");
  box.innerHTML = "";
  for (const t of buttons) box.append(button(t.label, () => sendTransform(t), "ghost"));
  if (!buttons.length) box.append(el("span", "muted small", "custom/변환.json에 버튼을 적으면 여기에 나옵니다."));
}

async function sendTransform(t) {
  const text = memo.value.trim();
  if (!text) return alert("먼저 메모나 녹취 글을 적어 주세요.");
  if (busy()) return alert("비서가 답을 쓰는 중입니다. 끝난 뒤에 눌러 주세요.");
  if (S.state !== "ready") {
    openSettings(true);
    return alert("먼저 설정에서 엔진을 연결해 주세요.");
  }
  if (!confirm("선택한 외부 AI에 회의 날짜와 메모를 보내시겠습니까?")) return;
  try {
    await api("POST", "/api/prompt", { text: `회의일 ${$("meeting-date").value}\n${t.prompt}\n\n---\n${text}` });
    openChat(true);
  } catch (e) { showError(e); }
}

// ---- 회의록 보관함 ----

let notes = [];
let openNote = null;   // 지금 연 회의록

async function loadArchive() {
  notes = (await api("GET", "/api/archive")).notes;
  $("archive-count").hidden = !notes.length;
  $("archive-count").textContent = notes.length;
  const months = [...new Set(notes.map((n) => n.date.slice(0, 7)))];
  const picked = $("a-month").value;
  $("a-month").innerHTML = '<option value="">모든 달</option>' +
    months.map((m) => `<option value="${m}">${m.slice(0, 4)}년 ${Number(m.slice(5))}월</option>`).join("");
  $("a-month").value = months.includes(picked) ? picked : "";
  renderArchive();
}

// 회의록에서 짧은 꼬리표를 뽑는다: 할 일 수, 일정 수
function noteTags(content) {
  const tags = [];
  const schedules = (content.match(/^\s*[-*]?\s*일정\s*[:：]/gm) || []).length;
  const todos = (content.match(/^\s*\|(?!\s*-)(?!\s*할 일)/gm) || []).length;
  if (todos) tags.push(`할 일 ${todos}`);
  if (schedules) tags.push(`일정 ${schedules}`);
  return tags;
}

function preview(content, query) {
  const text = content.replace(/^[#>|*\-\s]+/gm, "").replace(/\n{2,}/g, "\n").trim();
  const at = query ? text.toLowerCase().indexOf(query) : -1;
  return at > 40 ? "…" + text.slice(at - 30) : text;
}

function highlight(node, text, query) {
  if (!query) return node.append(text);
  const lower = text.toLowerCase();
  let from = 0;
  for (let at = lower.indexOf(query); at >= 0; at = lower.indexOf(query, from)) {
    node.append(text.slice(from, at), el("mark", "", text.slice(at, at + query.length)));
    from = at + query.length;
  }
  node.append(text.slice(from));
}

function renderArchive() {
  const query = $("a-search").value.trim().toLowerCase();
  const month = $("a-month").value;
  const shown = notes.filter((n) => (!month || n.date.startsWith(month)) &&
    (!query || (n.title + "\n" + n.content).toLowerCase().includes(query)));
  const list = $("archive-list");
  list.innerHTML = "";
  if (!shown.length) {
    list.append(el("p", "empty", notes.length ? "찾는 회의록이 없습니다."
      : "아직 보관한 회의록이 없습니다.\n챗봇의 답 아래 \"보관함에 넣기\"를 누르거나, 녹음·정리에서 회의록을 만들어 보세요."));
    list.lastChild.style.whiteSpace = "pre-line";
    return;
  }
  const groups = {};
  for (const n of shown) (groups[n.date.slice(0, 7)] ||= []).push(n);
  for (const key of Object.keys(groups)) {
    const group = el("div");
    group.append(el("h3", "", `${key.slice(0, 4)}년 ${Number(key.slice(5))}월 · ${groups[key].length}편`));
    const grid = el("div", "note-grid");
    for (const n of groups[key]) {
      const card = button("", () => showNote(n));
      card.className = "note-card";
      const d = new Date(n.date + "T00:00");
      const title = el("b");
      highlight(title, n.title, query);
      const body = el("p");
      highlight(body, preview(n.content, query), query);
      const tags = el("div", "note-tags");
      for (const t of noteTags(n.content)) tags.append(el("span", "", t));
      card.append(el("span", "when", `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})`), title, body, tags);
      grid.append(card);
    }
    group.append(grid);
    list.append(group);
  }

}

$("a-search").addEventListener("input", renderArchive);
$("a-month").onchange = renderArchive;

// 대화의 답이나 메모를 보관함에 넣는다. app.js의 답 버튼도 이것을 부른다.
async function saveToArchive(content, title, date) {
  if (!content.trim()) return alert("넣을 글이 없습니다.");
  const data = await api("POST", "/api/archive", { content, title, date });
  await loadArchive();
  toast(data.created ? `보관함에 "${data.note.title}"을(를) 넣었습니다.` : "이미 보관함에 있는 회의록입니다.");
  showView("view-archive");
  showNote(data.note);
}

// 텍스트 노드만 사용해 회의록을 읽기 쉽게 표시한다.
function presentNote(text) {
  const view = $("n-view");
  view.replaceChildren();
  const lines=text.split("\n");
  for(let i=0;i<lines.length;i++) {
    const line=lines[i];
    if (/^\|.*\|$/.test(line) && /^\|\s*[-: ]+\|/.test(lines[i+1]||"")) {
      const table=el("table");
      while (i<lines.length && /^\|.*\|$/.test(lines[i])) {
        const cells=lines[i++].slice(1,-1).split("|").map(t=>t.trim());
        if (cells.every(s=>/^[-:]+$/.test(s))) continue;
        const tag = table.children.length ? "td" : "th", tr=el("tr");
        for(const value of cells) tr.append(el(tag,"",value));
        table.append(tr);
      }
      view.append(table); i--; continue;
    }
    if (/^#{1,4}\s/.test(line)) view.append(el("h3","",line.replace(/^#+\s+/,"")));
    else if (line.trim()) view.append(el("p","",line.replace(/^-\s/,"• ")));
  }
}
function setEditing(on) {
  if (on === !$("n-edit").hidden) return;
  if (!on) presentNote($("n-edit").value);
  $("n-edit").hidden = !on;
  $("n-view").hidden = on;
  $("n-toggle").textContent = on ? "미리 보기" : "내용 고치기";
}

function showNote(n) {
  openNote = n;
  $("n-date").value = n.date;
  $("n-title").value = n.title;
  $("n-edit").hidden = true;
  $("n-view").hidden = false;
  $("n-toggle").textContent = "내용 고치기";
  $("n-edit").value = n.content;
  presentNote(n.content);
  $("n-schedule").hidden = !noteTags(n.content).some((t) => t.startsWith("일정"));
  $("note").hidden = false;
}

function closeNote() { $("note").hidden = true; openNote = null; }
$("close-note").onclick = closeNote;
$("note").onclick = (event) => { if (event.target === $("note")) closeNote(); };
$("n-toggle").onclick = () => setEditing($("n-edit").hidden);
const noteText = () => $("n-edit").value;

$("n-save").onclick = async () => {
  try {
    await api("POST", `/api/archive/${openNote.id}`, { title: $("n-title").value, date: $("n-date").value, content: noteText() });
    closeNote();
    await loadArchive();
  } catch (e) { showError(e); alert(e.message); }
};
$("n-delete").onclick = async () => {
  if (!confirm(`"${openNote.title}" 회의록을 지울까요? 되돌릴 수 없습니다.`)) return;
  await api("DELETE", `/api/archive/${openNote.id}`).catch(showError);
  closeNote();
  await loadArchive();
};
$("n-copy").onclick = async () => {
  try { await navigator.clipboard.writeText(noteText()); } catch { return toast("복사를 허용하거나 파일로 내려받아 주세요."); }
  $("n-copy").textContent = "복사했습니다";
  setTimeout(() => { $("n-copy").textContent = "복사"; }, 1500);
};
$("n-download").onclick = () =>
  downloadText(`# ${$("n-title").value}\n\n회의 날짜: ${$("n-date").value}\n\n${noteText()}\n`,
               `${$("n-date").value}-${$("n-title").value.replace(/[\\/:*?"<>|]/g, "")}.md`, "text/markdown");
$("n-schedule").onclick = () => { const text = noteText(); closeNote(); addToSchedule(text).catch(showError); };
$("n-ask").onclick = () => {
  const text = noteText();
  closeNote();
  openChat(true);
  $("text").value = `아래는 지난 회의록입니다. 이 회의록을 바탕으로 물어볼게요.\n\n---\n${text}\n---\n\n질문: `;
  $("text").dispatchEvent(new Event("input"));
  $("text").focus();
};

loadArchive().catch(showError);
loadTransforms().catch(showError);
loadSchedule().catch(showError);
