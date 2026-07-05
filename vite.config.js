import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import http from 'http'
import https from 'https'

// Custom Vite plugin to act as a CORS proxy for local development
const corsProxyPlugin = () => {
  return {
    name: 'cors-proxy',
    configureServer(server) {
      server.middlewares.use('/dev-proxy', (req, res, next) => {
        // Parse the target URL from the query string (e.g., /dev-proxy?url=https://...)
        const targetUrl = req.url.split('?url=')[1];
        if (!targetUrl) return next();
        
        const decodedUrl = decodeURIComponent(targetUrl);
        const client = decodedUrl.startsWith('https') ? https : http;
        
        client.get(decodedUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.5'
            }
        }, (proxyRes) => {
          res.setHeader('Access-Control-Allow-Origin', '*');
          // Forward the content type
          if (proxyRes.headers['content-type']) {
            res.setHeader('Content-Type', proxyRes.headers['content-type']);
          }
          proxyRes.pipe(res);
        }).on('error', (err) => {
          res.statusCode = 500;
          res.end('Proxy Error: ' + err.message);
        });
      });
    }
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), corsProxyPlugin()],
  base: './', // CRITICAL: Ensures assets work on Android filesystem
})
