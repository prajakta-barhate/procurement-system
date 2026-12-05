import path from 'node:path';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';

const NO_CACHE = 'no-cache';
// Vite puts content-hashed files in /assets, so their URLs change whenever their content does.
const HASHED_ASSET_CACHE = 'public, max-age=31536000, immutable';

function isApiPath(urlPath: string): boolean {
  return urlPath === '/api' || urlPath.startsWith('/api/');
}

export function serveWebApp(app: Express, distDir: string): void {
  const root = path.resolve(distDir);

  app.use(
    express.static(root, {
      index: false,
      setHeaders: (res, filePath) => {
        const isHashedAsset = filePath.startsWith(path.join(root, 'assets'));
        res.setHeader('Cache-Control', isHashedAsset ? HASHED_ASSET_CACHE : NO_CACHE);
      },
    }),
  );

  // Client-side routes (e.g. /vendors/123) all load the single-page app.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' || isApiPath(req.path)) {
      next();
      return;
    }
    res.setHeader('Cache-Control', NO_CACHE);
    res.sendFile('index.html', { root });
  });
}
