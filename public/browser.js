// 공개 사이트의 회의 데이터는 방문자의 브라우저 안에서만 처리한다.
const $=id=>document.getElementById(id);
function el(tag,style,text) {
  const n=document.createElement(tag);
  if(style)n.className=style;
  if(text!==undefined)n.textContent=text;
  return n;
}
function button(label,click,style) {
  const b=el("button",style,label); b.type="button";b.onclick=click;return b;
}
function toast(message) {
  const n=$("feedback");n.textContent=message;n.hidden=false;
  clearTimeout(n.timer);n.timer=setTimeout(()=>n.hidden=true,4000);
}
function showError(e) {toast(e.message||"처리하지 못했습니다.");}
function openSettings(open=true){$("settings").hidden=!open;}
$("open-settings").onclick=()=>openSettings();
$("close-settings").onclick=()=>openSettings(false);
$("settings").onclick=e=>{if(e.target===$("settings"))openSettings(false)};
document.addEventListener("keydown",e=>{
 if(e.key==="Escape"){openSettings(false);if(!$("note").hidden)closeNote();}
});
const samples={
  "task": [
    "자료를 내일까지 보내 주세요", "발표 원고 작성", "내가 팀에 공유할게요", "담당자가 보고서를 제출합니다",
    "홍보물을 만들어 주세요", "예약은 제가 맡겠습니다", "사진을 모아서 올리기로 했다", "조사 결과 정리하기",
    "금요일까지 명단 취합", "메일 발송 부탁드립니다", "발표 파일 업로드", "비용 내역을 정리해 주세요",
    "녹음 파일 전달", "출석 명단 확인", "참고 자료 검토하기", "오류를 수정할게요", "다음 주까지 견적 요청",
    "이번 주에 결과를 공유하겠습니다", "시안을 그려 오기로 했습니다", "일정표를 보내기로 했어요", "발표 초안 준비",
    "회의실을 예약해 둘게요", "최종본 검토를 맡기로 함", "설문 배포", "신청 기한은 화요일까지입니다"
  ],
  "decision": [
    "기존 계획을 유지하기로 했다", "회의는 온라인으로 진행하기로 했습니다", "장소는 강당으로 확정합니다",
    "대상 범위를 줄이기로 합의", "이번에는 기본안으로 가기로 했어요", "시안을 두 번째 안으로 결정했다",
    "팀별로 진행하기로 했습니다", "신청 인원을 열 명으로 정함", "두 번째 안을 채택", "파일 형식은 PDF로 통일합니다",
    "인쇄물은 제외하기로 했다", "가격을 그대로 유지합니다", "파란색을 사용하기로 함", "질문은 마지막에 받기로 정했습니다",
    "시연은 녹화 영상으로 대체하기로 했다", "일정을 일주일 연장하기로 했다", "대표를 정했습니다"
  ],
  "question": [
    "인원을 더 늘릴지 논의가 필요합니다", "누가 담당하나요", "가능한지 물어봐야 합니다", "시작 시각은 미정입니다",
    "추가 검토가 필요해요", "예산은 더 알아봐야 함", "이건 어떨까요", "언제쯤 되나요", "보류한 사항입니다",
    "추후 논의", "어떻게 하면 좋을지 모르겠습니다", "장소는 아직 못 정했어요", "확인이 필요합니다",
    "이 부분은 누가 맡을까요", "더 이야기해 봅시다", "진행 여부는 불확실합니다"
  ],
  "meeting": [
    "다음 회의는 화요일 오후입니다", "다음 미팅은 내일입니다", "금요일에 다시 모입니다", "월요일에 팀 회의를 진행합니다",
    "다음 주에 화상 회의", "수요일 오후 두 시에 다시 만나요", "중간 점검은 내일 오전에 합니다",
    "다음 회의는 목요일로 잡았습니다", "저녁에 함께 리허설합니다", "정기 미팅을 오전에 합니다",
    "결과 발표회가 있습니다", "내일 저녁에 최종 리허설", "월요일에 줌에서 다시 봅시다", "다음 회의가 예정되어 있습니다"
  ],
  "other": [
    "다들 수고하셨습니다", "안녕하세요", "네 맞아요", "접속 상태가 안 좋아요", "잘 들리시나요", "감사합니다",
    "고맙습니다", "현재 진행 상황입니다", "화면이 보입니다", "오늘은 여기까지입니다", "회의를 시작하겠습니다",
    "발표 자료입니다", "어제 회의를 마쳤습니다", "지난주에 자료를 보냈습니다", "기존 버전을 살펴봤습니다",
    "작업을 이미 완료했습니다", "회의에 참석했습니다", "검토가 끝났습니다", "지난주에 공유했습니다", "네 알겠습니다"
  ]
}
;
const grams=t=>[2,3].flatMap(k=>Array.from({length:Math.max(t.length-k+1,0)},(_,i)=>t.slice(i,i+k)));
function train(values) {
 const counts=new Map();let total=0;
 for(const line of values)for(const key of grams(line.replace(/[\s\d,.?!]/g,""))){counts.set(key,(counts.get(key)||0)+1);total++;}
 return {counts,total};
}
const models=Object.entries(samples).map(([name,lines])=>[name,train(lines)]);
function predict(text){
 const v=grams(text.replace(/[\s\d,.?!]/g,""));
 const scores=models.map(([name,{counts,total}])=>[name,v.reduce((s,g)=>s+Math.log(((counts.get(g)||0)+.5)/(total+counts.size*.5)),0)]).sort((a,b)=>b[1]-a[1]);
 return scores[0][1]-scores[1][1]>.85?scores[0][0]:"other";
}
function eventCandidate(text,kind,day,line,source) {
 const datePattern=/(?:(\d{4})\s*[-./년]\s*)?(\d{1,2})\s*[-./월]\s*(\d{1,2})일?|오늘|내일|모레|(?:(?:다음|이번)\s*주\s*)?[월화수목금토일]요일/g;
 const hourPattern=/(오전|오후|저녁|밤|아침)?\s*(\d{1,2}|열한|열두|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)(?::(\d{2})|시(?!간)\s*(?:(\d{1,2})분|(반))?)/g;
 const dates=[...text.matchAll(datePattern)], times=[...text.matchAll(hourPattern)];
 let date="", time="", warning="";
 if(dates.length===1){
   const d=dates[0],name=d[0].replace(/\s/g,""),a=new Date(day+"T12:00:00");
   if(d[2]){
     a.setFullYear(Number(d[1]||a.getFullYear()),Number(d[2])-1,Number(d[3]));
     if(a.getDate()!==+d[3] || a.getMonth()+1!==+d[2])warning="날짜 확인";
   }else if(name.includes("요일")){
     let delta="월화수목금토일".indexOf(name.at(-3))-(a.getDay()+6)%7;
     if(name.startsWith("다음주"))delta+=7;
     else if(!name.startsWith("이번주"))delta=(delta+7)%7;
     a.setDate(a.getDate()+delta);
   }else a.setDate(a.getDate()+["오늘","내일","모레"].indexOf(name));
   if(!warning)date=dayKey(a);
   if(date<day)warning="날짜 확인";
 }else warning=dates.length?"여러 날짜 확인":"날짜 확인";
 if(times.length===1) {
   const [,part,h,m,mm,half]=times[0];
   let hours=Number(h)||"한 두 세 네 다섯 여섯 일곱 여덟 아홉 열 열한 열두".split(" ").indexOf(h)+1;
   const minutes=+(m||mm||(half?30:0));
   if(hours>23 || minutes>59 || (part&&(hours<1||hours>12)))warning="시각 확인";
   else {
     if(part)hours=hours%12+(/오후|저녁|밤/.test(part)?12:0);
     if(!part&&hours<=12&&!m)warning="오전·오후 확인";
     time=pad(hours)+":"+pad(minutes);
   }
 }else if(times.length||/오전|오후|저녁|아침/.test(text))warning="시각 확인";
 let title=text.replace(/^(?:할 일|할일|업무|일정|마감)\s*[:：]\s*/,""),owner="";
 const p=title.match(/^(?:담당자?\s*[:：]\s*)?([가-힣]{2,4}|[a-zA-Z]{2,16})(?:\s*님)?(?:[은는이가]\s+|\s*[:：]\s*)/);
 if(kind==="task"&&p&&!/^(오늘|내일|다음|회의|작업|자료|보고서|우리|일정|기한|공유|이번|홍보|발표|담당자)$/.test(p[1])){
   owner=p[1];title=title.slice(p[0].length);
 }
 title=title.replace(datePattern," ").replace(hourPattern," ").replace(/(?:까지|부터|에)(?=\s|$)/g," ").replace(/^(다음\s*회의)[은는]/,"$1").replace(/(합니다|하겠습니다|할게요|해 주세요|하기로 했습니다|해주세요|입니다|이에요|예요)[. ]*$/,"").replace(/[을를]\s+(공유|제출|작성|준비|발송|정리|편집|검토|전달)$/," $1").replace(/\s+/g," ").trim();
 return {kind,owner,title:(title||text).slice(0,150),date,time,warning,line,source};
}
function analyze(text,day){
 if(!text.trim()||text.length>100000||!day)throw Error("회의 날짜와 10만 자 이내의 텍스트를 확인해 주세요.");
 const a={provider:"로컬 AI",summary:[],items:[],decisions:[],questions:[]}, other=[],seen=new Set();
 text.split(/\r?\n/).forEach((raw,i)=>{
   const line=raw.replace(/^\s*(?:[-•*]\s*|\[\d+:\d+(?::\d+)?\]\s*)/,"");
   for(let s of line.split(/(?<=[.!?？])\s+/)){
     s=s.trim();if(!s||seen.has(s))continue;seen.add(s);
     if(s.length>3000)throw Error("긴 문장은 3,000자 이내로 나눠 주세요.");
     let kind=predict(s);
     if(/[?？]|취소|보류|잠정|미확정|미정|확인 필요|검토 중|할까요|않기로|추후 논의|어떨까|제안|연기|정하지 않았/.test(s))kind="question";
     else if(/^(?:결정|합의)|결정했|확정했|합의했/.test(s))kind="decision";
     else if(/^(일정|다음\s*(팀\s*)?(회의|미팅))|다시 만|다시 모/.test(s))kind="meeting";
     else if(/^(할\s*일|업무|마감)|까지|제출해|보내 주세요|담당|할게요|작성해/.test(s))kind="task";
     if(kind==="task"||kind==="meeting")a.items.push(eventCandidate(s,kind,day,i+1,s));
     else if(kind==="decision")a.decisions.push(s);
     else if(kind==="question")a.questions.push(s);
     else other.push(s);
   }
 });
 a.summary=[...a.decisions,...a.items.map(e=>e.source),...a.questions,...other].slice(0,3);
 return a;
}
function calendar(events) {
 const esc=t=>String(t||"").replaceAll("\\","\\\\").replace(/\r?\n/g,"\\n").replace(/[,;]/g,"\\$&");
 const rows=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Meeting Assistant//KO"];
 for(const item of events){
  const start=new Date(item.start),end=new Date(start);
  if(item.allDay)end.setDate(end.getDate()+1);else end.setMinutes(end.getMinutes()+item.minutes);
  const format=d=>item.allDay?";VALUE=DATE:"+dayKey(d).replaceAll("-",""):":"+dayKey(d).replaceAll("-","")+"T"+pad(d.getHours())+pad(d.getMinutes())+"00";
  rows.push("BEGIN:VEVENT","UID:"+item.id+"@meeting.local","DTSTAMP:"+new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z","DTSTART"+format(start),"DTEND"+format(end),"SUMMARY:"+esc(item.title),"LOCATION:"+esc(item.location),"DESCRIPTION:"+esc(item.memo),"END:VEVENT");
 }
 return rows.concat(["END:VCALENDAR",""]).join("\r\n");
}
async function api(method,path,body={}) {
 const [,,name,id]=path.split("/");
 if(name==="minutes")return analyze(body.text,body.date);
 if(name==="calendar")return {ics:calendar(body.events)};
 if(!["archive","schedule"].includes(name))throw Error("지원하지 않는 기능입니다.");
 const key="minutes-public-v1-"+name;
 let rows=JSON.parse(localStorage.getItem(key)||"[]");
 if(method==="GET")return name==="archive"?{notes:rows}:{events:rows};
 let response={};
 if(method==="DELETE") rows=rows.filter(e=>e.id!==id);
 else if(name==="schedule"){
  if(id){const ev=rows.find(e=>e.id===id);if(ev)ev.done=!!body.done;}
  else{
   const added=[];
   for(const e of body.events){
     if(!e.title?.trim()||!Number.isFinite(Date.parse(e.start)))throw Error("제목과 날짜를 확인해 주세요.");
     if(!rows.some(row=>row.title===e.title&&row.start===e.start&&row.allDay===e.allDay)){
       const next={...e,id:crypto.randomUUID(),done:false};rows.push(next);added.push(next);
     }
   }
   response={added};rows.sort((a,b)=>a.start.localeCompare(b.start));
  }
 }else{
   const {content,date}=body,title=body.title?.trim()||"회의록";
   if(!content?.trim()||!/^\d{4}-\d\d-\d\d$/.test(date))throw Error("내용과 날짜를 확인해 주세요.");
   const old=rows.find(n=>id?n.id===id:n.date===date&&n.title===title&&n.content===content);
   const note={id:old?.id||crypto.randomUUID(),title,date,content};
   rows=[note,...rows.filter(n=>n.id!==note.id)].sort((a,b)=>b.date.localeCompare(a.date));
   response={note,created:!old};
 }
 localStorage.setItem(key,JSON.stringify(rows));
 return response;
}
