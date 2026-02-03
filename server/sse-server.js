const http = require('http');
const process = require('process');

const header = {
  'Access-Control-Allow-Origin': '*',
  'Content-Type':'text/event-stream',
  'Cache-Control':'no-cache',
  'Connection':'keep-alive'
};

const clients = new Map();
const HEARTBEAT_INTERVAL_MS = 15000;

function addClient(res) {
  res.writeHead(200, header);
  res.write(': connected\n\n');

  const heartbeat = setInterval(() => {
    if (res.writableEnded || res.destroyed) {
      removeClient(res);
      return;
    }
    res.write(': ping\n\n');
  }, HEARTBEAT_INTERVAL_MS);

  clients.set(res, heartbeat);
}

function removeClient(res) {
  const heartbeat = clients.get(res);
  if (heartbeat) {
    clearInterval(heartbeat);
  }
  clients.delete(res);
}

function broadcast(event, data) {
  const id = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const payload = `id:${id}\nevent:${event}\ndata:${JSON.stringify(data)}\n\n`;

  for (const res of clients.keys()) {
    if (res.writableEnded || res.destroyed) {
      removeClient(res);
      continue;
    }
    res.write(payload);
  }
}

process.on('message', function({event, data}) {
  broadcast(event, data);
});

http.createServer((req, res) => {
  addClient(res);

  req.on('close', () => {
    removeClient(res);
    if (!res.writableEnded) {
      res.end();
    }
  });
}).listen(3001, () => {
  console.log('SSE Server running');
});
