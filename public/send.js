const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const queueEl = document.getElementById('queue');
const sendBtn = document.getElementById('sendBtn');
const statusEl = document.getElementById('status');
let files = [];

function humanSize(bytes){
  if(bytes === 0) return '0 B';
  const units=['B','KB','MB','GB'];
  const i=Math.floor(Math.log(bytes)/Math.log(1024));
  return (bytes/Math.pow(1024,i)).toFixed(1)+' '+units[i];
}

function renderQueue(){
  queueEl.innerHTML = '';
  files.forEach((f) => {
    const chip = document.createElement('div');
    chip.className = 'chip';
    chip.innerHTML = `<span class="dot"></span><span class="name">${f.name}</span><span class="size">${humanSize(f.size)}</span>`;
    queueEl.appendChild(chip);
  });
  sendBtn.disabled = files.length === 0;
  sendBtn.textContent = files.length ? `SEND ${files.length} FILE${files.length>1?'S':''}` : 'SELECT FILES TO SEND';
}

fileInput.addEventListener('change', (e) => {
  files = Array.from(e.target.files);
  statusEl.textContent = '';
  statusEl.className = 'status';
  renderQueue();
});

['dragenter','dragover'].forEach(evt =>
  dropzone.addEventListener(evt, e => { e.preventDefault(); dropzone.classList.add('drag'); })
);
['dragleave','drop'].forEach(evt =>
  dropzone.addEventListener(evt, e => { e.preventDefault(); dropzone.classList.remove('drag'); })
);
dropzone.addEventListener('drop', e => {
  if(e.dataTransfer.files.length){
    files = Array.from(e.dataTransfer.files);
    renderQueue();
  }
});

sendBtn.addEventListener('click', () => {
  if(!files.length) return;
  const formData = new FormData();
  files.forEach(f => formData.append('files', f));

  sendBtn.disabled = true;
  sendBtn.textContent = 'SENDING…';
  statusEl.textContent = 'Transmitting to laptop…';
  statusEl.className = 'status';

  const xhr = new XMLHttpRequest();
  xhr.open('POST', '/upload');
  xhr.upload.onprogress = (e) => {
    if(e.lengthComputable){
      const pct = Math.round((e.loaded/e.total)*100);
      statusEl.textContent = `Transmitting… ${pct}%`;
    }
  };
  xhr.onload = () => {
    if(xhr.status === 200){
      statusEl.textContent = `Delivered — ${files.length} file${files.length>1?'s':''} received`;
      statusEl.className = 'status ok';
      sendBtn.textContent = 'SEND MORE';
      sendBtn.disabled = false;
      files = [];
      fileInput.value = '';
      renderQueue();
    } else {
      statusEl.textContent = 'Something went wrong. Try again.';
      sendBtn.disabled = false;
      sendBtn.textContent = 'RETRY';
    }
  };
  xhr.onerror = () => {
    statusEl.textContent = 'Connection lost. Still on the same Wi-Fi?';
    sendBtn.disabled = false;
    sendBtn.textContent = 'RETRY';
  };
  xhr.send(formData);
});