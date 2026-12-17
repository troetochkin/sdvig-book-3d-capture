/* Local screen capture for the authorized edition fork. No uploads or analytics. */
(() => {
  'use strict';
  const actions = document.querySelector('#actions');
  if (!actions) return;
  const css = document.createElement('style');
  css.textContent = '#capture-toggle{width:36px;padding:0;flex:none}#capture-toggle[data-recording="true"]{color:#ff5945}#capture-panel{position:fixed;top:max(86px,env(safe-area-inset-top));right:var(--p,20px);z-index:45;width:min(315px,calc(100vw - 32px));padding:16px;border:1px solid #ffffff24;border-radius:20px;background:#17171aee;box-shadow:0 12px 40px #0005;backdrop-filter:blur(20px);color:white;display:grid;gap:12px}#capture-panel[hidden]{display:none!important}#capture-panel .capture-head,#capture-panel .capture-row{display:flex;align-items:center;justify-content:space-between;gap:8px}#capture-panel .capture-row button{flex:1;background:#ffffff16;border-radius:11px;padding:8px 10px;line-height:1.2}#capture-panel .capture-row button:hover{background:#ffffff30}#capture-panel #capture-record{background:#e73119;color:white}#capture-panel label{display:flex;align-items:center;gap:8px;font-size:13px}#capture-panel p{font-size:12px;line-height:1.45;color:#ffffffab}#capture-panel #capture-status{color:#fff;font-variant-numeric:tabular-nums}body.capture-clean #hud,body.capture-clean #restore,body.capture-clean #direct,body.capture-clean #vignette,body.capture-clean #stopmini,body.capture-clean #freeze,body.capture-clean #notice,body.capture-clean #capture-panel{visibility:hidden!important;opacity:0!important;pointer-events:none!important}@media(max-width:860px){#capture-panel{top:128px}}';
  document.head.append(css);

  const button = document.createElement('button');
  button.id = 'capture-toggle'; button.className = 'ico'; button.type = 'button';
  button.setAttribute('aria-label','Съёмка экрана'); button.setAttribute('aria-expanded','false');
  button.title = 'Съёмка экрана · Alt+Shift+R / S';
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="12" cy="12" r="3"/><path d="M7 5l1-2h8l1 2"/></svg>';
  actions.append(button);

  const panel = document.createElement('section');
  panel.id = 'capture-panel'; panel.hidden = true;
  panel.setAttribute('aria-label','Запись и скриншоты');
  panel.innerHTML = '<div class="capture-head"><h2>Съёмка экрана</h2><button type="button" class="ico" id="capture-close" aria-label="Закрыть">×</button></div><div class="capture-row"><button type="button" id="capture-png">PNG</button><button type="button" id="capture-record">● Запись</button></div><label><input id="capture-clean" type="checkbox" checked> Только книга, без меню</label><label><input id="capture-audio" type="checkbox"> Звук вкладки (если доступен)</label><p>В окне доступа выберите вкладку с книгой. Alt+Shift+S — скриншот; Alt+Shift+R — начать или остановить запись. Файлы сохраняются локально.</p><p id="capture-status" role="status" aria-live="polite">Готово к съёмке</p>';
  document.body.append(panel);
  const el = (id) => document.getElementById(id);
  const recordButton = el('capture-record'), pngButton = el('capture-png');
  const cleanOption = el('capture-clean'), audioOption = el('capture-audio');
  const status = (message) => { el('capture-status').textContent = message; };
  let stream = null, recorder = null, timer = null, busy = false, chunks = [];
  const show = (open) => { panel.hidden = !open; button.setAttribute('aria-expanded',String(open)); };
  const clean = (enabled) => document.body.classList.toggle('capture-clean', enabled);
  const pause = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const closeStream = (s) => s?.getTracks().forEach(track => track.stop());
  const download = (blob, extension) => {
    const time = new Date().toISOString().replace(/[:.]/g,'-');
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'sdvig-' + time + '.' + extension;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  async function getScreen(audio) {
    if (!navigator.mediaDevices?.getDisplayMedia) throw new Error('В этом браузере нет захвата экрана. Откройте сайт в актуальном Chrome или Edge на компьютере.');
    return navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:60,max:60}},audio,preferCurrentTab:true,selfBrowserSurface:'include',surfaceSwitching:'exclude'});
  }
  function errorMessage(err) {
    if (err?.name === 'NotAllowedError' || err?.name === 'AbortError') return 'Захват отменён или не разрешён.';
    return err?.message || 'Не удалось выполнить съёмку.';
  }
  async function screenshot() {
    if (busy) return;
    busy = true;
    let source = stream, temporary = !source, video;
    const priorClean = document.body.classList.contains('capture-clean');
    try {
      if (temporary) source = await getScreen(false);
      if (cleanOption.checked) clean(true);
      video = document.createElement('video');
      video.muted = true; video.playsInline = true; video.srcObject = source;
      await video.play();
      // Allow the hidden interface to be excluded from a newly captured frame.
      await pause(450);
      if (!video.videoWidth || !video.videoHeight) throw new Error('Не получен кадр. Попробуйте ещё раз.');
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      canvas.getContext('2d').drawImage(video,0,0);
      const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/png'));
      if (!blob) throw new Error('Не удалось создать PNG.');
      download(blob,'png');
      status('PNG сохранён · ' + canvas.width + ' × ' + canvas.height);
    } catch (err) { status(errorMessage(err)); }
    finally {
      if (video) { video.pause(); video.srcObject = null; }
      if (temporary) closeStream(source);
      clean(Boolean(recorder && recorder.state !== 'inactive' && priorClean));
      busy = false;
      if (!recorder) show(true);
    }
  }
  function stopRecording() {
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }
  function restoreRecordUI(message) {
    clearInterval(timer); timer = null; closeStream(stream); stream = null; recorder = null;
    clean(false); show(true); button.dataset.recording = 'false'; recordButton.textContent = '● Запись';
    audioOption.disabled = false; cleanOption.disabled = false; status(message);
  }
  async function record() {
    if (recorder && recorder.state !== 'inactive') { stopRecording(); return; }
    if (busy) return;
    if (typeof MediaRecorder === 'undefined') { status('В этом браузере нет записи видео.'); show(true); return; }
    busy = true;
    try {
      stream = await getScreen(audioOption.checked);
      if (cleanOption.checked) clean(true);
      await pause(450);
      const selected = ['video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t => MediaRecorder.isTypeSupported(t));
      const options = {videoBitsPerSecond:16000000};
      if (selected) options.mimeType=selected;
      recorder = new MediaRecorder(stream,options);
      const current = recorder;
      chunks = [];
      current.addEventListener('dataavailable',e => { if(e.data.size) chunks.push(e.data); });
      current.addEventListener('stop', () => {
        const type = current.mimeType || chunks[0]?.type || 'video/webm';
        if (chunks.length) download(new Blob(chunks,{type}),type.includes('mp4')?'mp4':'webm');
        restoreRecordUI(chunks.length?'Видео сохранено.':'Запись остановлена без кадров.');
        chunks = [];
      },{once:true});
      current.addEventListener('error', () => { if (current.state !== 'inactive') current.stop(); else restoreRecordUI('Ошибка записи.'); });
      stream.getVideoTracks()[0].addEventListener('ended',stopRecording,{once:true});
      current.start(1000);
      busy = false;
      recordButton.textContent = '■ Стоп'; button.dataset.recording = 'true';
      audioOption.disabled = true; cleanOption.disabled = true;
      const started = Date.now(); status('Запись · 00:00');
      timer = setInterval(() => { const s = Math.floor((Date.now()-started)/1000); status('Запись · '+String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')); },500);
      if (!cleanOption.checked) show(true);
    } catch (err) { restoreRecordUI(errorMessage(err)); busy = false; }
  }
  button.addEventListener('click',() => show(panel.hidden));
  el('capture-close').addEventListener('click',() => show(false));
  pngButton.addEventListener('click',screenshot);
  recordButton.addEventListener('click',record);
  window.addEventListener('keydown',event => {
    if (!event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey || event.repeat) return;
    if (event.code !== 'KeyS' && event.code !== 'KeyR') return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (event.code === 'KeyS') screenshot(); else record();
  },true);
  window.addEventListener('pagehide',() => closeStream(stream));
})();
