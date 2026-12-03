// รัน server ไว้ก่อน แล้วเปิดอีก terminal: npm test   (ต้องใช้ Node 18+)
const BASE = 'http://localhost:3000';
const START = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

async function post(url, body) {
  const r = await fetch(BASE + url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: r.status, data: await r.json() };
}

(async () => {
  console.log('health      :', await (await fetch(BASE + '/api/health')).json());
  console.log('bestmove    :', await post('/api/bestmove', { fen: START, level: 5 }));
  console.log('evaluate    :', await post('/api/evaluate', { fen: START }));
  console.log('FEN ผิด     :', await post('/api/bestmove', { fen: 'abc' }));
  console.log('เกมจบ       :', await post('/api/bestmove', {
    fen: 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3',
  }));
  const parallel = await Promise.all([1, 2, 3].map(() =>
    post('/api/bestmove', { fen: START, level: 3, movetime: 200 })));
  console.log('ยิงพร้อมกัน :', parallel.map((p) => p.data.san));
})();
