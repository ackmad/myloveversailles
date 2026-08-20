const http = require('http');
const fs   = require('fs');
const path = require('path');
const url  = require('url');

const PORT      = 3333;
const MEDIA_DIR = path.join(__dirname, 'media');

// Supported extensions
const IMAGE_EXT = new Set(['.jpg','.jpeg','.png','.gif','.webp','.avif','.bmp']);
const VIDEO_EXT = new Set(['.mp4','.mov','.webm','.mkv','.avi','.m4v']);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css',
  '.js':   'application/javascript',
  '.json': 'application/json',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png':  'image/png',
  '.gif':  'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.bmp':  'image/bmp',
  '.mp4':  'video/mp4',
  '.mov':  'video/quicktime',
  '.webm': 'video/webm',
  '.mkv':  'video/x-matroska',
  '.m4v':  'video/mp4',
  '.avi':  'video/x-msvideo',
};

function getMediaFiles() {
  try {
    const files = fs.readdirSync(MEDIA_DIR);
    return files
      .filter(f => {
        const ext = path.extname(f).toLowerCase();
        return IMAGE_EXT.has(ext) || VIDEO_EXT.has(ext);
      })
      .map(f => {
        const ext  = path.extname(f).toLowerCase();
        const stat = fs.statSync(path.join(MEDIA_DIR, f));
        return {
          file:    f,
          type:    IMAGE_EXT.has(ext) ? 'photo' : 'video',
          size:    stat.size,
          mtime:   stat.mtime,
        };
      })
      .sort((a, b) => new Date(b.mtime) - new Date(a.mtime)); // newest first
  } catch (e) {
    return [];
  }
}

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname  = parsedUrl.pathname;

  // CORS for local dev
  res.setHeader('Access-Control-Allow-Origin', '*');

  // API: return list of media files as JSON
  if (pathname === '/api/files') {
    const files = getMediaFiles();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(files));
  }

  // Serve static files from gallery directory
  let filePath;
  if (pathname === '/' || pathname === '/index.html') {
    filePath = path.join(__dirname, 'index.html');
  } else if (pathname.startsWith('/media/')) {
    filePath = path.join(MEDIA_DIR, pathname.replace('/media/', ''));
  } else {
    filePath = path.join(__dirname, pathname);
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end('Not found');
    }

    // Support Range requests for video streaming
    if (VIDEO_EXT.has(ext) && req.headers.range) {
      const stat   = fs.statSync(filePath);
      const range  = req.headers.range;
      const parts  = range.replace(/bytes=/, '').split('-');
      const start  = parseInt(parts[0], 10);
      const end    = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
      const chunksize = end - start + 1;
      const fileStream = fs.createReadStream(filePath, { start, end });
      res.writeHead(206, {
        'Content-Range':  `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges':  'bytes',
        'Content-Length': chunksize,
        'Content-Type':   contentType,
      });
      return fileStream.pipe(res);
    }

    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log(`\n🌸 Gallery berjalan di: http://localhost:${PORT}`);
  console.log(`📁 Folder media: ${MEDIA_DIR}`);
  console.log(`\n✨ Masukkan foto/video ke folder 'media/' lalu refresh browser!\n`);
});
