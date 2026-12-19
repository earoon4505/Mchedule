import express from 'express';
import path from 'path';
import fs from 'fs';
import { registerNexonKeyRoutes } from './server/routes/nexonKeys';
import { registerNexonCharacterRoutes } from './server/routes/nexonCharacter';
import { registerPublicAndDbRoutes } from './server/routes/publicAndDb';

export type { ApiKeyRecord } from './server/storage';

const currentDirname = typeof __dirname !== 'undefined' ? __dirname : process.cwd();

const app = express();
const PORT = 3000;

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use(express.json({ limit: '10mb' }));
app.use(express.text({ type: ['text/*', 'application/json'], limit: '10mb' }));

// 1. NEXON API 키 관리 & 테스트 라우트
registerNexonKeyRoutes(app);

// 2. 이미지 프록시, 캐릭터 조회, 스탯, 계정 목록, 스케줄러 동기화 라우트
registerNexonCharacterRoutes(app);

// 3. 공개 조회 프록시 및 로컬 영구 저장소(DB) 라우트
registerPublicAndDbRoutes(app);

// 4. Vite Middleware (Dev) & Static Serving (Prod)
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch (e) {
      console.warn('Vite dev server not available, serving static files:', e);
      serveStaticFiles();
    }
  } else {
    serveStaticFiles();
  }

  function serveStaticFiles() {
    const candidates = [
      currentDirname,
      path.join(currentDirname, '../dist'),
      path.join(process.cwd(), 'dist'),
      path.join(process.cwd(), 'app.asar/dist'),
    ];
    const distPath = candidates.find((c) => fs.existsSync(path.join(c, 'index.html'))) || candidates[0];

    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      const indexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('MapleSchedule UI: index.html not found');
      }
    });
  }

  // Electron 데스크톱 실행 시 루프백(127.0.0.1)만 허용해 동일 네트워크의 타 기기 접근 차단
  const listenHost = process.env.MAPLE_USER_DATA_PATH ? '127.0.0.1' : '0.0.0.0';
  app.listen(PORT, listenHost, () => {
    console.log(`MapleStory Scheduler Server running on http://127.0.0.1:${PORT}`);
  });
}

startServer();
