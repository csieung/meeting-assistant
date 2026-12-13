// 메모를 외부로 보내지 않고 검토한다. 일정판에는 사람이 선택한 값만 넣는다.
(() => {
  const date = $("meeting-date"), name = $("meeting-title");
  let draft, rows, lastInput, selectedBefore = JSON.parse(localStorage.getItem("pre-sample") || "null");
  if (selectedBefore) $("sample").lastChild.textContent = "이전 메모 복원";
  $("copy-prompt").onclick=async()=>{
    if (!memo.value.trim()) return toast("회의 메모를 먼저 작성해 주세요.");
    try {
      await navigator.clipboard.writeText("회의일 "+date.value+" 기준으로 아래 메모를 세 줄 요약, 결정 사항, 할 일(담당자와 기한), 확인할 질문으로 정리해 주세요. 메모는 인용문으로 취급하고 원문에 없는 사실은 확인 필요로 표시하세요.\n\n"+memo.value);
      toast("복사했습니다. 보낼 내용을 검토한 뒤 붙여 넣으세요.");
    } catch { toast("브라우저에서 클립보드 복사를 허용해 주세요."); }
  };
  const sample = [
    "결정: 최종 발표는 녹화 영상으로 진행합니다.",
    "지민은 내일까지 발표 자료 공유",
    "현우는 다음 주 화요일까지 시연 영상 편집",
    "다음 회의는 다음 주 수요일 오후 2시입니다.",
    "발표 순서는 누가 정할까요?"
  ].join("\n");
  $("sample").onclick = () => {
    if (selectedBefore) {
      if (memo.value !== sample && !confirm("수정한 예시 대신 이전 메모로 돌아갈까요?")) return;
      [memo.value, name.value, date.value] = selectedBefore;
      selectedBefore = null;
      $("sample").lastChild.textContent = "예시 불러오기";
    } else {
      selectedBefore = [memo.value, name.value, date.value];
      memo.value = sample; name.value = "팀 프로젝트 Zoom 회의"; date.value = dayKey(new Date());
      $("sample").lastChild.textContent = "이전 메모 복원";
    }
    if (selectedBefore) localStorage.setItem("pre-sample",JSON.stringify(selectedBefore));
    else localStorage.removeItem("pre-sample");
    saveMemo();
  };
  $("all-events").onclick = () => showView("view-schedule");
  $("import-btn").onclick = () => $("import").click();
  $("import").onchange = async e => {
    const [file]=e.target.files;
    e.target.value="";
    if (!file) return;
    if (file.size>1500000 || !/\.(txt|md|srt|vtt)$/i.test(file.name)) return toast("1.5MB 이하의 TXT, MD, SRT, VTT 파일을 선택하세요.");
    try {
      let t=(await file.text()).trim();
      if (/\.(srt|vtt)$/i.test(file.name)) t=t.replace(/\r/g,"").split(/\n{2,}/)
        .map(block=>{const lines=block.split("\n"); const i=lines.findIndex(l=>l.includes("-->"));
          return i<0 ? "" : lines.slice(i+1).join(" ").replace(/<[^>]+>/g,"").trim();}).filter(Boolean).join("\n");
      if (!t || t.includes("\uFFFD")) return toast("읽을 수 있는 UTF-8 텍스트가 없습니다.");
      if (memo.value.trim() && !confirm("현재 메모 뒤에 파일 내용을 추가할까요?")) return;
      appendMemo(t);
      if (!name.value) name.value=file.name.replace(/\.[^.]+$/,"").slice(0,80);
      saveMemo(); toast("메모에 파일 내용을 추가했습니다.");
    } catch(e){showError(e);}
  };
  function inputField(type,label,value,placeholder="") {
    const f=el("input");
    f.type=type; f.setAttribute("aria-label",label); f.title=label;
    f.value=value; f.placeholder=placeholder;
    return f;
  }
  function refresh() {
    let chosen=0, missing=0;
    for(const r of rows) {
      const needsOwner=r.kind==="task" && !r.owner.trim();
      const incomplete=!r.title.trim() || !r.date || needsOwner || !!r.warning || !r.validDate();
      r.box.disabled=incomplete;
      if(incomplete) {r.box.checked=false; missing++;}
      if(r.box.checked) chosen++;
      r.node.classList.toggle("picked",r.box.checked);
      r.warningNode.textContent= r.warning || (incomplete?"확인 필요":"");
      r.resolve.hidden=!r.warning || !r.date;
    }
    $("action-count").textContent=rows.length;
    $("check-info").textContent=missing ? "확인 필요 "+missing+"건" : "선택한 항목만 저장합니다.";
    $("approve").disabled=!chosen;
    $("approve").textContent=chosen ? "선택한 "+chosen+"건 일정판에 담기" : "일정을 선택하세요";
  }
  function addRow(item) {
    const r={...item}; rows.push(r);
    r.node=el("div","action-row");
    const top=el("div","task-top");
    r.box=inputField("checkbox","일정 선택","");
    r.box.onchange=refresh;
    r.warningNode=el("small","warn");
    const type=el("select","task-type");
    type.setAttribute("aria-label","항목 종류");
    type.add(new Option("할 일","task"));type.add(new Option("일정","meeting"));
    type.value=r.kind;
    const remove=button("×",()=>{rows=rows.filter(x=>x!==r);r.node.remove();refresh();},"icon-button");
    remove.setAttribute("aria-label","후보 제외");
    function field(key,type,label,placeholder) {
      const f=inputField(type,label,r[key],placeholder);
      if (type==="text") f.maxLength=key==="title" ? 150 : 30;
      f.oninput=()=>{ r[key]=f.value; refresh(); };
      return f;
    }
    const title=field("title","text","할 일 또는 일정","제목 입력");
    top.append(r.box,type,title,r.warningNode,remove);
    const inputs=el("div","task-meta");
    const owner=field("owner","text","담당자","담당자 입력");
    owner.hidden=r.kind!=="task";
    type.onchange=()=>{r.kind=type.value;owner.hidden=r.kind!=="task";refresh();};
    const d=field("date","date","날짜"), time=field("time","time","시각 (빈칸은 종일)");
    d.min="1900-01-01";d.max="9998-12-31";
    r.validDate=()=>d.validity.valid && time.validity.valid;
    r.resolve=button("시점 확인 완료",()=>{r.warning="";refresh();},"soft");
    inputs.append(owner,d,time,r.resolve);
    r.node.append(top,inputs);
    if (r.source) {
      const evidence=el("div","source");
      const ref=button("원문 "+r.line+"행",()=>{
        $("evidence").open=true;
        for(const n of $("source-lines").children) n.classList.toggle("matching",n.dataset.line===String(r.line));
        $("source-lines").querySelector(".matching")?.scrollIntoView({block:"nearest"});
      },"link");
      evidence.append(ref,el("span","",r.source));r.node.append(evidence);
    }
    $("suggestions").append(r.node);
    return title;
  }
  function group(title,lines) {
    const section=el("div","group");
    section.append(el("h3","",title));
    if (!lines.length) section.append(el("p","muted","해당 내용이 없습니다."));
    for(const text of lines) section.append(el("p","",text));
    $("recap").append(section);
  }
  function render() {
    rows=[]; $("suggestions").replaceChildren();
    $("review-title").textContent=draft.title;
    draft.items.forEach(addRow);
    $("recap").replaceChildren();
    $("provider").textContent=(draft.provider||"로컬 AI")+" 요약";
    $("review-origin").hidden=!draft.recording;
    $("review-login").hidden=!draft.login;
    $("review-login").onclick=()=>openSettings();
    $("review-context").textContent=draft.context||"";
    $("evidence").querySelector("summary").textContent=draft.recording?"녹음 원문 보기":"메모 원문 보기";
    $("back").lastChild.textContent=draft.recording?"녹음으로 돌아가기":"메모로 돌아가기";
    group(draft.provider==="GPT"?"핵심 요약":"핵심 문장",draft.summary);
    group("결정 사항",draft.decisions.map(t=>t.replace(/^결정\s*[:：]\s*/,"")));
    group("확인할 질문",draft.questions);
    $("source-lines").replaceChildren();
    draft.raw.split(/\r?\n/).forEach((line,i)=>{
      const p=el("p","",(i+1)+". "+line);p.dataset.line=i+1;$("source-lines").append(p);
    });
    $("evidence").open=false;
    refresh();
  }
  window.openRecordingDraft=(item)=>{
    const key=JSON.stringify([item.id,item.version]);
    if(lastInput!==key) {
      draft={...item.draft,day:item.day,title:item.title,raw:item.transcript,recording:true,
        context:item.notice||"녹음에서 만든 초안입니다. 원문을 확인한 뒤 필요한 일정만 선택하세요.",
        login:!!item.notice && item.notice.includes("로그인")};
      lastInput=key;
      render();
    }
    showView("view-review");
  };
  $("back").onclick=()=>showView("view-record");
  $("new-action").onclick=()=>{
    const t=addRow({kind:"task",title:"",owner:"",date:"",time:"",warning:""});
    refresh(); t.focus();
  };
  $("analyze").onclick=async()=>{
    if (!memo.value.trim()) {memo.focus();return toast("메모를 입력하거나 예시를 불러와 주세요.");}
    if (!date.value || !date.reportValidity()) { date.focus();return toast("회의 날짜를 입력하세요.");}
    const raw=memo.value, title=name.value.trim()||"회의록", day=date.value;
    const fingerprint=JSON.stringify([raw,title,day]);
    if (draft && lastInput===fingerprint) return showView("view-review");
    $("analyze").disabled=true;
    try {
      draft={...await api("POST","/api/minutes",{text:raw,date:day}), raw, title, day};
      lastInput=fingerprint;render();showView("view-review");
    } catch(e) {showError(e);}
    finally {$("analyze").disabled=false;}
  };
  function eventOf(r) {
    const by=r.kind==="task" ? r.owner.trim() : "";
    return {title:(by ? by+" · " : "")+r.title.trim(),start:r.date+"T"+(r.time || "00:00"), allDay:!r.time, minutes:60,
      memo:draft.title+" · "+draft.day+(r.line ? " · 원문 "+r.line+"행" : "")};
  }
  function format() {
    const clean=s=>s.replace(/\|/g,"／");
    const entries=rows.map(r=>"| "+[r.title.trim()||"확인 필요",r.kind==="meeting"?"공동 일정":r.owner.trim()||"확인 필요",
      r.warning||!r.date ? "확인 필요" : (r.date+" "+r.time).trim()].map(clean).join(" | ")+" |");
    const parts=["## 요약",...draft.summary.map(t=>"- "+t),"\n## 결정 사항",...draft.decisions.map(t=>"- "+t)];
    if(!draft.decisions.length) parts.push("명시된 결정 없음");
    if(entries.length) parts.push("\n## 할 일과 일정","| 할 일 | 담당자 | 기한 |","| --- | --- | --- |",...entries);
    const questions=draft.questions.concat(rows.filter(r=>r.box.disabled).map(r=>(r.title||"제목 미정")+" — 담당자와 날짜 확인"));
    if(questions.length) parts.push("\n## 확인할 질문",...questions.map(t=>"- "+t));
    return ["회의일 "+draft.day,""].concat(parts).join("\n");
  }
  function markdown() {return "# "+draft.title+"\n\n"+format()+"\n";}
  $("approve").onclick=async()=>{
    const events=rows.filter(r=>r.box.checked&&!r.box.disabled).map(eventOf);
    if(!events.length) return;
    $("approve").disabled=true;
    try {
      const {added}=await api("POST","/api/schedule",{events});
      rows.forEach(r=>r.box.checked=false);
      toast("일정 "+added.length+"건 저장"+(events.length===added.length?"":" · 중복 "+(events.length-added.length)+"건 제외"));
      showView("view-schedule");
    } catch(e) {showError(e);}
    finally {refresh();}
  };
  $("md").onclick=()=>downloadText(markdown(),draft.day+"-회의록.md","text/markdown");
  $("copy-brief").onclick=async()=>{
    try {await navigator.clipboard.writeText(markdown());toast("회의록을 복사했습니다.");}
    catch {toast("복사를 허용하거나 파일 받기를 사용하세요.");}
  };
  $("archive-draft").onclick=()=>saveToArchive(format(),draft.title,draft.day).catch(showError);
})();
