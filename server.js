const os = require('os');
const path = require('path');
const fs = require('fs');
const express = require('express');
const multer = require('multer');
const qrcode = require('qrcode');
const qrTerminal = require('qrcode-terminal');
const http = require('http');
const { Server } = require('socket.io');
const send = require('send');

const PORT = process.env.PORT || 8420;
const RECEIVED_DIR = path.join(__dirname, 'received');

if (!fs.existsSync(RECEIVED_DIR)) fs.mkdirSync(RECEIVED_DIR, { recursive: true });

function getLocalIp() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) candidates.push(net.address);
    }
  }
  const preferred = candidates.find(ip => ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.'));
  return preferred || candidates[0] || 'localhost';
}

const LOCAL_IP = getLocalIp(); 
const DROP_URL = process.env.RENDER_EXTERNAL_URL || `http://${LOCAL_IP}:8420`;

function safeName(originalName) {
  const base = path.basename(originalName).replace(/[^a-zA-Z0-9.\-_ ]/g, '_');
  return `${Date.now()}-${base}`;
}

function humanSize(bytes) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, RECEIVED_DIR),
  filename: (req, file, cb) => cb(null, safeName(file.originalname))
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 * 1024 } });

app.use(express.static(path.join(__dirname, 'public')));
app.use('/files', express.static(RECEIVED_DIR));
app.get('/send', (req, res) => {
    res.sendFile(path.join(__dirname,'public', 'send.html'));
})
app.get('/api/config', async (req, res) => {
  const qrDataUrl = await qrcode.toDataURL(DROP_URL, { margin: 1, width: 480, color: { dark: '#0B1210', light: '#FFFFFF' } });
  res.json({ url: DROP_URL, ip: LOCAL_IP, port: PORT, qr: qrDataUrl });
});

app.get('/api/received', (req, res) => {
  const list = fs.readdirSync(RECEIVED_DIR)
    .filter(f => !f.startsWith('.'))
    .map(f => {
      const stat = fs.statSync(path.join(RECEIVED_DIR, f));
      return { name: f, size: stat.size, sizeLabel: humanSize(stat.size), time: stat.mtimeMs };
    })
    .sort((a, b) => b.time - a.time);
  res.json(list);
});

app.post('/upload', upload.array('files'), (req, res) => {
  const saved = (req.files || []).map(f => ({
    name: f.filename, originalName: f.originalname, size: f.size,
    sizeLabel: humanSize(f.size), time: Date.now()
  }));
  saved.forEach(f => io.emit('file-received', f));
  res.json({ ok: true, files: saved });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  DropPoint is live.\n');
  console.log(`  Laptop dashboard:  http://localhost:${PORT}`);
  console.log(`  Phones connect to: ${DROP_URL}\n`);
  qrTerminal.generate('https://nyc-codequest-r3.onrender.com/send', { small: true });
  console.log(`\n  Files land in: ${RECEIVED_DIR}\n`);
});
