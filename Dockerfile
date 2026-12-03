FROM node:20-slim

# ติดตั้ง Stockfish เวอร์ชัน Linux จากระบบ (จะอยู่ที่ /usr/games/stockfish)
RUN apt-get update \
 && apt-get install -y --no-install-recommends stockfish \
 && rm -rf /var/lib/apt/lists/*

# บอก engine.js ให้ใช้ตัวที่ติดตั้งนี้ (ไม่ต้องแก้โค้ดโปรเจค)
ENV STOCKFISH_PATH=/usr/games/stockfish
ENV NODE_ENV=production

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .

# server.js อ่านพอร์ตจากตัวแปร PORT ที่แพลตฟอร์มกำหนดให้เอง
EXPOSE 3000
CMD ["node", "server.js"]
