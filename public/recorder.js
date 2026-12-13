// 녹음은 브라우저 안에서 처리한다. 음성 인식은 별도로 켜야 한다.
(() => {
  const icons = {
    wave:"M3 10v4m4-9v14m5-17v20m5-15v10m4-7v4",
    mic:"M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6",
    calendar:"M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4M17 3v4M3 10h18M8 15h1m4 0h1",
    folder:"M3 6q0-2 2-2h5l3 3h6q2 0 2 2v9q0 2-2 2H5q-2 0-2-2ZM3 10h18",
    chat:"M4 18a9 9 0 1 1 4 2L3 21ZM8 12h.1m3.9 0h.1m3.9 0h.1",
    settings:"M9 4l1-2h4l1 2 2 1 2 .1 2 3.5-1 2v2.8l1 2-2 3.5-2 .1-2 1-1 2h-4l-1-2-2-1-2-.1-2-3.5 1-2v-2.8l-1-2L5 5l2 .1ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
    help:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3c-1 .9-2 .9-2 2.7m0 3h.01",
    monitor:"M4 4h16q2 0 2 2v10q0 1-2 1H4q-2 0-2-1V6q0-2 2-2ZM12 17v4M8 21h8",
    note:"M19 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h7m6 0 2-2 3 3-2 2m-3-3-9 9-1 4 4-1 9-9Z",
    file:"M5 3h10l5 5v13H5ZM14 3v6h6M9 13h7m-7 4h4",
    clip:"M20 11 11 20a6 6 0 0 1-8-8l9-9a4.4 4.4 0 0 1 6 6l-9 9a2 2 0 0 1-3-3l8-8",
    lock:"M6 10h12q1 0 1 1v9H5v-9q0-1 1-1ZM8 10V7a4 4 0 0 1 8 0v3M12 14v2",
    more:"M4 12h.01M12 12h.01M20 12h.01",
    dot:"M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0",stop:"M5 5h14v14H5Z",
    stars:"M10 3Q9 12 2 13q7 1 8 9 1-8 8-9-7-1-8-10ZM19 2v6m-3-3h6",
    right:"m9 6 6 6-6 6",left:"m15 6-6 6 6 6",
    down:"M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
    copy:"M8 8h12v13H8ZM15 4H4v12"
  };
  for (const icon of document.querySelectorAll("[data-icon]")) {
    const k = icon.dataset.icon;
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="' + (["dot","stop"].includes(k) ? 'currentColor':'none') +
      '" stroke="currentColor" stroke-width="' + (k==="more" ? 4 : k==="wave" ? 2.7 : 1.85) +
      '" stroke-linecap="round" stroke-linejoin="round"><path d="' + icons[k] + '"/></svg>';
  }
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const state = $("rec-state"), stt = $("rec-stt"), mode = $("rec-zoom");
  const canvas = $("waveform"), paint = canvas.getContext("2d");
  let active = null, frame;
  const help = () => {
    state.textContent = mode.checked ? "공유 창에서 탭 또는 시스템 오디오를 켜 주세요." : "참석자의 동의를 받고 마이크를 허용해 주세요.";
  };
  mode.onchange = $("rec-mic").onchange = help;
  help();
  $("guide-btn").onclick = $("stt-info").onclick = () => $("guide").showModal();
  stt.disabled = !Speech;
  function speechStatus(text) {
    $("speech-status").hidden = !text;
    $("speech-status").textContent = text;
  }
  if (!Speech) speechStatus("이 브라우저는 받아쓰기를 지원하지 않습니다.");
  stt.onchange = () => speechStatus(stt.checked ? "음성이 브라우저 제공자에게 전송될 수 있습니다. 동의한 회의에서만 사용하세요." : "");

  // 대기 화면은 고정된 장식 파형이다. 녹음 중에는 실제 오디오 분석값으로 그린다.
  function draw(session) {
    const w = canvas.width = Math.max(2, Math.floor(canvas.clientWidth * 2));
    const h = canvas.height = Math.max(2, Math.floor(canvas.clientHeight * 2));
    const colors = getComputedStyle(canvas);
    const ink = paint.createLinearGradient(0, 0, w, 0);
    ["--violet","--ice","--aqua","--ice","--violet"].forEach((v,i) => ink.addColorStop(i/4,colors.getPropertyValue(v).trim()));
    paint.strokeStyle = ink;
    let level = 0;
    if (session) {
      for (const {meter, analyser, bytes} of session.meters) {
        analyser.getByteTimeDomainData(bytes);
        let sum = 0;
        for (const x of bytes) sum += ((x - 128) / 128) ** 2;
        const v = session.paused ? 0 : Math.min(1, 5 * Math.sqrt(sum / bytes.length));
        meter.value = v;
        level = Math.max(v,level);
      }
      session.levels.push(level);
      if (session.levels.length > 96) session.levels.shift();
    }
    const n = 88, gap = w/n;
    paint.lineCap = "round";
    paint.lineWidth = gap * .49;
    for (let i=0; i<n; i++) {
      const x = (i+.5)/n;
      const envelope = (.78*Math.exp(-((x-.36)**2)/.006) + Math.exp(-((x-.58)**2)/.004) + .33*Math.exp(-((x-.79)**2)/.003)+.22*Math.exp(-((x-.17)**2)/.002));
      const y = session ? (session.levels.at(i-n) || 0) : (.05 + envelope * (.45+.48*Math.sin(i*8.37)**2));
      const bar = Math.max(1, y*h*.44);
      paint.globalAlpha = Math.min(1,.24+Math.sin(Math.PI*x)*1.1);
      paint.beginPath(); paint.moveTo(w*x,h/2-bar); paint.lineTo(w*x,h/2+bar); paint.stroke();
    }
    if (session) frame = requestAnimationFrame(() => draw(session));
  }
  new ResizeObserver(()=>{ if (!active) draw(null); }).observe(canvas);

  // 녹음이 끝난 파일은 IndexedDB에 둔다. 저장 공간이 부족해도 현재 탭에서 내려받을 수 있다.
  const storage = new Promise((resolve) => {
    const req = indexedDB.open("minutes-voice",1);
    req.onupgradeneeded = () => req.result.createObjectStore("files",{keyPath:"id"});
    req.onsuccess = () => resolve(req.result);
    req.onerror = req.onblocked = () => resolve(null);
  }).catch(()=>null);
  async function files(method, value) {
    const db = await storage;
    if (!db) throw Error("브라우저 저장소를 사용할 수 없습니다.");
    return new Promise((resolve,reject) => {
      const tx = db.transaction("files",method==="getAll" ? "readonly":"readwrite");
      const request = tx.objectStore("files")[method](value);
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(Error("녹음 저장소를 확인해 주세요."));
    });
  }
  const choice=$("after-record"), hint=$("auto-hint"), progress=$("auto-progress");
  let processing=false;
  if(localStorage.getItem("web-after-record")==="off")choice.value="off";
  choice.onchange=()=>{
    localStorage.setItem("web-after-record",choice.value);
    hint.textContent=choice.value==="off"?"‘내 녹음’에서 나중에 변환할 수 있습니다.":"처음 변환할 때 음성 모델을 받습니다. 녹음 파일은 이 기기에 남습니다.";
    memo.placeholder=choice.value==="off"?"회의 메모나 Zoom 자막을 불러오세요.":"메모 없이 녹음만 해도 됩니다.\n직접 쓴 메모는 녹음과 따로 정리합니다.";
  };
  choice.onchange();
  function jobStatus(message) {
    progress.hidden=!message;
    progress.textContent=message;
    progress.classList.toggle("processing",processing);
    if(message && !active) state.textContent=message;
  }
  // 녹음은 외부 API로 업로드하지 않는다. 모델과 WebAssembly 파일만 받아 사용한다.
  let recognizer;
  async function transcribe(blob) {
    if (!recognizer) {
      jobStatus("Whisper를 준비하고 있습니다. 처음에는 모델 다운로드에 몇 분 걸릴 수 있습니다.");
      try {
        const url="https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/";
        const {pipeline,env}=await import(url+"transformers.min.js");
        env.allowLocalModels=false;
        env.backends.onnx.wasm.numThreads=1;
        env.backends.onnx.wasm.wasmPaths=url;
        recognizer=await pipeline("automatic-speech-recognition","onnx-community/whisper-tiny",{device:"wasm",dtype:"q8"});
      } catch {
        throw Error("음성 모델을 받지 못했습니다. 네트워크를 확인하고 아래에서 다시 시도하거나 자막 파일을 불러오세요.");
      }
    }
    jobStatus("브라우저에서 녹음을 한국어로 변환하고 있습니다. 탭을 닫지 마세요.");
    const ctx=new AudioContext({sampleRate:16000});
    try {
      const audio=await ctx.decodeAudioData(await blob.arrayBuffer());
      const samples=audio.getChannelData(0);
      if(!samples.some(v=>Math.abs(v)>.008))throw Error("말소리를 확인할 수 없습니다. 음량을 확인해 주세요.");
      const result=await recognizer(samples,{language:"korean",task:"transcribe",chunk_length_s:30,stride_length_s:5,return_timestamps:true});
      const lines=(result.chunks||[]).map(row=>{
        const t=Math.floor(row.timestamp[0]||0);
        return "["+[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(pad).join(":")+"] "+row.text.trim();
      });
      return {text:lines.join("\n")||result.text};
    } finally { await ctx.close(); }
  }


  async function retain(item) {
    if(item.temporary) return;
    try {await files("put",item);}
    catch {item.temporary=true;toast("변경 내용을 자동 저장하지 못했습니다. 창을 닫기 전에 내려받아 주세요.");}
  }
  async function processRecording(item,provider,refresh) {
    if (processing || active) return toast("진행 중인 녹음이나 변환이 끝난 뒤 시도해 주세요.");
    processing=true;
    $("rec-start").disabled=choice.disabled=true;
    refresh();
    let open=false;
    try {
      if (!item.transcript) {
        if (item.blob.size>256*1024*1024) throw Error("256 MB 이하의 녹음만 자동 변환합니다.");
        jobStatus("이 PC에서 음성을 글로 변환하고 있습니다. 창을 열어 두세요.");
        const {text}=await transcribe(item.blob);
        if(!text?.trim()) throw Error("녹음에서 말소리를 찾지 못했습니다.");
        item.transcript=text;
        await retain(item);
        refresh();
      }
      jobStatus("이 기기에서 결정 사항과 할 일을 정리하고 있습니다.");
      item.draft=analyze(item.transcript,item.day);
      item.version=Date.now();
      await retain(item);
      open=true;
    } catch(e) {
      item.failure=(item.transcript?"글 변환은 완료됐습니다. ":"")+(e.name==="TypeError"?"녹음을 다시 재생하거나 브라우저를 확인하세요.":e.message);
    } finally {
      if(open) delete item.failure;
      processing=false;
      $("rec-start").disabled=choice.disabled=false;
      refresh();
      jobStatus(open?item.draft.provider+" 회의록을 만들었습니다. ‘내 녹음’에서 다시 열 수 있습니다.":item.failure);
      if(open && !$("view-record").hidden && $("settings").hidden)
        window.openRecordingDraft(item);
    }
  }
  function showAudio(item) {
    item.day ||= dayKey(new Date(item.id));
    const row=el("div","audio-row"), audio=el("audio"), url=URL.createObjectURL(item.blob);
    audio.controls=true; audio.src=url; audio.preload="metadata";
    const info=el("div"), link=el("a","", "녹음 다운로드");
    link.href=url; link.download=item.name;
    const label=el("p","muted",item.name+" · "+item.duration);
    info.append(el("b","",item.title),label);
    const remove=button("삭제",async()=>{
      if (!confirm("이 브라우저에서 녹음과 해당 녹음의 변환문, 초안을 삭제할까요?")) return;
      try {
        if (!item.temporary) await files("delete",item.id);
        audio.pause(); URL.revokeObjectURL(url); row.remove();
        $("recordings").hidden=!$("rec-files").children.length;
        if($("recordings").hidden && !processing) jobStatus("");
      } catch(e) { showError(e); }
    },"link");
    const tools=el("div","record-tools"), detail=el("details","transcript");
    const failure=el("p","record-error");
    function refresh() {
      remove.disabled=processing;
      tools.replaceChildren();detail.replaceChildren();
      const run=provider=>processRecording(item,provider,refresh);
      if(item.draft) tools.append(button(item.draft.provider+" 회의록 보기",()=>window.openRecordingDraft(item),"soft"));
      if(item.transcript)tools.append(button("ChatGPT 요청문 복사",()=>copyForChat(item.transcript,item.day),"light-btn"));
      if(!item.draft) {
        const local=button(item.transcript?"이 PC에서 정리":"변환 후 정리",()=>run("local"),"light-btn");
        local.disabled=processing;tools.append(local);
      }
      detail.hidden=!item.transcript;
      if(item.transcript) {
        const save=button("변환문 받기",()=>downloadText(item.transcript,item.name.replace(/\.[^.]+$/,".txt"),"text/plain"),"link");
        tools.append(save);
        detail.append(el("summary","","변환한 글 보기"),el("p","",item.transcript));
      }
      failure.textContent=[item.temporary?"자동 저장 실패 · 창을 닫기 전에 파일을 내려받아 주세요.":"",item.failure||item.notice].filter(Boolean).join(" ");
      failure.hidden=!failure.textContent;
    }
    row.append(info,audio,link,remove,tools,failure,detail);
    refresh();
    $("rec-files").prepend(row);
    $("recordings").hidden=false;
    return refresh;
  }
  files("getAll").then(rows=>rows.forEach(showAudio)).catch(()=>toast("녹음은 종료 후 직접 저장해 주세요."));
  function clock(s) {
    const total=Math.floor(((s.paused || Date.now()) - s.started - s.delay)/1000);
    return [Math.floor(total/3600),Math.floor(total/60)%60,total%60].map(pad).join(":");
  }
  function controls(s,waiting=false) {
    $("rec-start").hidden = !!s && !waiting;
    $("rec-start").disabled = waiting;
    $("rec-stop").hidden = $("rec-pause").hidden = !s || waiting;
    choice.disabled = !!s;
    mode.disabled = $("rec-mic").disabled = !!s;
    stt.disabled = !Speech || !!s;
    $("rec-pause").textContent = s?.paused ? "계속 녹음" : "일시 정지";
    $("rec-status").textContent = !s ? "녹음 대기" : waiting ? "연결 중" : s.paused ? "일시 정지" : "녹음 중";
    $("view-record").classList.toggle("recording",!!s && !waiting);
    document.querySelector(".meters").hidden = !s || waiting;
    $("zoom-level").hidden = !mode.checked;
    $("analyze").disabled = $("sample").disabled = $("import-btn").disabled = !!s;
    for (const tab of document.querySelectorAll(".tab")) tab.disabled=!!s;
  }
  function listen(s) {
    if (active!==s || s.paused || s.noSpeech || !stt.checked || !Speech) return;
    const a=s.speech=new Speech();
    a.lang="ko-KR"; a.continuous=true; a.interimResults=false;
    a.onresult=event=>{
      for(let i=event.resultIndex;i<event.results.length;i++) {
        if (event.results[i].isFinal && s.speech===a) appendMemo("["+clock(s)+"] "+event.results[i][0].transcript.trim());
      }
    };
    a.onerror=event=>{
      if (["no-speech","aborted"].includes(event.error) || active!==s || s.paused) return;
      s.noSpeech=true;
      speechStatus("받아쓰기 중단 ("+event.error+"). 녹음은 계속됩니다. 메모나 자막을 사용하세요.");
    };
    a.onend=()=>{ if (a===s.speech && !s.paused && active===s) setTimeout(()=>{if (s.speech===a) listen(s);},650); };
    try {
      // 오디오 트랙을 받는 브라우저만 합성 소리를 넘긴다.
      a.start(s.output.stream.getAudioTracks()[0]);
      speechStatus(mode.checked ? "브라우저에 따라 마이크만 인식할 수 있습니다. 빠진 발언은 Zoom 자막으로 보완하세요." : "마이크 받아쓰기를 요청했습니다.");
    } catch { s.noSpeech=true; speechStatus("받아쓰기를 시작할 수 없습니다. 녹음은 계속됩니다."); }
  }
  function cleanup(s) {
    if (active!==s) return;
    active=null;
    clearInterval(s.timer); cancelAnimationFrame(frame);
    try { s.speech?.stop(); } catch {}
    for (const stream of s.streams) stream.getTracks().forEach(t=>t.stop());
    if (s.ctx) s.ctx.close().catch(()=>{});
    controls(null); draw(null);
    if (Speech) speechStatus("");
  }
  function stop(s, reason) {
    if (active!==s || !s.recorder) return;
    s.duration=clock(s);
    $("rec-time").textContent=s.duration;
    if(s.recorder.state!=="inactive") s.recorder.stop();
    cleanup(s);
    state.textContent=reason || "녹음을 마쳤습니다. 아래에서 듣거나 내려받으세요.";
  }
  async function finish(s) {
    const blob=new Blob(s.chunks,{type:s.recorder.mimeType || "audio/webm"});
    if(!blob.size) return toast("녹음된 소리가 없습니다. 입력 장치를 확인해 주세요.");
    const d = new Date(s.started);
    const item={id:s.started, title:s.title || "회의 녹음", day:s.day, duration:s.duration,
      name:"회의녹음-"+dayKey(d)+"-"+[d.getHours(),d.getMinutes(),d.getSeconds()].map(pad).join("")+(blob.type.includes("mp4")?".m4a":".webm"),blob};
    try { await files("put",item); }
    catch {item.temporary=true; state.textContent="자동 보관 실패. 탭을 닫기 전에 파일을 내려받아 주세요.";}
    const refresh=showAudio(item);
    if(s.after!=="off") await processRecording(item,s.after,refresh);
  }
  $("rec-start").onclick=async()=>{
    if (active || processing) return;
    jobStatus("");
    if (!navigator.mediaDevices || !window.MediaRecorder) return toast("최신 Chrome 또는 Edge에서 로컬 주소로 접속해 주세요.");
    const s=active={streams:[],chunks:[],meters:[],levels:[],delay:0,paused:0};
    controls(s,true);
    state.textContent="공유 및 마이크 권한을 기다리고 있습니다.";
    try {
      s.ctx=new AudioContext();
      const startAudio=s.ctx.resume();
      let shared;
      if (mode.checked) {
        if(!navigator.mediaDevices.getDisplayMedia) throw Error("이 브라우저는 화면 공유를 지원하지 않습니다. 마이크만 선택해 주세요.");
        shared=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true,systemAudio:"include",selfBrowserSurface:"exclude"});
        s.streams.push(shared);
        if (!shared.getAudioTracks().length) throw Error("공유 소리가 없습니다. 오디오 공유를 켜서 다시 시작하거나 ‘마이크만’을 선택하세요.");
      }
      const mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
      s.streams.push(mic);
      await startAudio;
      s.output=s.ctx.createMediaStreamDestination();
      for (const [stream, id] of [[mic,"mic-meter"],[shared,"zoom-meter"]]) {
        if (!stream) continue;
        const source=s.ctx.createMediaStreamSource(stream);
        const analyser=s.ctx.createAnalyser(); analyser.fftSize=1024;
        source.connect(analyser);
        const gain=s.ctx.createGain(); gain.gain.value=shared?.getAudioTracks().length ? .68 : 1;
        source.connect(gain).connect(s.output);
        s.meters.push({meter:$(id),analyser,bytes:new Uint8Array(analyser.fftSize)});
        for (const track of stream.getTracks()) {
          if (track.readyState==="ended") throw Error("공유 또는 마이크 연결이 끝났습니다. 다시 시도하세요.");
          track.onended=()=>stop(s,"입력 연결이 끊겨 여기까지 녹음했습니다.");
        }
      }
      s.streams.push(s.output.stream);
      const r=s.recorder=new MediaRecorder(s.output.stream);
      r.ondataavailable=e=>{if(e.data.size) s.chunks.push(e.data);};
      r.onstop=()=>finish(s);
      r.onerror=()=>stop(s,"녹음 장치 오류가 발생했습니다. 파일을 확인해 주세요.");
      r.start(1000); s.started=Date.now(); s.title=$("meeting-title").value;
      s.day=$("meeting-date").value || dayKey(new Date()); s.after=choice.value;
      s.timer=setInterval(()=>{$("rec-time").textContent=clock(s);},250);
      $("rec-time").textContent="00:00:00"; controls(s); draw(s);
      state.textContent=shared ? "두 음량계를 확인하세요. 화면은 저장하지 않습니다." : "마이크 소리를 녹음하고 있습니다.";
      listen(s);
    } catch(e) {
      cleanup(s);
      state.textContent=({NotAllowedError:"권한이 거부되었거나 공유를 취소했습니다. 다시 시작할 수 있습니다.",NotFoundError:"사용 가능한 마이크가 없습니다.",NotReadableError:"입력 장치를 열 수 없습니다. 브라우저 권한을 확인하세요."})[e.name] || e.message;
    }
  };
  $("rec-stop").onclick=()=>stop(active);
  $("rec-pause").onclick=()=>{
    const s=active;
    if (!s?.recorder) return;
    if (s.paused) {
      s.delay+=Date.now()-s.paused; s.paused=0;
      s.recorder.resume(); listen(s);
      state.textContent="녹음을 이어갑니다.";
    } else {
      s.paused=Date.now(); s.recorder.pause();
      try { s.speech?.stop(); } catch {}
      speechStatus(""); state.textContent="잠시 멈췄습니다. 이 구간은 저장하지 않습니다.";
    }
    controls(s);
  };
  window.addEventListener("beforeunload", e=>{if(active || processing){e.preventDefault();e.returnValue=true;}});
})();
