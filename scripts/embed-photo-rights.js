#!/usr/bin/env node
/* Writes each archive photo's record into the image files themselves (IPTC fields in
 * XMP), so the credit, copyright, license, place and who is in the frame travel with
 * the file when it is saved, shared or indexed. Google Images reads Creator, Credit
 * Line, Copyright Notice, Web Statement of Rights and Licensor URL from these fields.
 *
 * Files are not re-encoded: JPEGs get an APP1 XMP segment, WebPs an 'XMP ' chunk,
 * PNGs an iTXt chunk. Every size of a photo is stamped (-480, -640, -1200, -full,
 * .jpg, .png). Facts come from assets/data/photos.json, so run
 * build-photo-archive.js first.
 *
 *   node scripts/embed-photo-rights.js           (writes)
 *   node scripts/embed-photo-rights.js --check   (lists what it would stamp)
 *
 * RULES: DJ DX is named by his artist name only. A photo by someone else is licensed
 * through them: The Met photos point to DJ DX's own licensing page.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://julieschatzmusic.com';
const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/photos.json'), 'utf8'));
const check = process.argv.includes('--check');

// Where each photo was taken, as IPTC Location Shown fields.
const LOCATIONS = [
  [/Engelhard Court/, { sub: 'Charles Engelhard Court, The Metropolitan Museum of Art', city: 'New York', state: 'New York', wd: 'https://www.wikidata.org/wiki/Q160236' }],
  [/Sag Harbor Yacht Club/, { sub: 'Sag Harbor Yacht Club', city: 'Sag Harbor', state: 'New York', wd: 'https://www.wikidata.org/wiki/Q3087814' }],
  [/Il Villaggio/, { sub: 'Il Villaggio', city: 'Carlstadt', state: 'New Jersey', wd: 'https://www.wikidata.org/wiki/Q1043422' }],
  [/Candlewood Inn/, { sub: 'Candlewood Inn', city: 'Brookfield', state: 'Connecticut', wd: 'https://www.wikidata.org/wiki/Q225389' }],
  [/The Glasshouse/, { sub: 'The Glasshouse', city: 'New York', state: 'New York', wd: 'https://www.wikidata.org/wiki/Q60' }],
  [/^The Grand, Totowa/, { sub: 'The Grand', city: 'Totowa', state: 'New Jersey', wd: 'https://www.wikidata.org/wiki/Q1082888' }],
  [/^New York City$/, { city: 'New York', state: 'New York', wd: 'https://www.wikidata.org/wiki/Q60' }],
];
const locationOf = (place) => { if (!place) return null; for (const [re, l] of LOCATIONS) if (re.test(place)) return l; return null; };

const x = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function packet(p) {
  const byDJ = p.photographer === 'DJ DX';
  const credit = byDJ ? 'DJ DX / djdxmusic.com' : `${p.photographer} / julieschatzmusic.com`;
  const licensor = byDJ ? { name: 'DJ DX', url: 'https://djdxmusic.com/media-license#request' } : { name: 'Julie Schatz', url: `${SITE}/photo-licensing/#request` };
  const loc = locationOf(p.place);
  const people = p.people.length ? ['Julie Schatz'] : [];
  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:dc="http://purl.org/dc/elements/1.1/"
    xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/"
    xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/"
    xmlns:plus="http://ns.useplus.org/ldf/xmp/1.0/"
    xmlns:Iptc4xmpCore="http://iptc.org/std/Iptc4xmpCore/1.0/xmlns/"
    xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/">
   <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${x(p.title)}</rdf:li></rdf:Alt></dc:title>
   <dc:description><rdf:Alt><rdf:li xml:lang="x-default">${x(p.description)}</rdf:li></rdf:Alt></dc:description>
   <dc:creator><rdf:Seq><rdf:li>${x(p.photographer)}</rdf:li></rdf:Seq></dc:creator>
   <dc:rights><rdf:Alt><rdf:li xml:lang="x-default">${x(p.copyright)}</rdf:li></rdf:Alt></dc:rights>
   <photoshop:Credit>${x(credit)}</photoshop:Credit>
   <photoshop:Source>${x(p.url)}</photoshop:Source>${p.date ? `
   <photoshop:DateCreated>${x(p.date)}</photoshop:DateCreated>` : ''}${p.event ? `
   <photoshop:Headline>${x(p.event)}</photoshop:Headline>` : ''}
   <xmpRights:Marked>True</xmpRights:Marked>
   <xmpRights:WebStatement>${x(p.license)}</xmpRights:WebStatement>
   <xmpRights:UsageTerms><rdf:Alt><rdf:li xml:lang="x-default">All rights reserved. Licensing: ${x(p.license)}</rdf:li></rdf:Alt></xmpRights:UsageTerms>
   <plus:Licensor><rdf:Seq><rdf:li rdf:parseType="Resource"><plus:LicensorName>${x(licensor.name)}</plus:LicensorName><plus:LicensorURL>${x(licensor.url)}</plus:LicensorURL></rdf:li></rdf:Seq></plus:Licensor>
   <Iptc4xmpCore:CreatorContactInfo rdf:parseType="Resource"><Iptc4xmpCore:CiUrlWork>${byDJ ? 'https://djdxmusic.com/' : `${SITE}/`}</Iptc4xmpCore:CiUrlWork></Iptc4xmpCore:CreatorContactInfo>${people.length ? `
   <Iptc4xmpExt:PersonInImage><rdf:Bag>${people.map(n => `<rdf:li>${x(n)}</rdf:li>`).join('')}</rdf:Bag></Iptc4xmpExt:PersonInImage>
   <Iptc4xmpExt:PersonInImageWDetails><rdf:Bag><rdf:li rdf:parseType="Resource"><Iptc4xmpExt:PersonName><rdf:Alt><rdf:li xml:lang="x-default">Julie Schatz</rdf:li></rdf:Alt></Iptc4xmpExt:PersonName><Iptc4xmpExt:PersonId><rdf:Bag><rdf:li>${SITE}/#julie</rdf:li><rdf:li>https://isni.org/isni/0000000523977604</rdf:li><rdf:li>https://musicbrainz.org/artist/efbf3af5-4da0-418a-b788-8e24a7069147</rdf:li></rdf:Bag></Iptc4xmpExt:PersonId></rdf:li></rdf:Bag></Iptc4xmpExt:PersonInImageWDetails>` : ''}${loc ? `
   <Iptc4xmpExt:LocationShown><rdf:Bag><rdf:li rdf:parseType="Resource">${loc.sub ? `<Iptc4xmpExt:Sublocation>${x(loc.sub)}</Iptc4xmpExt:Sublocation>` : ''}${loc.city ? `<Iptc4xmpExt:City>${x(loc.city)}</Iptc4xmpExt:City>` : ''}${loc.state ? `<Iptc4xmpExt:ProvinceState>${x(loc.state)}</Iptc4xmpExt:ProvinceState>` : ''}<Iptc4xmpExt:CountryName>United States</Iptc4xmpExt:CountryName><Iptc4xmpExt:CountryCode>US</Iptc4xmpExt:CountryCode>${loc.wd ? `<Iptc4xmpExt:LocationId><rdf:Bag><rdf:li>${loc.wd}</rdf:li></rdf:Bag></Iptc4xmpExt:LocationId>` : ''}</rdf:li></rdf:Bag></Iptc4xmpExt:LocationShown>` : ''}
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

/* ── Containers ───────────────────────────────────────────── */
const XMP_NS = Buffer.from('http://ns.adobe.com/xap/1.0/\0');
function jpeg(buf, xmp) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('not a JPEG');
  const segs = []; let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) throw new Error('bad JPEG marker');
    const m = buf[i + 1];
    if (m === 0xda) { segs.push({ m, data: buf.subarray(i) }); break; }
    const len = buf.readUInt16BE(i + 2);
    segs.push({ m, data: buf.subarray(i, i + 2 + len) }); i += 2 + len;
  }
  const kept = segs.filter(s => !(s.m === 0xe1 && s.data.subarray(4, 4 + XMP_NS.length).equals(XMP_NS)));
  const body = Buffer.concat([XMP_NS, Buffer.from(xmp, 'utf8')]);
  if (body.length > 65533) throw new Error('XMP too large for one JPEG segment');
  const head = Buffer.from([0xff, 0xe1, 0, 0]); head.writeUInt16BE(body.length + 2, 2);
  const at = kept.findIndex(s => s.m !== 0xe0);
  kept.splice(at < 0 ? kept.length : at, 0, { m: 0xe1, data: Buffer.concat([head, body]) });
  return Buffer.concat([Buffer.from([0xff, 0xd8]), ...kept.map(s => s.data)]);
}
function webpSize(chunks) {
  const vp8 = chunks.find(c => c.id === 'VP8 ');
  if (vp8) { const d = vp8.data; if (d[3] !== 0x9d || d[4] !== 0x01 || d[5] !== 0x2a) throw new Error('bad VP8 header'); return { w: d.readUInt16LE(6) & 0x3fff, h: d.readUInt16LE(8) & 0x3fff, alpha: chunks.some(c => c.id === 'ALPH') }; }
  const vp8l = chunks.find(c => c.id === 'VP8L');
  if (vp8l) { const d = vp8l.data; if (d[0] !== 0x2f) throw new Error('bad VP8L header'); const b = d.readUInt32LE(1); return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1, alpha: !!((b >> 28) & 1) }; }
  throw new Error('no VP8 or VP8L chunk');
}
function webp(buf, xmp) {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') throw new Error('not a WebP');
  const chunks = [];
  for (let i = 12; i + 8 <= buf.length;) { const id = buf.toString('ascii', i, i + 4), size = buf.readUInt32LE(i + 4); chunks.push({ id, data: buf.subarray(i + 8, i + 8 + size) }); i += 8 + size + (size & 1); }
  let list = chunks.filter(c => c.id !== 'XMP ');
  let vp8x = list.find(c => c.id === 'VP8X');
  if (!vp8x) {
    const { w, h, alpha } = webpSize(list);
    const d = Buffer.alloc(10); d[0] = alpha ? 0x10 : 0; d.writeUIntLE(w - 1, 4, 3); d.writeUIntLE(h - 1, 7, 3);
    vp8x = { id: 'VP8X', data: d }; list = [vp8x, ...list];
  } else vp8x.data = Buffer.from(vp8x.data);
  vp8x.data[0] |= 0x04;
  list.push({ id: 'XMP ', data: Buffer.from(xmp, 'utf8') });
  const parts = list.map(c => { const h = Buffer.alloc(8); h.write(c.id, 0, 'ascii'); h.writeUInt32LE(c.data.length, 4); return Buffer.concat([h, c.data, c.data.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)]); });
  const payload = Buffer.concat([Buffer.from('WEBP'), ...parts]);
  const head = Buffer.alloc(8); head.write('RIFF', 0, 'ascii'); head.writeUInt32LE(payload.length, 4);
  return Buffer.concat([head, payload]);
}
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const XMP_KEY = 'XML:com.adobe.xmp';
function png(buf, xmp) {
  if (!buf.subarray(0, 8).equals(PNG_SIG)) throw new Error('not a PNG');
  const chunks = [];
  for (let i = 8; i < buf.length;) { const len = buf.readUInt32BE(i), type = buf.toString('ascii', i + 4, i + 8); chunks.push({ type, raw: buf.subarray(i, i + 12 + len), data: buf.subarray(i + 8, i + 8 + len) }); i += 12 + len; }
  const kept = chunks.filter(c => !(c.type === 'iTXt' && c.data.subarray(0, XMP_KEY.length + 1).equals(Buffer.from(XMP_KEY + '\0'))));
  const data = Buffer.concat([Buffer.from(XMP_KEY + '\0', 'latin1'), Buffer.from([0, 0, 0, 0]), Buffer.from(xmp, 'utf8')]);
  const td = Buffer.concat([Buffer.from('iTXt', 'ascii'), data]);
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0);
  const at = kept.findIndex(c => c.type === 'IDAT');
  kept.splice(at, 0, { raw: Buffer.concat([len, td, crc]) });
  return Buffer.concat([PNG_SIG, ...kept.map(c => c.raw)]);
}

/* ── Every size of every photo ────────────────────────────── */
function sizesOf(full) {
  const dir = path.join(ROOT, path.dirname(full));
  const stem = path.basename(full).replace(/(-full)?\.(webp|jpe?g|png)$/, '');
  return fs.readdirSync(dir).filter(n => {
    const m = n.match(/^(.*)\.(webp|jpe?g|png)$/);
    if (!m) return false;
    return m[1] === stem || (m[1].startsWith(stem + '-') && /^(\d+|full)$/.test(m[1].slice(stem.length + 1)));
  }).map(n => path.join(dir, n));
}

let stamped = 0;
const report = [];
for (const p of reg.photos) {
  const xmp = packet(p);
  const files = new Set();
  for (const u of [p.image, ...(p.alsoStoredAs || [])]) for (const f of sizesOf(u.replace(SITE, ''))) files.add(f);
  // Pictures stored twice: stamp the second copy too.
  for (const u of p.files || []) for (const f of sizesOf(u)) files.add(f);
  for (const f of files) {
    const rel = path.relative(ROOT, f).split(path.sep).join('/');
    report.push(`${rel}  ->  ${p.photographer}`);
    if (check) continue;
    const buf = fs.readFileSync(f);
    const ext = path.extname(f).toLowerCase();
    const out = ext === '.webp' ? webp(buf, xmp) : ext === '.png' ? png(buf, xmp) : jpeg(buf, xmp);
    fs.writeFileSync(f, out);
    stamped++;
  }
}
console.log(check ? report.join('\n') : `stamped ${stamped} files for ${reg.photos.length} photos`);
