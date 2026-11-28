// Модуль поиска реальных треков и обложек (SoundCloud + Deezer MP3 + iTunes M4A)
const META_CACHE_KEY = "st_cozy_vinyl_meta_v3";

const trackMetaCache = new Map();
const inflightMetaMap = new Map();
let scBlockedUntil = 0;

try {
  const rawSaved = localStorage.getItem(META_CACHE_KEY);
  if (rawSaved) {
    const parsed = JSON.parse(rawSaved);
    if (parsed && typeof parsed === "object") {
      for (const [k, v] of Object.entries(parsed)) {
        if (v && typeof v === "object") trackMetaCache.set(k, v);
      }
    }
  }
} catch (e) {}

let metaPersistTimer = null;
export function schedulePersistMetaCache() {
  if (metaPersistTimer) clearTimeout(metaPersistTimer);
  metaPersistTimer = setTimeout(() => {
    try {
      const entries = Array.from(trackMetaCache.entries()).slice(-150);
      const obj = {};
      for (const [k, v] of entries) {
        const { mp3Url, mp3Exp, ...rest } = v || {};
        obj[k] = rest;
      }
      localStorage.setItem(META_CACHE_KEY, JSON.stringify(obj));
    } catch (e) {}
  }, 800);
}

export function getCachedTrackMeta(key) {
  return trackMetaCache.get(key);
}

export function setScCooldown(ms = 180000) {
  scBlockedUntil = ms > 0 ? Date.now() + ms : 0;
}

export function isScCoolingDown() {
  return Date.now() < scBlockedUntil;
}

function cleanField(str = "") {
  return String(str)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function makeFavKey(title = "", artist = "") {
  return `${String(title).trim().toLowerCase()}|${String(artist).trim().toLowerCase()}`;
}

function normMatch(str = "") {
  return String(str)
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, " ")
    .replace(/\b(feat\.?|ft\.?|prod\.?)\b.*$/gi, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isValidScTrackUrl(url = "") {
  try {
    const u = new URL(url, "https://soundcloud.com");
    if (!/^(www\.|m\.)?soundcloud\.com$/i.test(u.hostname)) return false;
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts.length !== 2) return false;
    const reserved1 = new Set(["search", "discover", "stream", "upload", "you", "pages", "settings", "pro", "go", "messages", "notifications", "charts"]);
    const reserved2 = new Set(["sets", "likes", "reposts", "tracks", "albums", "followers", "following", "popular-tracks", "spotlight", "comments"]);
    if (reserved1.has(parts[0].toLowerCase()) || reserved2.has(parts[1].toLowerCase())) return false;
    return true;
  } catch {
    return false;
  }
}

export function normalizeScTrackUrl(url = "") {
  try {
    const u = new URL(url, "https://soundcloud.com");
    u.hostname = "soundcloud.com";
    u.search = "";
    u.hash = "";
    return u.toString();
  } catch {
    return "";
  }
}

export function upgradeArtworkUrl(url = "") {
  if (!url) return "";
  return String(url)
    .replace(/100x100bb/gi, "300x300bb")
    .replace(/-large\.(jpg|jpeg|png)/i, "-t300x300.$1");
}

const UNWANTED_REMIX_RE = /\b(schranz|hardstyle|hardtekk|uptempo|frenchcore|bootleg|replikant|flip|mashup|megamix|8d|earrape|bass\s*boosted|nightcore|sped\s*up|karaoke|ringtone|instrumental\s*tribute|tribute\s*to)\b/i;

export function scoreTrackCandidate(candTitle = "", candArtist = "", targetTitle = "", targetArtist = "", extraAdjust = 0) {
  const ct = normMatch(candTitle);
  const ca = normMatch(candArtist);
  const tt = normMatch(targetTitle);
  const ta = normMatch(targetArtist);
  const rawCand = `${candTitle} ${candArtist}`;
  const rawTarget = `${targetTitle} ${targetArtist}`;

  if (!ct || !tt) return -100;
  let score = extraAdjust;

  if (ct === tt || ct === `${ta} ${tt}` || ct === `${tt} ${ta}`) {
    score += 55;
  } else if (ct.includes(tt) || (ct.length >= 4 && tt.includes(ct))) {
    score += 38;
  } else {
    const tWords = tt.split(" ").filter(w => w.length > 2);
    const matchedWords = tWords.filter(w => ct.includes(w));
    if (tWords.length > 0 && matchedWords.length >= Math.ceil(tWords.length * 0.6)) {
      score += 22;
    } else {
      score -= 25;
    }
  }

  if (ta) {
    if (ca === ta || ca.includes(ta) || (ta.includes(ca) && ca.length > 2)) {
      score += 36;
    } else if (ct.includes(ta)) {
      score += 26;
    } else {
      const aWords = ta.split(" ").filter(w => w.length > 2 && w !== "the");
      if (aWords.length > 0 && aWords.some(w => ca.includes(w) || ct.includes(w))) {
        score += 14;
      }
    }
  }

  if (UNWANTED_REMIX_RE.test(rawCand) && !UNWANTED_REMIX_RE.test(rawTarget)) {
    score -= 55;
  }
  if (/\b(remix|edit|cover)\b/i.test(rawCand) && !/\b(remix|edit|cover)\b/i.test(rawTarget)) {
    score -= 22;
  }

  return score;
}

export async function fetchWithTimeout(url, options = {}, timeoutMs = 5500) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(tid);
  }
}

async function searchSoundCloudTrack(title, artist) {
  const query = `${title} ${artist}`.trim();
  if (!query) return null;

  const targetUrl = `https://soundcloud.com/search/sounds?q=${encodeURIComponent(query)}`;
  const proxyUrl = `/proxy/${encodeURIComponent(targetUrl)}`;

  let html = "";
  try {
    const res = await fetchWithTimeout(proxyUrl, {
      method: "GET",
      headers: { Accept: "text/html,application/xhtml+xml,*/*;q=0.8" }
    }, 5500);
    if (!res.ok) return null;
    html = await res.text();
  } catch {
    return null;
  }

  if (!html || html.length < 200) return null;
  const candidates = [];

  const hydMatch = html.match(/window\.__sc_hydration\s*=\s*(\[[\s\S]*?\]);\s*<\/script>/);
  if (hydMatch) {
    try {
      const blocks = JSON.parse(hydMatch[1]);
      for (const b of blocks) {
        const items = Array.isArray(b?.data?.collection)
          ? b.data.collection
          : (Array.isArray(b?.data) ? b.data : []);
        for (const it of items) {
          if (!it || !it.permalink_url || !isValidScTrackUrl(it.permalink_url)) continue;
          let adjust = 0;
          if (it.policy === "BLOCK" || it.access === "blocked" || it.streamable === false) adjust -= 120;
          if (it.policy === "SNIP" || it.access === "preview") adjust -= 32;
          const dur = Number(it.full_duration || it.duration || 0);
          if (dur >= 55000 && dur <= 660000) adjust += 12;
          if (dur > 900000) adjust -= 35;

          candidates.push({
            scUrl: normalizeScTrackUrl(it.permalink_url),
            artworkUrl: upgradeArtworkUrl(it.artwork_url || it.user?.avatar_url || ""),
            policy: it.policy || "",
            score: scoreTrackCandidate(it.title || "", it.user?.username || "", title, artist, adjust)
          });
        }
      }
    } catch {}
  }

  const noscriptRe = /<h2[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/h2>/gi;
  let m;
  let rankIdx = 0;
  while ((m = noscriptRe.exec(html)) !== null) {
    const rawHref = m[1];
    const fullUrl = normalizeScTrackUrl(rawHref.startsWith("http") ? rawHref : `https://soundcloud.com${rawHref}`);
    if (!isValidScTrackUrl(fullUrl)) continue;
    if (candidates.some(c => c.scUrl === fullUrl)) continue;

    const linkTitle = cleanField(m[2]);
    const slugArtist = fullUrl.split("/")[3]?.replace(/[-_]+/g, " ") || "";
    const rankBonus = Math.max(0, 10 - rankIdx * 2);
    rankIdx++;

    candidates.push({
      scUrl: fullUrl,
      artworkUrl: "",
      policy: "",
      score: scoreTrackCandidate(linkTitle, slugArtist, title, artist, rankBonus)
    });
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  if (!best || best.score < 12 || best.policy === "BLOCK") return null;

  if (!best.artworkUrl) {
    try {
      const oeRes = await fetchWithTimeout(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(best.scUrl)}`, {}, 2200);
      if (oeRes.ok) {
        const oe = await oeRes.json();
        if (oe?.thumbnail_url) best.artworkUrl = upgradeArtworkUrl(oe.thumbnail_url);
      }
    } catch {}
  }

  return best;
}

let dzCbCounter = 0;
function jsonpDeezerQuery(query, timeoutMs = 4500) {
  return new Promise((resolve) => {
    if (!query) {
      resolve([]);
      return;
    }
    const cbName = `__stVinylDz_${Date.now()}_${++dzCbCounter}`;
    let done = false;
    const script = document.createElement("script");

    const finish = (items) => {
      if (done) return;
      done = true;
      clearTimeout(tid);
      try { delete window[cbName]; } catch { window[cbName] = undefined; }
      try { script.remove(); } catch (e) {}
      resolve(Array.isArray(items) ? items : []);
    };

    const tid = setTimeout(() => finish([]), timeoutMs);
    window[cbName] = (payload) => finish(payload?.data || []);
    script.onerror = () => finish([]);
    script.async = true;
    script.src = `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=6&output=jsonp&callback=${cbName}`;
    document.head.appendChild(script);
  });
}

async function searchDeezerTrack(title, artist) {
  const fullQuery = `${title} ${artist}`.trim();
  if (!fullQuery) return null;

  let items = await jsonpDeezerQuery(fullQuery, 4500);
  if (items.length === 0 && artist && title) {
    items = await jsonpDeezerQuery(String(title).trim(), 4000);
  }
  if (items.length === 0) return null;

  const scored = items
    .filter(r => r && r.preview)
    .map((r, idx) => ({
      mp3Url: r.preview,
      artworkUrl: r.album?.cover_medium || r.album?.cover_big || r.album?.cover || "",
      score: scoreTrackCandidate(r.title || "", r.artist?.name || "", title, artist, Math.max(0, 8 - idx * 2))
    }))
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0 || scored[0].score < 0) return null;
  return scored[0];
}

async function searchItunesTrack(title, artist) {
  const queries = [`${title} ${artist}`.trim()];
  if (artist && title) queries.push(String(title).trim());

  for (const query of queries) {
    if (!query) continue;
    try {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=6`;
      const res = await fetchWithTimeout(url, { method: "GET" }, 4500);
      if (!res.ok) continue;
      const data = await res.json();
      const results = Array.isArray(data?.results) ? data.results : [];
      if (results.length === 0) continue;

      const scored = results
        .filter(r => r && r.previewUrl)
        .map((r, idx) => ({
          previewUrl: r.previewUrl,
          artworkUrl: upgradeArtworkUrl(r.artworkUrl100 || r.artworkUrl60 || ""),
          score: scoreTrackCandidate(r.trackName || "", r.artistName || "", title, artist, Math.max(0, 8 - idx * 2))
        }))
        .sort((a, b) => b.score - a.score);

      if (scored.length > 0 && scored[0].score >= 0) {
        return scored[0];
      }
    } catch {}
  }
  return null;
}

export async function resolveTrackMetadata(title, artist, explicitScUrl = "", mode = "hybrid", artworkOnly = false, checkScSdk = null) {
  const key = makeFavKey(title, artist);
  const cached = trackMetaCache.get(key) || {};
  const cleanExplicit = explicitScUrl && isValidScTrackUrl(explicitScUrl) ? normalizeScTrackUrl(explicitScUrl) : "";
  if (cleanExplicit && !cached.scUrl) {
    cached.scUrl = cleanExplicit;
  }

  const hasFreshMp3 = Boolean(cached.mp3Url && cached.mp3Exp && Date.now() < cached.mp3Exp);
  const scCoolingDown = isScCoolingDown();
  const needSc = !artworkOnly && !scCoolingDown && (mode === "hybrid" || mode === "soundcloud") && !cached.scUrl && !cached.scChecked;
  const needDeezer = !artworkOnly && (mode === "hybrid" || mode === "itunes") && !hasFreshMp3;
  const needItunes = artworkOnly
    ? !cached.artworkUrl && !cached.itChecked
    : ((mode === "hybrid" || mode === "itunes") && !cached.previewUrl && !cached.itChecked) || (!cached.artworkUrl && !cached.itChecked);

  if (!needSc && !needDeezer && !needItunes) {
    if (cleanExplicit) {
      trackMetaCache.set(key, cached);
      schedulePersistMetaCache();
    }
    return cached;
  }

  const inflightKey = `${key}|${artworkOnly ? "art" : mode}`;
  if (inflightMetaMap.has(inflightKey)) {
    return inflightMetaMap.get(inflightKey);
  }

  const job = (async () => {
    let canQuerySc = needSc;
    if (canQuerySc && typeof checkScSdk === "function") {
      try {
        await checkScSdk();
      } catch {
        canQuerySc = false;
      }
    }

    const [scRes, dzRes, itRes] = await Promise.all([
      canQuerySc ? searchSoundCloudTrack(title, artist) : Promise.resolve(null),
      needDeezer ? searchDeezerTrack(title, artist) : Promise.resolve(null),
      needItunes ? searchItunesTrack(title, artist) : Promise.resolve(null)
    ]);

    const next = { ...(trackMetaCache.get(key) || {}), ...cached };
    if (canQuerySc) {\n      next.scChecked = true;
      if (scRes?.scUrl) next.scUrl = scRes.scUrl;
      if (scRes?.artworkUrl && !next.artworkUrl) next.artworkUrl = scRes.artworkUrl;
    }
    if (dzRes?.mp3Url) {
      next.mp3Url = dzRes.mp3Url;
      next.mp3Exp = Date.now() + 600000;
      if (dzRes.artworkUrl && !next.artworkUrl) next.artworkUrl = dzRes.artworkUrl;
    }
    if (needItunes && itRes) {
      next.itChecked = true;
      if (itRes.previewUrl) next.previewUrl = itRes.previewUrl;
      if (itRes.artworkUrl) next.artworkUrl = itRes.artworkUrl;
    }
    if (cleanExplicit && !next.artworkUrl && !isScCoolingDown()) {
      try {
        const oeRes = await fetchWithTimeout(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(cleanExplicit)}`, {}, 2200);
        if (oeRes.ok) {
          const oe = await oeRes.json();
          if (oe?.thumbnail_url) next.artworkUrl = upgradeArtworkUrl(oe.thumbnail_url);
        }
      } catch {}
    }

    trackMetaCache.set(key, next);
    schedulePersistMetaCache();
    return next;
  })();

  inflightMetaMap.set(inflightKey, job);
  try {
    return await job;
  } finally {
    inflightMetaMap.delete(inflightKey);
  }
}
