const { spawn } = require('child_process');
const path = require('path');

// Windows ใช้ stockfish.exe, ระบบอื่นใช้ stockfish ; ตั้งเองได้ด้วย env STOCKFISH_PATH
const DEFAULT_PATH = path.join(
  __dirname,
  'engine',
  process.platform === 'win32' ? 'stockfish.exe' : 'stockfish'
);

class StockfishEngine {
  constructor(enginePath = process.env.STOCKFISH_PATH || DEFAULT_PATH) {
    this.listeners = [];
    this.queue = Promise.resolve();
    this.buffer = '';

    this.proc = spawn(enginePath);
    this.proc.on('error', (err) => {
      console.error('เปิด Stockfish ไม่ได้ ตรวจสอบพาธ:', enginePath);
      console.error(err.message);
      process.exit(1);
    });

    this.proc.stdout.on('data', (data) => {
      this.buffer += data.toString();
      const lines = this.buffer.split('\n');
      this.buffer = lines.pop(); // เก็บบรรทัดที่ยังมาไม่ครบ
      for (let line of lines) {
        line = line.trim();
        if (line) [...this.listeners].forEach((fn) => fn(line));
      }
    });
  }

  send(cmd) {
    this.proc.stdin.write(cmd + '\n');
  }

  waitFor(predicate) {
    return new Promise((resolve) => {
      const fn = (line) => {
        if (predicate(line)) {
          this.listeners = this.listeners.filter((l) => l !== fn);
          resolve(line);
        }
      };
      this.listeners.push(fn);
    });
  }

  async init() {
    this.send('uci');
    await this.waitFor((l) => l === 'uciok');
    this.send('isready');
    await this.waitFor((l) => l === 'readyok');
  }

  // ต่อคิว: Stockfish ทำได้ทีละงาน
  enqueue(task) {
    const run = this.queue.then(task);
    this.queue = run.catch(() => {});
    return run;
  }

  getBestMove(fen, { skill = 10, movetime = 800 } = {}) {
    return this.enqueue(async () => {
      this.send(`setoption name Skill Level value ${skill}`);
      this.send(`position fen ${fen}`);
      this.send(`go movetime ${movetime}`);
      const line = await this.waitFor((l) => l.startsWith('bestmove'));
      return line.split(' ')[1]; // เช่น "e2e4"
    });
  }

  evaluate(fen, movetime = 500) {
    return this.enqueue(async () => {
      let last = null;
      const grab = (l) => {
        const m = l.match(/score (cp|mate) (-?\d+)/);
        if (m) last = { type: m[1], value: Number(m[2]) };
      };
      this.listeners.push(grab);
      this.send('setoption name Skill Level value 20');
      this.send(`position fen ${fen}`);
      this.send(`go movetime ${movetime}`);
      await this.waitFor((l) => l.startsWith('bestmove'));
      this.listeners = this.listeners.filter((l) => l !== grab);
      return last;
    });
  }

  quit() {
    this.send('quit');
  }
}

module.exports = StockfishEngine;
