const express = require('express');
const cors = require('cors');
const path = require('path');
const { Chess } = require('chess.js');
const StockfishEngine = require('./engine');

const PORT = process.env.PORT || 3000;
const app = express();

app.set('trust proxy', 1); // อยู่หลัง proxy ของผู้ให้บริการ ทำให้ได้ IP ผู้ใช้จริง
app.use(express.json());

// จำกัดจำนวน request ต่อ IP (Stockfish กิน CPU) : 40 ครั้ง / นาที
const hits = new Map();
setInterval(() => hits.clear(), 60 * 1000).unref();
app.use('/api', (req, res, next) => {
  const n = (hits.get(req.ip) || 0) + 1;
  hits.set(req.ip, n);
  if (n > 40) return res.status(429).json({ error: 'too many requests' });
  next();
});
// เปลี่ยน origin เป็นพอร์ตของ UI เพื่อน หรือใช้ true เพื่ออนุญาตทุกที่ตอนพัฒนา
app.use(cors({ origin: true }));
// วางไฟล์ UI ของเพื่อนไว้ในโฟลเดอร์ public/ แล้วเปิด http://localhost:3000 ได้เลย
app.use(express.static(path.join(__dirname, 'public')));

const engine = new StockfishEngine();

app.get('/api/health', (_, res) => res.json({ ok: true }));

app.post('/api/bestmove', async (req, res) => {
  try {
    const { fen, level = 10, movetime = 800 } = req.body;
    const game = new Chess(fen); // throw ถ้า FEN ผิด
    if (game.isGameOver()) return res.json({ gameOver: true });

    const best = await engine.getBestMove(fen, {
      skill: Math.min(20, Math.max(0, Number(level))),
      movetime: Math.min(5000, Math.max(50, Number(movetime))),
    });

    const m = game.move({
      from: best.slice(0, 2),
      to: best.slice(2, 4),
      promotion: best[4],
    });

    res.json({
      from: m.from,
      to: m.to,
      promotion: m.promotion || null,
      san: m.san,
      fen: game.fen(),
      gameOver: game.isGameOver(),
    });
  } catch (e) {
    console.error(e.message);
    res.status(400).json({ error: 'invalid fen or engine error' });
  }
});

app.post('/api/evaluate', async (req, res) => {
  try {
    const game = new Chess(req.body.fen);
    const s = await engine.evaluate(req.body.fen);
    if (!s) return res.json({ cp: 0 });
    // แปลงเป็นมุมมองฝ่ายขาวเสมอ
    const sign = game.turn() === 'w' ? 1 : -1;
    res.json(s.type === 'cp' ? { cp: s.value * sign } : { mate: s.value * sign });
  } catch (e) {
    res.status(400).json({ error: 'invalid fen' });
  }
});

engine.init().then(() => {
  app.listen(PORT, () => console.log(`Server พร้อมที่ http://localhost:${PORT}`));
});

process.on('SIGINT', () => { engine.quit(); process.exit(0); });
