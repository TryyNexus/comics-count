const https = require('https');
const http = require('http');
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');
const { db, DATA_DIR } = require('./db');

const COVERS_DIR = path.join(DATA_DIR || __dirname, 'uploads', 'covers');
if (!fs.existsSync(COVERS_DIR)) {
  fs.mkdirSync(COVERS_DIR, { recursive: true });
}

const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const MAX_HEADER_SIZE = 131072; // 128 KB (prevents UND_ERR_HEADERS_OVERFLOW on Magento/Panini)

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  euro: '€',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
  ndash: '–',
  mdash: '—',
  hellip: '…'
};

function decodeHtmlEntities(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&([a-zA-Z]+);/g, (full, name) => NAMED_ENTITIES[name.toLowerCase()] ?? full)
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeUrl(rawUrl, baseOrigin = '') {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  let u = rawUrl.trim();
  if (!u) return null;
  if (u.startsWith('//')) u = 'https:' + u;
  else if (u.startsWith('/') && baseOrigin) u = baseOrigin.replace(/\/$/, '') + u;
  return u;
}

function httpRequestText(url, options = {}) {
  const {
    headers: extraHeaders = {},
    timeout = 6500,
    maxRedirects = 5,
    cookies = []
  } = options;

  return new Promise((resolve) => {
    const visit = (currentUrl, currentCookies, redirectsLeft) => {
      try {
        const urlObj = new URL(currentUrl);
        if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
          return resolve({ ok: false, status: 400, data: '' });
        }
        const client = urlObj.protocol === 'https:' ? https : http;
        const reqHeaders = {
          'User-Agent': DEFAULT_UA,
          'Accept': 'text/html,application/json,application/xhtml+xml,*/*;q=0.8',
          'Accept-Language': 'it-IT,it;q=0.9,en;q=0.8',
          'Accept-Encoding': 'gzip, deflate, br',
          ...extraHeaders
        };
        if (currentCookies.length > 0) {
          reqHeaders['Cookie'] = currentCookies.join('; ');
        }

        const req = client.get(
          currentUrl,
          { headers: reqHeaders, maxHeaderSize: MAX_HEADER_SIZE, timeout },
          (res) => {
            const status = res.statusCode || 0;
            const setCookies = res.headers['set-cookie'] || [];
            const nextCookies = [...currentCookies];
            for (const sc of setCookies) {
              const kv = String(sc).split(';')[0].trim();
              if (kv && !nextCookies.includes(kv)) nextCookies.push(kv);
            }

            if (REDIRECT_STATUSES.has(status) && res.headers.location && redirectsLeft > 0) {
              res.resume();
              const nextUrl = new URL(res.headers.location, currentUrl).href;
              return visit(nextUrl, nextCookies, redirectsLeft - 1);
            }

            const chunks = [];
            res.on('data', (chunk) => chunks.push(chunk));
            res.on('end', () => {
              const rawBuf = Buffer.concat(chunks);
              const enc = String(res.headers['content-encoding'] || '').toLowerCase();
              const finish = (buf) => {
                resolve({
                  ok: status >= 200 && status < 300,
                  status,
                  url: currentUrl,
                  contentType: String(res.headers['content-type'] || ''),
                  data: buf.toString('utf8')
                });
              };

              try {
                if (enc.includes('gzip')) {
                  zlib.gunzip(rawBuf, (err, out) => finish(err ? rawBuf : out));
                } else if (enc.includes('deflate')) {
                  zlib.inflate(rawBuf, (err, out) => finish(err ? rawBuf : out));
                } else if (enc.includes('br') && typeof zlib.brotliDecompress === 'function') {
                  zlib.brotliDecompress(rawBuf, (err, out) => finish(err ? rawBuf : out));
                } else {
                  finish(rawBuf);
                }
              } catch {
                finish(rawBuf);
              }
            });
            res.on('error', () => resolve({ ok: false, status: 0, data: '' }));
          }
        );

        req.on('error', (err) => resolve({ ok: false, status: 0, error: err.message, data: '' }));
        req.on('timeout', () => {
          req.destroy();
          resolve({ ok: false, status: 0, error: 'Timeout', data: '' });
        });
      } catch (err) {
        resolve({ ok: false, status: 0, error: err.message, data: '' });
      }
    };

    visit(url, cookies, maxRedirects);
  });
}

async function httpRequestJson(url, options = {}) {
  const res = await httpRequestText(url, {
    ...options,
    headers: {
      'Accept': 'application/json, text/plain, */*',
      ...(options.headers || {})
    }
  });
  if (!res.ok || !res.data) return null;
  try {
    return JSON.parse(res.data);
  } catch {
    return null;
  }
}

/**
 * Splits a user query into series name, optional issue/volume number, optional variant suffix,
 * short series+issue query, and combined query.
 * Handles both trailing numbers ("Gachiakuta 18") and mid-string issues with variant suffixes
 * ("DAREDEVIL #7 FLAVIANO 2-PART CONNECTING VARIANT").
 */
function parseTitleAndIssue(rawTitle, rawIssue = '') {
  const titleTrim = String(rawTitle || '').trim();
  const issueTrim = String(rawIssue || '').replace(/^#/, '').trim();

  if (issueTrim) {
    const cleanIssue = String(parseInt(issueTrim, 10) || issueTrim);
    return {
      seriesQuery: titleTrim,
      issueNum: cleanIssue,
      variantQuery: '',
      shortQuery: `${titleTrim} ${cleanIssue}`.trim(),
      combinedQuery: `${titleTrim} ${cleanIssue}`.trim()
    };
  }

  // 1. Mid-string explicit issue marker: e.g. "DAREDEVIL #7 FLAVIANO 2-PART CONNECTING VARIANT"
  const midMarkerMatch = titleTrim.match(/^(.+?)\s+(?:#|n\.?\s*|vol\.?\s*|volume\s*)0*(\d{1,4})\b(.*)$/i);
  if (midMarkerMatch && midMarkerMatch[1].trim().length >= 2) {
    const s = midMarkerMatch[1].trim();
    const num = midMarkerMatch[2];
    const rest = midMarkerMatch[3].replace(/^[\s:,-]+/, '').trim();
    return {
      seriesQuery: s,
      issueNum: num,
      variantQuery: rest,
      shortQuery: `${s} ${num}`.trim(),
      combinedQuery: titleTrim
    };
  }

  // 2. Bare number followed by common variant/edition words
  const midBareMatch = titleTrim.match(
    /^(.+?)\s+0*(\d{1,4})\s+((?:cvr|cover|var|variant|incv|1:\d+|foil|blank|virgin|connecting|homage|sketch|facsimile|2nd|3rd|4th|second|third|printing|tp|hc|omnibus)\b.*)$/i
  );
  if (midBareMatch && midBareMatch[1].trim().length >= 2) {
    const s = midBareMatch[1].trim();
    const num = midBareMatch[2];
    const rest = midBareMatch[3].trim();
    return {
      seriesQuery: s,
      issueNum: num,
      variantQuery: rest,
      shortQuery: `${s} ${num}`.trim(),
      combinedQuery: titleTrim
    };
  }

  // 3. Trailing issue/vol number: e.g. "Gachiakuta 18", "Batman #1", "DanDaDan Vol. 1"
  const trailingMatch = titleTrim.match(/^(.+?)\s+(?:n\.?|vol\.?|volume|#)?\s*0*(\d{1,4})$/i);
  if (trailingMatch && trailingMatch[1].trim().length >= 2) {
    const s = trailingMatch[1].trim();
    const num = trailingMatch[2];
    return {
      seriesQuery: s,
      issueNum: num,
      variantQuery: '',
      shortQuery: `${s} ${num}`.trim(),
      combinedQuery: titleTrim
    };
  }

  return {
    seriesQuery: titleTrim,
    issueNum: '',
    variantQuery: '',
    shortQuery: titleTrim,
    combinedQuery: titleTrim
  };
}

async function runQueryCascade(tryQuery, queries = []) {
  const tried = new Set();
  for (const q of queries) {
    const clean = String(q || '').trim();
    const key = clean.toLowerCase();
    if (!clean || tried.has(key)) continue;
    tried.add(key);
    const res = await tryQuery(clean);
    if (Array.isArray(res) && res.length > 0) {
      return res;
    }
  }
  return [];
}

// -------------------------------------------------------------
// 1. HOVISTOCOSE SEARCH
// -------------------------------------------------------------

function extractCoreQuery(title) {
  const clean = title
    .replace(/\(MR\)/gi, '')
    .replace(/\(OF\s+\d+\)/gi, '')
    .replace(/#/g, ' ')
    .replace(/,/g, ' ')
    .replace(/:/g, ' ')
    .trim();

  const match = clean.match(/^([A-Za-z0-9\s'.-]+?)\s+(\d+)\b/);
  if (match) {
    return `${match[1].trim()} ${match[2]}`.replace(/\s+/g, ' ');
  }

  const tpMatch = clean.match(/^([A-Za-z0-9\s'.-]+?)\s+(?:TP|HC|VOL|VOLUME)\s+(\d+)/i);
  if (tpMatch) {
    return clean.split(/\s+VOL\b/i)[0].trim();
  }

  return clean.replace(/\s+/g, ' ').trim();
}

function scoreHvcMatch(resultTitle, originalTitle) {
  const rWords = resultTitle.toUpperCase().split(/[^A-Z0-9]+/);
  const oWords = originalTitle.toUpperCase().split(/[^A-Z0-9]+/);

  let score = 0;
  for (const w of oWords) {
    if (w.length >= 2 && rWords.includes(w)) {
      score += 2;
      if (['CVR', 'VAR', 'VARIANT', 'FOIL', 'BLANK', 'CARD', 'STOCK', 'PRINTING', 'FACSIMILE', 'EDITION'].includes(w)) {
        score += 4;
      }
    }
  }
  return score;
}

async function executeHvcQuery(cleanQ) {
  try {
    const url = `https://www.hovistocose.it/search/?q=${encodeURIComponent(cleanQ)}`;
    const res = await httpRequestText(url, {
      timeout: 5500,
      headers: {
        'Referer': 'https://www.hovistocose.it/'
      }
    });

    if (res.status === 403) {
      return { results: [], blocked: true };
    }
    if (!res.ok || !res.data || res.data.length < 500) {
      return { results: [], blocked: false };
    }
    const html = res.data;

    const imgMap = {};
    const scriptImgMatches = [...html.matchAll(/\$\('#imgModal-(\d+)'\)\.attr\('src',\s*'([^']+)'\)/gi)];
    scriptImgMatches.forEach((m) => {
      const idx = m[1];
      let imgUrl = m[2].split('#')[0];
      if (!imgUrl.includes('loading.gif') && !imgUrl.includes('nocover')) {
        imgUrl = normalizeUrl(imgUrl, 'https://www.hovistocose.it');
        if (imgUrl) {
          imgUrl = imgUrl.replace('imcdn.hovistocose.it//', 'imcdn.hovistocose.it/');
          imgMap[idx] = imgUrl;
        }
      }
    });

    const results = [];
    const modalBlocks = [
      ...html.matchAll(
        /<div id="myModal-(\d+)"[\s\S]*?<h3 id="myModalLabel">([\s\S]*?)<\/h3>[\s\S]*?<div class="modal-body">([\s\S]*?)<\/div>/gi
      )
    ];

    for (const m of modalBlocks) {
      const idx = m[1];
      const rawTitle = decodeHtmlEntities(m[2]);
      const body = m[3];

      const eanMatch = body.match(/(?:EAN|ISBN|UPC|codice)\s*([0-9A-Za-z]+)/i);
      const ean = eanMatch ? eanMatch[1].trim() : null;

      const pubMatch = body.match(/<a href="\/publisher\/[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
      const publisher = pubMatch ? decodeHtmlEntities(pubMatch[1]) : null;

      let hvcPrice = null;
      let coverPriceVal = null;
      const hvcPriceMatch = body.match(/Prezzo\s+HoVistoCose:\s*(?:EUR|€)?\s*([0-9]+[.,][0-9]{2})/i);
      if (hvcPriceMatch) {
        hvcPrice = parseFloat(hvcPriceMatch[1].replace(',', '.'));
      }
      const covPriceMatch = body.match(/Prezzo\s+di\s+copertina:\s*(?:EUR|€|USD|\$)?\s*([0-9]+[.,][0-9]{2})/i);
      if (covPriceMatch) {
        coverPriceVal = parseFloat(covPriceMatch[1].replace(',', '.'));
      }

      const coverUrl = imgMap[idx] || null;

      results.push({
        source: 'HoVistoCose',
        title: rawTitle,
        publisher: publisher || 'Panini / DC / Marvel',
        ean,
        isbn: ean,
        price: hvcPrice || coverPriceVal || null,
        coverPrice: coverPriceVal || hvcPrice || null,
        coverUrl,
        thumbnailUrl: coverUrl
      });
    }

    return { results, blocked: false };
  } catch {
    return { results: [], blocked: false };
  }
}

async function searchHoVistoCoseWithStatus(query) {
  try {
    if (!query || typeof query !== 'string') return { results: [], status: 'empty' };

    const cleanQ = query.replace(/[#,-]+/g, ' ').replace(/\s+/g, ' ').trim();
    let attempt = await executeHvcQuery(cleanQ);
    let results = attempt.results;
    let blocked = attempt.blocked;

    if (!blocked && results.length === 0) {
      const core = extractCoreQuery(query);
      if (core && core.toLowerCase() !== cleanQ.toLowerCase()) {
        attempt = await executeHvcQuery(core);
        results = attempt.results;
        blocked = blocked || attempt.blocked;
      }
    }

    if (!blocked && results.length === 0) {
      const words = cleanQ.split(' ');
      if (words.length > 3) {
        attempt = await executeHvcQuery(words.slice(0, 3).join(' '));
        results = attempt.results;
        blocked = blocked || attempt.blocked;
      }
    }

    if (results.length > 0) {
      results.sort((a, b) => scoreHvcMatch(b.title, query) - scoreHvcMatch(a.title, query));
      return { results, status: 'ok' };
    }

    return { results: [], status: blocked ? 'blocked' : 'empty' };
  } catch {
    return { results: [], status: 'empty' };
  }
}

async function searchHoVistoCose(query) {
  const { results } = await searchHoVistoCoseWithStatus(query);
  return results;
}

// -------------------------------------------------------------
// 2. OFFICIAL ITALIAN & COMIC PUBLISHERS
// -------------------------------------------------------------

function inferPaniniLinePublisher(title = '', url = '') {
  const hay = `${title} ${url}`.toLowerCase();
  if (
    /\b(batman|superman|wonder\s*woman|aquaman|green\s*lantern|justice\s*league|nightwing|joker|harley|flash|catwoman|titans|dc\s*comics|absolute\s+(batman|superman|wonder|flash|green|martian)|vertigo)\b/i.test(
      hay
    )
  ) {
    return 'DC';
  }
  if (
    /\b(spider-?man|x-?men|avengers|iron\s*man|daredevil|deadpool|wolverine|venom|thor|hulk|captain\s*america|fantastic\s*four|fantastici\s*4|marvel|punisher|moon\s*knight|ultimate\s+spider)\b/i.test(
      hay
    )
  ) {
    return 'Marvel';
  }
  if (/\bmanga\b|planet\s*manga|berserk|gachiakuta|chainsaw|jujutsu|naruto|bleach|one\s*piece|sakamoto|dandadan/i.test(hay)) {
    return 'Manga';
  }
  return 'Panini Comics';
}

async function searchPanini(combinedQ, seriesQ) {
  const tryQuery = async (q) => {
    const url = `https://www.panini.it/shp_ita_it/search/ajax/suggest/?q=${encodeURIComponent(q)}`;
    const data = await httpRequestJson(url, {
      timeout: 6500,
      headers: {
        'Referer': 'https://www.panini.it/shp_ita_it/',
        'X-Requested-With': 'XMLHttpRequest'
      }
    });
    if (!Array.isArray(data)) return [];

    return data
      .filter((item) => item && item.title && (item.type === 'product' || item.image || item.url))
      .slice(0, 6)
      .map((item) => {
        const title = decodeHtmlEntities(item.title);
        const rawImg = normalizeUrl(item.image, 'https://www.panini.it');
        const fullImg = rawImg ? rawImg.split('?')[0] : null;
        const priceHtml = String(item.price || '');

        const oldPriceMatch = priceHtml.match(/data-price-type="oldPrice"[\s\S]{0,160}?data-price-amount="([0-9.]+)"/i) ||
          priceHtml.match(/id="old-price-[^"]*"[^>]*data-price-amount="([0-9.]+)"/i);
        const finalPriceMatch = priceHtml.match(/data-price-type="finalPrice"[\s\S]{0,160}?data-price-amount="([0-9.]+)"/i) ||
          priceHtml.match(/data-price-amount="([0-9.]+)"/i);
        const textPriceMatch = priceHtml.match(/([0-9]+[.,][0-9]{2})\s*(?:&nbsp;|\s)*€/i);

        const finalPrice = finalPriceMatch
          ? parseFloat(finalPriceMatch[1])
          : (textPriceMatch ? parseFloat(textPriceMatch[1].replace(',', '.')) : null);
        const coverPrice = oldPriceMatch ? parseFloat(oldPriceMatch[1]) : finalPrice;

        return {
          source: 'Panini Comics',
          title,
          publisher: inferPaniniLinePublisher(title, item.url || ''),
          price: finalPrice,
          coverPrice: coverPrice || finalPrice,
          coverUrl: fullImg,
          thumbnailUrl: fullImg || rawImg
        };
      });
  };

  return runQueryCascade(tryQuery, [combinedQ, seriesQ]);
}

async function searchStarComics(combinedQ, seriesQ, shortQ = '') {
  const tryQuery = async (q) => {
    const url = `https://www.starcomics.com/ricerca-fumetti?q=${encodeURIComponent(q)}`;
    const res = await httpRequestText(url, {
      timeout: 7000,
      headers: { 'Referer': 'https://www.starcomics.com/' }
    });
    if (!res.ok || !res.data) return [];
    const html = res.data;

    const results = [];
    const parts = html.split(/class="card\s+fumetto-card[^"]*"/i).slice(1);
    for (const block of parts.slice(0, 6)) {
      const imgMatch = block.match(/<img[^>]+src="([^"]*\/files\/immagini\/fumetti-cover\/[^"]+)"/i);
      const titleMatch =
        block.match(/<h4[^>]*class="[^"]*card-title[^"]*"[^>]*>([\s\S]*?)<\/h4>/i) ||
        block.match(/<a[^>]+href="\/fumetto\/[^"]+"[^>]*title="([^"]+)"/i);
      const priceMatch = block.match(/(?:&euro;|€)\s*([0-9]+[.,][0-9]{2})/i);

      const title = titleMatch ? decodeHtmlEntities(titleMatch[1]) : '';
      if (!title) continue;

      const coverUrl = imgMatch ? normalizeUrl(imgMatch[1], 'https://www.starcomics.com') : null;
      const price = priceMatch ? parseFloat(priceMatch[1].replace(',', '.')) : null;

      results.push({
        source: 'Star Comics',
        title,
        publisher: 'Star Comics',
        price,
        coverPrice: price,
        coverUrl,
        thumbnailUrl: coverUrl
      });
    }
    return results;
  };

  return runQueryCascade(tryQuery, [combinedQ, shortQ, seriesQ]);
}

async function searchShopifyPublisher(baseUrl, sourceName, publisherName, combinedQ, seriesQ, shortQ = '') {
  const tryQuery = async (q) => {
    const url = `${baseUrl}/search/suggest.json?q=${encodeURIComponent(q)}&resources[type]=product&resources[limit]=6`;
    const data = await httpRequestJson(url, {
      timeout: 6500,
      headers: { 'Referer': `${baseUrl}/` }
    });
    const products = data?.resources?.results?.products;
    if (!Array.isArray(products)) return [];

    return products.slice(0, 6).map((p) => {
      const title = decodeHtmlEntities(p.title || '');
      const coverUrl = normalizeUrl(p.featured_image?.url || p.image || '', baseUrl);
      const priceNum = p.price !== undefined && p.price !== null ? parseFloat(String(p.price).replace(',', '.')) : null;
      const compareNum =
        p.compare_at_price_max && parseFloat(String(p.compare_at_price_max)) > 0
          ? parseFloat(String(p.compare_at_price_max))
          : priceNum;

      return {
        source: sourceName,
        title,
        publisher: publisherName,
        price: Number.isFinite(priceNum) ? priceNum : null,
        coverPrice: Number.isFinite(compareNum) ? compareNum : (Number.isFinite(priceNum) ? priceNum : null),
        coverUrl,
        thumbnailUrl: coverUrl
      };
    });
  };

  return runQueryCascade(tryQuery, [combinedQ, shortQ, seriesQ]);
}

function cleanUsComicTitle(rawTitle = '') {
  return decodeHtmlEntities(rawTitle)
    .replace(/\s*\((?:Release\s+Date:\s*)?\d{2}\/\d{2}\/\d{4}\)/gi, '')
    .replace(/\s+\[\s*signed[^\]]*\]/gi, '')
    .trim();
}

function extractUsBarcode(p) {
  const alt = String(p.featured_image?.alt || '');
  const img = String(p.featured_image?.url || p.image || '');
  const tags = Array.isArray(p.tags) ? p.tags.join(' ') : String(p.tags || '');
  const hay = `${alt} ${img} ${tags}`;
  const m17 = hay.match(/\b(\d{17})\b/);
  if (m17) return m17[1];
  const m13 = hay.match(/\b(\d{12,13})\b/);
  return m13 ? m13[1] : null;
}

async function searchUsPreviewsCatalog(combinedQ, shortQ, seriesQ) {
  const queryStore = async (baseUrl) => {
    const tryOne = async (q) => {
      const url = `${baseUrl}/search/suggest.json?q=${encodeURIComponent(q)}&resources[type]=product&resources[limit]=6`;
      const data = await httpRequestJson(url, {
        timeout: 6500,
        headers: { 'Referer': `${baseUrl}/` }
      });
      const products = data?.resources?.results?.products;
      if (!Array.isArray(products)) return [];

      const seriesTokens = seriesQ
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 2);

      const mapped = [];
      for (const p of products) {
        const title = cleanUsComicTitle(p.title || '');
        if (!title) continue;
        const tLower = title.toLowerCase();
        if (seriesTokens.length > 0 && !seriesTokens.every((tok) => tLower.includes(tok))) {
          continue;
        }
        const rawImg = normalizeUrl(p.featured_image?.url || p.image || '', baseUrl);
        const priceNum = p.price !== undefined && p.price !== null ? parseFloat(String(p.price)) : null;
        const barcode = extractUsBarcode(p);
        const vendor = String(p.vendor || '').trim();
        const inferredPub = vendor || inferPaniniLinePublisher(title, p.url || '');

        mapped.push({
          source: 'Catalogo USA / Variant',
          title,
          publisher: inferredPub,
          isbn: barcode,
          ean: barcode,
          price: Number.isFinite(priceNum) ? priceNum : null,
          coverPrice: Number.isFinite(priceNum) ? priceNum : null,
          coverUrl: rawImg,
          thumbnailUrl: rawImg
        });
      }
      return mapped;
    };

    return runQueryCascade(tryOne, [combinedQ, shortQ, seriesQ]);
  };

  const settled = await Promise.allSettled([
    queryStore('https://shop.thirdeyecomics.com'),
    queryStore('https://goldenapplecomics.com')
  ]);

  const out = [];
  for (const s of settled) {
    if (s.status === 'fulfilled' && Array.isArray(s.value)) {
      out.push(...s.value);
    }
  }
  return out;
}

async function searchMirageComics(combinedQ, seriesQ, shortQ = '') {
  const tryQuery = async (q) => {
    const url = `https://miragecomics.com/wp-json/wc/store/v1/products?search=${encodeURIComponent(q)}&per_page=6`;
    const data = await httpRequestJson(url, {
      timeout: 7000,
      headers: { 'Referer': 'https://miragecomics.com/' }
    });
    if (!Array.isArray(data)) return [];

    return data.slice(0, 6).map((p) => {
      const minor = Number.isInteger(p.prices?.currency_minor_unit) ? p.prices.currency_minor_unit : 2;
      const divisor = Math.pow(10, minor);
      const rawPrice = p.prices?.sale_price || p.prices?.price;
      const rawReg = p.prices?.regular_price || rawPrice;
      const price = rawPrice ? Number((Number(rawPrice) / divisor).toFixed(2)) : null;
      const coverPrice = rawReg ? Number((Number(rawReg) / divisor).toFixed(2)) : price;
      const coverUrl = normalizeUrl(p.images?.[0]?.src || '', 'https://miragecomics.com');
      const sku = p.sku && /^\d{10,13}$/.test(String(p.sku).trim()) ? String(p.sku).trim() : null;

      return {
        source: 'Mirage Comics',
        title: decodeHtmlEntities(p.name || ''),
        publisher: 'Mirage Comics',
        isbn: sku,
        ean: sku,
        price,
        coverPrice: coverPrice || price,
        coverUrl,
        thumbnailUrl: normalizeUrl(p.images?.[0]?.thumbnail || '', 'https://miragecomics.com') || coverUrl
      };
    });
  };

  return runQueryCascade(tryQuery, [combinedQ, shortQ, seriesQ]);
}

async function searchSaldapress(combinedQ, seriesQ, shortQ = '') {
  const tryQuery = async (q) => {
    const cleanSlug = q.replace(/\//g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleanSlug) return [];
    const url = `https://www.saldapress.com/ricerca/s/ptype_0/allpsearch_${encodeURIComponent(cleanSlug)}/model_AllTypeOfProducts/lingua_It/page_0/`;
    const res = await httpRequestText(url, {
      timeout: 7000,
      headers: { 'Referer': 'https://www.saldapress.com/' }
    });
    if (!res.ok || !res.data) return [];
    const html = res.data;

    const results = [];
    const blocks = [...html.matchAll(/<div class="entry-thumb">([\s\S]{0,1200}?)<\/div>/gi)];
    for (const m of blocks.slice(0, 6)) {
      const inner = m[1];
      const hrefMatch = inner.match(/href="([^"]+)"/i);
      const titleMatch = inner.match(/title="([^"]+)"/i) || inner.match(/alt="([^"]+)"/i);
      const imgMatch = inner.match(/data-loadimage="(\/imageserver\/[^"]+)"/i);
      if (!imgMatch || imgMatch[1].includes('brand_thumbnail') || imgMatch[1].includes('home_logo')) continue;

      const title = titleMatch ? decodeHtmlEntities(titleMatch[1]) : '';
      if (!title) continue;

      const coverUrl = normalizeUrl(imgMatch[1], 'https://www.saldapress.com');
      const isbnMatch = `${hrefMatch?.[1] || ''} ${imgMatch[1]}`.match(/(97[89]\d{10})/);
      const isbn = isbnMatch ? isbnMatch[1] : null;

      results.push({
        source: 'Saldapress',
        title,
        publisher: 'Saldapress',
        isbn,
        ean: isbn,
        coverUrl,
        thumbnailUrl: coverUrl
      });
    }
    return results;
  };

  return runQueryCascade(tryQuery, [combinedQ, shortQ, seriesQ]);
}

async function searchWordPressProducts(baseUrl, sourceName, publisherName, combinedQ, seriesQ, shortQ = '') {
  const tryQuery = async (q) => {
    const url = `${baseUrl}/wp-json/wp/v2/product?search=${encodeURIComponent(q)}&per_page=4&_embed=wp:featuredmedia`;
    const data = await httpRequestJson(url, {
      timeout: 6500,
      headers: { 'Referer': `${baseUrl}/` }
    });
    if (!Array.isArray(data)) return [];

    return data.slice(0, 4).map((p) => {
      const title = decodeHtmlEntities(p.title?.rendered || '');
      const coverUrl = normalizeUrl(p._embedded?.['wp:featuredmedia']?.[0]?.source_url || '', baseUrl);
      return {
        source: sourceName,
        title,
        publisher: publisherName,
        coverUrl,
        thumbnailUrl: coverUrl
      };
    });
  };

  return runQueryCascade(tryQuery, [combinedQ, shortQ, seriesQ]);
}

// -------------------------------------------------------------
// 3. MANGADEX, OPEN LIBRARY & GOOGLE BOOKS
// -------------------------------------------------------------

async function searchMangaDex(seriesQ, issueNum = '') {
  try {
    if (!seriesQ) return [];
    const searchUrl = `https://api.mangadex.org/manga?title=${encodeURIComponent(seriesQ)}&limit=3&includes[]=cover_art`;
    const res = await httpRequestJson(searchUrl, {
      timeout: 6500,
      headers: { 'User-Agent': 'ComicsCount/2.0 (https://comics-count.onrender.com)' }
    });
    if (!res?.data || !Array.isArray(res.data) || res.data.length === 0) return [];

    const results = [];
    for (const manga of res.data.slice(0, 2)) {
      const mangaId = manga.id;
      const titleObj = manga.attributes?.title || {};
      const title = titleObj.en || titleObj['ja-ro'] || Object.values(titleObj)[0] || seriesQ;

      // Prefer exact volume cover when issueNum is known
      let covers = [];
      if (issueNum) {
        const volRes = await httpRequestJson(
          `https://api.mangadex.org/cover?manga[]=${mangaId}&volumes[]=${encodeURIComponent(issueNum)}&limit=3`,
          { timeout: 5500, headers: { 'User-Agent': 'ComicsCount/2.0' } }
        );
        if (Array.isArray(volRes?.data) && volRes.data.length > 0) {
          covers = volRes.data;
        }
      }

      if (covers.length === 0) {
        const covRes = await httpRequestJson(
          `https://api.mangadex.org/cover?manga[]=${mangaId}&limit=3&order[volume]=desc`,
          { timeout: 5500, headers: { 'User-Agent': 'ComicsCount/2.0' } }
        );
        if (Array.isArray(covRes?.data) && covRes.data.length > 0) {
          covers = covRes.data;
        }
      }

      if (covers.length > 0) {
        for (const c of covers.slice(0, 2)) {
          const fileName = c.attributes?.fileName;
          if (!fileName) continue;
          const vol = c.attributes?.volume ? `Vol. ${c.attributes.volume}` : '';
          results.push({
            source: 'MangaDex',
            title: `${title} ${vol}`.trim(),
            publisher: 'Manga',
            coverUrl: `https://uploads.mangadex.org/covers/${mangaId}/${fileName}.512.jpg`,
            thumbnailUrl: `https://uploads.mangadex.org/covers/${mangaId}/${fileName}.256.jpg`
          });
        }
      } else {
        const relCover = (manga.relationships || []).find((r) => r.type === 'cover_art');
        const fileName = relCover?.attributes?.fileName;
        if (fileName) {
          results.push({
            source: 'MangaDex',
            title,
            publisher: 'Manga',
            coverUrl: `https://uploads.mangadex.org/covers/${mangaId}/${fileName}.512.jpg`,
            thumbnailUrl: `https://uploads.mangadex.org/covers/${mangaId}/${fileName}.256.jpg`
          });
        }
      }
    }
    return results;
  } catch {
    return [];
  }
}

async function searchOpenLibrary(query) {
  try {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=4`;
    const data = await httpRequestJson(url, { timeout: 5500 });
    if (!data?.docs || !Array.isArray(data.docs)) return [];

    return data.docs
      .filter((doc) => doc.title)
      .slice(0, 3)
      .map((doc) => {
        const isbns = doc.isbn || [];
        const isbn13 = isbns.find((code) => code.length === 13) || isbns[0] || null;
        const isbn10 = isbns.find((code) => code.length === 10) || null;
        const coverUrl = doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg` : null;

        return {
          source: 'Open Library',
          title: doc.title,
          publisher: (doc.publisher || [])[0] || 'Sconosciuto',
          author: (doc.author_name || [])[0] || null,
          year: doc.first_publish_year ? String(doc.first_publish_year) : null,
          isbn: isbn13 || isbn10,
          ean: isbn13,
          coverUrl,
          thumbnailUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null
        };
      });
  } catch {
    return [];
  }
}

async function searchGoogleBooks(query, apiKey = null) {
  try {
    let url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=3`;
    if (apiKey) url += `&key=${apiKey}`;

    const data = await httpRequestJson(url, { timeout: 5500 });
    if (!data?.items || !Array.isArray(data.items)) return [];

    return data.items.map((item) => {
      const info = item.volumeInfo || {};
      const ids = info.industryIdentifiers || [];
      const isbn13 = ids.find((id) => id.type === 'ISBN_13');
      const isbn10 = ids.find((id) => id.type === 'ISBN_10');
      const thumbs = info.imageLinks || {};
      let img = thumbs.thumbnail || thumbs.smallThumbnail || null;
      if (img && img.startsWith('http:')) img = img.replace('http:', 'https:');

      const saleInfo = item.saleInfo || {};
      const retailPrice = saleInfo.retailPrice || saleInfo.listPrice || null;
      const gbPrice = retailPrice && retailPrice.amount ? Number(retailPrice.amount) : null;

      return {
        source: 'Google Books',
        title: info.title,
        publisher: info.publisher || 'Panini / Altro',
        author: (info.authors || [])[0] || null,
        year: info.publishedDate ? info.publishedDate.slice(0, 4) : null,
        isbn: isbn13 ? isbn13.identifier : (isbn10 ? isbn10.identifier : null),
        ean: isbn13 ? isbn13.identifier : null,
        price: gbPrice,
        coverPrice: gbPrice,
        coverUrl: img,
        thumbnailUrl: img
      };
    });
  } catch {
    return [];
  }
}

// -------------------------------------------------------------
// 4. MASTER MULTI-PUBLISHER PARALLEL SEARCH & RANKING
// -------------------------------------------------------------

const OFFICIAL_COMIC_SOURCES = new Set([
  'HoVistoCose',
  'Panini Comics',
  'Star Comics',
  'J-Pop',
  'Edizioni BD',
  'Mirage Comics',
  'Saldapress',
  'Sergio Bonelli',
  'Bao Publishing',
  'Catalogo USA / Variant',
  'MangaDex'
]);

function scoreMetadataResult(item, seriesQuery, issueNum, selectedPublisher = '', variantQuery = '') {
  const titleStr = String(item.title || '').toLowerCase();
  const seriesTokens = seriesQuery
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);

  let matchedWords = 0;
  for (const tok of seriesTokens) {
    if (titleStr.includes(tok)) matchedWords++;
  }

  // Drop totally unrelated items when query has clear series keywords
  if (seriesTokens.length > 0 && matchedWords === 0) {
    return -100;
  }

  let score = matchedWords * 15;
  if (seriesTokens.length > 0 && matchedWords === seriesTokens.length) {
    score += 20;
  }

  if (issueNum) {
    const cleanIssue = String(parseInt(issueNum, 10) || issueNum);
    const issueRegex = new RegExp(`(?:^|[^0-9])0*${cleanIssue}(?:[^0-9]|$)`);
    if (issueRegex.test(titleStr)) {
      score += 40;
    } else if (/\b\d+\b/.test(titleStr)) {
      score -= 8;
    }
  }

  if (variantQuery) {
    const variantTokens = variantQuery
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2);
    for (const vt of variantTokens) {
      if (titleStr.includes(vt)) {
        score += 14;
      }
    }
  }

  if (item.coverUrl) score += 25;
  if (OFFICIAL_COMIC_SOURCES.has(item.source)) score += 18;
  if (item.source === 'HoVistoCose') score += 12;

  const sp = String(selectedPublisher || '').trim().toLowerCase();
  if (sp && sp !== 'altro' && sp !== 'tutti') {
    const ip = String(item.publisher || '').toLowerCase();
    const isrc = String(item.source || '').toLowerCase();
    if (ip.includes(sp) || isrc.includes(sp) || (sp === 'dc' && isrc === 'panini comics')) {
      score += 20;
    }
    if (
      item.source === 'MangaDex' &&
      /\b(dc|marvel|mirage|saldapress|bonelli)\b/i.test(sp)
    ) {
      score -= 25;
    }
  }

  return score;
}

async function searchMetadataDetailed(title, issue = '', publisher = '', sourceFilter = 'all') {
  const { seriesQuery, issueNum, variantQuery, shortQuery, combinedQuery } = parseTitleAndIssue(title, issue);
  if (!combinedQuery) return { results: [], hvcStatus: 'empty' };

  let gbKey = null;
  try {
    const row = db.prepare("SELECT value FROM settings WHERE key = 'google_books_key'").get();
    gbKey = row ? row.value : null;
  } catch {}

  const hvcPromise = searchHoVistoCoseWithStatus(combinedQuery);
  const otherTasks = [
    searchPanini(combinedQuery, seriesQuery, shortQuery),
    searchUsPreviewsCatalog(combinedQuery, shortQuery, seriesQuery),
    searchStarComics(combinedQuery, seriesQuery, shortQuery),
    searchShopifyPublisher('https://j-pop.it', 'J-Pop', 'J-Pop', combinedQuery, seriesQuery, shortQuery),
    searchShopifyPublisher('https://edizionibd.it', 'Edizioni BD', 'Edizioni BD', combinedQuery, seriesQuery, shortQuery),
    searchMirageComics(combinedQuery, seriesQuery, shortQuery),
    searchSaldapress(combinedQuery, seriesQuery, shortQuery),
    searchWordPressProducts('https://www.sergiobonelli.it', 'Sergio Bonelli', 'Sergio Bonelli', combinedQuery, seriesQuery, shortQuery),
    searchWordPressProducts('https://baopublishing.it', 'Bao Publishing', 'Bao Publishing', combinedQuery, seriesQuery, shortQuery),
    searchMangaDex(seriesQuery, issueNum),
    searchOpenLibrary(shortQuery || combinedQuery),
    searchGoogleBooks(shortQuery || combinedQuery, gbKey)
  ];

  const [hvcSettled, ...settled] = await Promise.allSettled([hvcPromise, ...otherTasks]);
  const hvcOut = hvcSettled.status === 'fulfilled' && hvcSettled.value
    ? hvcSettled.value
    : { results: [], status: 'empty' };

  let allResults = [...(hvcOut.results || [])];
  for (const s of settled) {
    if (s.status === 'fulfilled' && Array.isArray(s.value)) {
      allResults.push(...s.value);
    }
  }

  if (sourceFilter && sourceFilter !== 'all') {
    const fLower = String(sourceFilter).toLowerCase();
    allResults = allResults.filter((r) => String(r.source || '').toLowerCase() === fLower);
  }

  const scored = allResults
    .map((item) => ({
      item,
      score: scoreMetadataResult(item, seriesQuery, issueNum, publisher, variantQuery)
    }))
    .filter((entry) => entry.score > -50);

  scored.sort((a, b) => b.score - a.score);

  const unique = [];
  const seenKeys = new Set();
  const seenUrls = new Set();

  for (const { item } of scored) {
    if (!item.title) continue;
    const key = `${String(item.source || '').toLowerCase()}::${item.title.toLowerCase().trim()}`;
    const urlKey = item.coverUrl || '';
    if (!seenKeys.has(key) && (!urlKey || !seenUrls.has(urlKey))) {
      seenKeys.add(key);
      if (urlKey) seenUrls.add(urlKey);
      unique.push(item);
    }
  }

  return {
    results: unique.slice(0, 16),
    hvcStatus: hvcOut.status || 'empty'
  };
}

async function searchMetadata(title, issue = '', publisher = '', sourceFilter = 'all') {
  const { results } = await searchMetadataDetailed(title, issue, publisher, sourceFilter);
  return results;
}

// -------------------------------------------------------------
// 5. DOWNLOAD & CACHE COVER (WITH REDIRECTS, LARGE HEADERS & AUTO REFERER)
// -------------------------------------------------------------

function fetchRemoteImageStream(imageUrl, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    const requestUrl = (currentUrl, redirectsLeft) => {
      try {
        const urlObj = new URL(currentUrl);
        if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
          return reject(new Error('Unsupported URL protocol'));
        }
        const client = urlObj.protocol === 'https:' ? https : http;
        const headers = {
          'User-Agent': DEFAULT_UA,
          'Accept': 'image/jpeg,image/png,image/webp,image/*;q=0.8',
          'Referer': currentUrl.includes('hovistocose.it')
            ? 'https://www.hovistocose.it/'
            : `${urlObj.protocol}//${urlObj.host}/`
        };

        const req = client.get(
          currentUrl,
          { headers, maxHeaderSize: MAX_HEADER_SIZE, timeout: 12000 },
          (res) => {
            const status = res.statusCode || 0;
            if (REDIRECT_STATUSES.has(status) && res.headers.location && redirectsLeft > 0) {
              const nextUrl = new URL(res.headers.location, currentUrl).href;
              res.resume();
              requestUrl(nextUrl, redirectsLeft - 1);
              return;
            }

            if (status !== 200) {
              res.resume();
              const err = new Error(`Upstream HTTP ${status}`);
              err.statusCode = status;
              return reject(err);
            }

            const contentType = String(res.headers['content-type'] || '').toLowerCase();
            if (contentType.startsWith('text/html')) {
              res.resume();
              const err = new Error(`Upstream returned non-image content-type: ${contentType}`);
              err.statusCode = 502;
              return reject(err);
            }

            resolve(res);
          }
        );

        req.on('error', reject);
        req.on('timeout', () => {
          req.destroy(new Error('Request timeout'));
        });
      } catch (err) {
        reject(err);
      }
    };

    requestUrl(imageUrl, maxRedirects);
  });
}

async function downloadAndCacheCover(imageUrl, comicId = 'temp') {
  if (!imageUrl) return null;

  try {
    const urlObj = new URL(imageUrl);
    const ext = path.extname(urlObj.pathname).split('?')[0] || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext.toLowerCase()) ? ext.toLowerCase() : '.jpg';
    const fileName = `cover_${comicId}_${Date.now()}${safeExt}`;
    const targetPath = path.join(COVERS_DIR, fileName);

    const remoteRes = await fetchRemoteImageStream(imageUrl, 5);
    await new Promise((resolve, reject) => {
      const fileStream = fs.createWriteStream(targetPath);
      remoteRes.on('error', (err) => {
        fileStream.destroy();
        reject(err);
      });
      fileStream.on('error', reject);
      fileStream.on('finish', () => {
        fileStream.close();
        resolve();
      });
      remoteRes.pipe(fileStream);
    });

    const publicUrl = `/uploads/covers/${fileName}`;
    try {
      const { uploadCover } = require('./cloudSync');
      uploadCover(fileName, targetPath).catch(() => {});
    } catch {}
    return publicUrl;
  } catch {
    return null;
  }
}

module.exports = {
  searchMetadata,
  searchMetadataDetailed,
  searchHoVistoCose,
  downloadAndCacheCover,
  fetchRemoteImageStream,
  COVERS_DIR
};
