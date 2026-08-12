const qrImg = document.getElementById('qr');
const urlEl = document.getElementById('url');
const logEl = document.getElementById('log');
const countEl = document.getElementById('count');
let received = [];

function humanTime(ms){
  const d = new Date(ms);
  return d.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
}
function tagFor(index){ return 'DP-' + String(index+1).padStart(3,'0'); }

function render(){
  countEl.textContent = `${received.length} received`;
  if(received.length === 0){
    logEl.innerHTML = `<div class="empty"><div class="icon">◎</div>No transmissions yet.<br>Scan the code to send the first file.</div>`;
    return;
  }
  logEl.innerHTML = received.map((f, i) => `
    <div class="entry">
      <span class="tag">${tagFor(received.length - 1 - i)}</span>
      <span class="name">${f.originalName || f.name}</span>
      <span class="meta">${f.sizeLabel} · ${humanTime(f.time)}</span>
      <a href="/files/${encodeURIComponent(f.name)}" download>DOWNLOAD</a>
    </div>
  `).join('');
}

async function init(){
  const cfg = await fetch('/api/config').then(r => r.json());
  qrImg.src = cfg.qr;
  urlEl.textContent = cfg.url;
  render();

  const socket = io();
  socket.on('file-received', (f) => {
    received.unshift(f);
    render();
  });
}
init();