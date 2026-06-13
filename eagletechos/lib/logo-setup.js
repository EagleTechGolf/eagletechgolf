/**
 * lib/logo-setup.js
 * Owns: downloading and caching the site logo to the local filesystem at startup.
 * Does NOT own: serving static files (handled by express.static in server.js).
 *
 * Render's filesystem is ephemeral — logo is re-downloaded after each deploy.
 * Source: Polsia R2 CDN (stable URL, Cloudflare-backed).
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const LOGO_URL = 'https://pub-629428d185ca4960a0a73c850d32294b.r2.dev/company_2448/images/939fa5d9-7560-42c9-b142-9c1c9d888709.png';
const LOGO_PATH = path.join(__dirname, '../public/images/logo.png');
const IMAGES_DIR = path.join(__dirname, '../public/images');

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(path.dirname(dest))) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
    }

    const file = fs.createWriteStream(dest);
    const protocol = url.startsWith('https') ? https : http;

    const request = protocol.get(url, (response) => {
      // Follow redirects
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        file.close();
        fs.unlink(dest, () => {});
        return downloadFile(response.headers.location, dest).then(resolve).catch(reject);
      }

      if (response.statusCode !== 200) {
        file.close();
        fs.unlink(dest, () => {});
        return reject(new Error(`Failed to download: HTTP ${response.statusCode}`));
      }

      response.pipe(file);
      file.on('finish', () => {
        file.close(() => resolve(dest));
      });
    });

    request.on('error', (err) => {
      file.close();
      fs.unlink(dest, () => {});
      reject(err);
    });

    request.setTimeout(15000, () => {
      request.destroy();
      reject(new Error('Download timeout'));
    });
  });
}

async function ensureLogo() {
  try {
    if (!fs.existsSync(IMAGES_DIR)) {
      fs.mkdirSync(IMAGES_DIR, { recursive: true });
    }

    if (fs.existsSync(LOGO_PATH) && fs.statSync(LOGO_PATH).size > 1000) {
      console.log('[logo-setup] Logo already present.');
      return;
    }

    console.log('[logo-setup] Downloading site logo...');
    await downloadFile(LOGO_URL, LOGO_PATH);
    const size = fs.statSync(LOGO_PATH).size;
    console.log(`[logo-setup] Logo downloaded (${size} bytes) → ${LOGO_PATH}`);
  } catch (err) {
    // Non-fatal — site still works, logo falls back to CSS text
    console.error('[logo-setup] Logo download failed (non-fatal):', err.message);
  }
}

module.exports = { ensureLogo };
