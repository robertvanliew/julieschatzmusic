// Link previews for Facebook, X, LinkedIn, WhatsApp and the rest: 1200 x 630 JPEGs
// with the whole picture in the middle and a soft, dark copy of it behind.
// One per video page and one per photo page. Run after adding a video or a photo:
//   node scripts/build-share-cards.js
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const { OWN, CLIPS } = require('./build-clip-pages.js');
const photos = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/photos.json'), 'utf8'));
const at = (u) => path.join(ROOT, u.replace('https://julieschatzmusic.com', ''));
fs.mkdirSync(path.join(ROOT, 'assets/photos/share'), { recursive: true });
const jobs = OWN.concat(CLIPS).map((c) => [at(c.poster), at(c.share)])
  .concat((photos.photos || photos).map((p) => [at(p.image), path.join(ROOT, 'assets/photos/share', p.url.split('/').filter(Boolean).pop() + '-share.jpg')]));
for (const [from, to] of jobs) {
  // Tall pictures are trimmed to 4:5 from just below the top, where faces are.
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', from, '-filter_complex',
    "[0]split[a][b];[a]scale=1200:630:force_original_aspect_ratio=increase,crop=1200:630,gblur=sigma=34,eq=brightness=-0.16[bg];" +
    "[b]crop=iw:'min(ih,iw*1.25)':0:'(ih-oh)*0.3',scale=1200:630:force_original_aspect_ratio=decrease:flags=lanczos[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2",
    '-frames:v', '1', '-q:v', '3', '-map_metadata', '-1', to]);
}
console.log(jobs.length + ' share cards');
