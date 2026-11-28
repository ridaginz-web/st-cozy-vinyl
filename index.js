(() => {
  const EXT_NAME = "st-cozy-vinyl";
  const PROMPT_KEY = "cozy_vinyl_prompt";
  const META_CACHE_KEY = "st_cozy_vinyl_meta_v2";
  const DEFAULT_PROMPT = `At the very end of every response, include a soundtrack widget matching the current scene's mood using this exact format:\n[vinyl: Song Title | Artist | Emoji + Short Vibe | A short fitting lyric line or poetic description of the scene's atmosphere in Russian]`;

  const MUSIC_SOURCES = ["hybrid", "soundcloud", "itunes", "synth"];

  const defaultSettings = {
    pluginEnabled: true,
    enabled: false,
    autoWidget: true,
    sound: true,
    musicSource: "hybrid",
    ambientWithMusic: true,
    showArtwork: true,
    soundMode: "auto",
    quietVolume: 0.35,
    autoSpin: true,
    compactMode: false,
    cozyMascot: true,
    favorites: [],
    theme: "glass"
  };

  function cloneDefaultSettings() {
    return {
      ...defaultSettings,
      favorites: []
    };
  }

  let fallbackRuntimeSettings = cloneDefaultSettings();

  const SOUND_MODES = ["lofi", "rain", "storm", "fire", "fireflies"];
  const SOUND_NAMES = {
    lofi: "🎹 Lo-Fi и винил",
    rain: "🌧️ Шум дождя",
    storm: "⛈️ Дождь и гроза",
    fire: "🔥 Треск костра",
    fireflies: "✨ Светлячки"
  };

  const THEME_DRINKS = {
    latte: "☕",
    pink: "🌸",
    dark: "☕",
    matcha: "🍵",
    glass: "☕",
    noir: "🍷",
    neon: "🍸"
  };

  const THEME_CLASSES = [
    "st-vinyl-theme-pink",
    "st-vinyl-theme-dark",
    "st-vinyl-theme-matcha",
    "st-vinyl-theme-glass",
    "st-vinyl-theme-noir",
    "st-vinyl-theme-neon"
  ];

  // Коллекция атмосферных пластинок и звуков под разные вайбы сцены
  const MOOD_TRACKS = [
    {
      re: /гроз|гром|молн|ливен|шторм|буря|storm|thunder/i,
      vibe: "⛈️ Дождь и гроза",
      sound: "storm",
      tracks: [
        ["Riders on the Storm", "The Doors"],
        ["Sweater Weather", "The Neighbourhood"],
        ["snowfall", "Øneheart & reidenshi"],
        ["Way Down We Go", "KALEO"]
      ]
    },
    {
      re: /дожд|капл|окн|зонт|туч|пасмурн|сыро|rain|window/i,
      vibe: "🌧️ Шум дождя",
      sound: "rain",
      tracks: [
        ["Sweater Weather", "The Neighbourhood"],
        ["snowfall", "Øneheart & reidenshi"],
        ["Rainy Night in Soho", "The Pogues"],
        ["Stan", "Lofi Fruits Music"]
      ]
    },
    {
      re: /кост[её]р|камин|ог[оня]|плам|искр|угол|дров|чай|кофе|какао|кафе|кружк|плед|уют|таверн|дом|coffee|tea|warm|cozy|fire/i,
      vibe: "🔥 Треск костра",
      sound: "fire",
      tracks: [
        ["Coffee Breath", "Sofia Mills"],
        ["death bed (coffee for your head)", "Powfu & beabadoobee"],
        ["Sunday Morning", "Maroon 5"],
        ["Chamber of Reflection", "Mac DeMarco"]
      ]
    },
    {
      re: /ноч|лун|звезд|светляч|лес|сад|трав|темнот|полноч|спать|сон|кроват|тишин|night|moon|dark|sleep|forest/i,
      vibe: "✨ Светлячки",
      sound: "fireflies",
      tracks: [
        ["Apocalypse", "Cigarettes After Sex"],
        ["Space Song", "Beach House"],
        ["Midnight City", "M83"],
        ["After Dark", "Mr.Kitty"]
      ]
    },
    {
      re: /губ|объяти|нежн|сердц|люб|поцел|щек|румян|дыхани|коснул|ладон|тепл|палат|бинт|пластыр|утро|kiss|love|heart|touch/i,
      vibe: "🎹 Lo-Fi Нежность",
      sound: "lofi",
      tracks: [
        ["Sunsetz", "Cigarettes After Sex"],
        ["Medicine", "Daughter"],
        ["Mystery of Love", "Sufjan Stevens"],
        ["Je te laisserai des mots", "Patrick Watson"]
      ]
    },
    {
      re: /взгляд|опасн|кров|злост|крик|битв|меч|страх|рык|сжал|тен|холод|fight|blood|danger/i,
      vibe: "⛈️ Гроза и буря",
      sound: "storm",
      tracks: [
        ["505", "Arctic Monkeys"],
        ["Way Down We Go", "KALEO"],
        ["Do I Wanna Know?", "Arctic Monkeys"],
        ["The Hills", "The Weeknd"]
      ]
    },
    {
      re: /.*/,
      vibe: "🎹 Lo-Fi и винил",
      sound: "lofi",
      tracks: [
        ["Resonance", "HOME"],
        ["Sparks", "Coldplay"],
        ["cardigan", "Taylor Swift"],
        ["Softcore", "The Neighbourhood"]
      ]
    }
  ];

  function hashText(str) {
    let h = 2166136261;
    const len = str.length;
    const step = Math.max(1, Math.floor(len / 200));
    for (let i = 0; i < len; i += step) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
  }

  function extractQuote(text) {
    const clean = text.replace(/\[vinyl:[\s\S]*?\]/gi, "").replace(/\s+/g, " ").trim();
    const sentences = clean.split(/(?<=[.!?…])\s+/).filter(s => s.length >= 25 && s.length <= 130);
    if (sentences.length > 0) {
      return sentences[sentences.length - 1].replace(/^["«„]|["»“]$/g, "");
    }
    return clean.slice(0, 95) + (clean.length > 95 ? "…" : "");
  }

  function pickAutoTrack(text, shift = 0) {
    const group = MOOD_TRACKS.find(g => g.re.test(text)) || MOOD_TRACKS[MOOD_TRACKS.length - 1];
    const idx = (hashText(text) + shift) % group.tracks.length;
    const [title, artist] = group.tracks[idx];
    return {
      title,
      artist,
      vibe: group.vibe,
      sound: group.sound,
      lyric: extractQuote(text)
    };
  }

  function getSettings() {
    const ctx = window.SillyTavern?.getContext?.();
    if (!ctx || !ctx.extensionSettings) {
      return fallbackRuntimeSettings;
    }
    if (!ctx.extensionSettings[EXT_NAME]) {
      ctx.extensionSettings[EXT_NAME] = {
        ...cloneDefaultSettings(),
        ...fallbackRuntimeSettings,
        favorites: Array.isArray(fallbackRuntimeSettings.favorites)
          ? [...fallbackRuntimeSettings.favorites]
          : []
      };
    }
    const s = ctx.extensionSettings[EXT_NAME];
    if (s.quietVolume === undefined && typeof s.volume === "number") {
      s.quietVolume = s.volume;
    }
    const defaults = cloneDefaultSettings();
    for (const k of Object.keys(defaults)) {
      if (s[k] === undefined) s[k] = defaults[k];
    }
    if (!MUSIC_SOURCES.includes(s.musicSource)) {
      s.musicSource = "hybrid";
    }
    if (!Array.isArray(s.favorites) || s.favorites === defaultSettings.favorites) {
      s.favorites = Array.isArray(s.favorites) ? [...s.favorites] : [];
    }
    return s;
  }

  function saveSettings() {
    const ctx = window.SillyTavern?.getContext?.();
    ctx?.saveSettingsDebounced?.();
  }

  function makeFavKey(title = "", artist = "") {
    return `${String(title).trim().toLowerCase()}|${String(artist).trim().toLowerCase()}`;
  }

  function isTrackFavorited(title, artist) {
    const s = getSettings();
    const key = makeFavKey(title, artist);
    return s.favorites.some(f => makeFavKey(f.title, f.artist) === key);
  }

  function applyTheme() {
    const s = getSettings();
    document.body.classList.remove(...THEME_CLASSES);
    if (s.theme && s.theme !== "latte") {
      document.body.classList.add(`st-vinyl-theme-${s.theme}`);
    }
    document.body.classList.toggle("st-vinyl-hide-mascot", s.cozyMascot === false);
    document.body.classList.toggle("st-vinyl-hide-artwork", s.showArtwork === false);
    document.body.classList.toggle("st-vinyl-disabled", s.pluginEnabled === false);

    // Обновляем иконку напитка в чашке под выбранную тему
    const drinkIcon = THEME_DRINKS[s.theme] || "☕";
    document.querySelectorAll(".st-vinyl-cup-icon").forEach(el => {
      el.textContent = drinkIcon;
    });
  }

  function updatePrompt() {
    const ctx = window.SillyTavern?.getContext?.();
    if (!ctx?.setExtensionPrompt) return;
    const { enabled, pluginEnabled } = getSettings();
    ctx.setExtensionPrompt(PROMPT_KEY, pluginEnabled !== false && enabled ? DEFAULT_PROMPT : "", 1, 0);
  }

  function detectSoundMode(vibeText = "", extraText = "") {
    const v = String(vibeText).toLowerCase();
    if (/гроз|гром|молн|шторм|буря|storm|thunder|⛈|⚡/.test(v)) return "storm";
    if (/дожд|капл|ливень|пасмурн|туч|сыро|зонт|rain|🌧|☔/.test(v)) return "rain";
    if (/кост[её]р|камин|ог[оня]|плам|искр|угол|дров|чай|кофе|какао|fire|🔥|☕/.test(v)) return "fire";
    if (/светляч|ноч|лун|звезд|лес|сад|тишин|сон|спать|полноч|firefl|night|moon|✨|🌙|🌌/.test(v)) return "fireflies";
    if (/lo-?fi|винил|пластинк|нежност|палат|бинт|утро|vinyl|🎹|💿|🩹/.test(v)) return "lofi";

    const full = `${vibeText} ${extraText}`;
    const matched = MOOD_TRACKS.find(g => g.re.test(full));
    return matched ? matched.sound : "lofi";
  }

  function resolveCardSound(card) {
    const s = getSettings();
    if (!card) return s.soundMode && s.soundMode !== "auto" ? s.soundMode : "lofi";
    if (card.dataset.manualSound) {
      return card.dataset.manualSound;
    }
    if (s.soundMode && s.soundMode !== "auto" && SOUND_MODES.includes(s.soundMode)) {
      return s.soundMode;
    }
    const badgeText = card.querySelector(".st-vinyl-vibe")?.textContent || "";
    const fromBadge = detectSoundMode(badgeText);
    if (fromBadge !== "lofi" || /lo-?fi|винил|🎹/i.test(badgeText)) {
      card.dataset.sound = fromBadge;
      return fromBadge;
    }
    return card.dataset.sound || fromBadge || "lofi";
  }

  // ---------------------------------------------------------------------------
  // ☁️ Поиск реальных треков (SoundCloud + iTunes Preview) и кэш обложек
  // ---------------------------------------------------------------------------
  const trackMetaCache = new Map();
  const inflightMetaMap = new Map();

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
  function schedulePersistMetaCache() {
    if (metaPersistTimer) clearTimeout(metaPersistTimer);
    metaPersistTimer = setTimeout(() => {
      try {
        const entries = Array.from(trackMetaCache.entries()).slice(-150);
        const obj = {};
        for (const [k, v] of entries) obj[k] = v;
        localStorage.setItem(META_CACHE_KEY, JSON.stringify(obj));
      } catch (e) {}
    }, 800);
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

  function isValidScTrackUrl(url = "") {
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

  function normalizeScTrackUrl(url = "") {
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

  function upgradeArtworkUrl(url = "") {
    if (!url) return "";
    return String(url)
      .replace(/100x100bb/gi, "300x300bb")
      .replace(/-large\.(jpg|jpeg|png)/i, "-t300x300.$1");
  }

  const UNWANTED_REMIX_RE = /\b(schranz|hardstyle|hardtekk|uptempo|frenchcore|bootleg|replikant|flip|mashup|megamix|8d|earrape|bass\s*boosted|nightcore|sped\s*up|karaoke|ringtone|instrumental\s*tribute|tribute\s*to)\b/i;

  function scoreTrackCandidate(candTitle = "", candArtist = "", targetTitle = "", targetArtist = "", extraAdjust = 0) {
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
    } else if (ct.includes(tt)) {
      score += 38;
    } else {
      const tWords = tt.split(" ").filter(w => w.length > 2);
      const matchedWords = tWords.filter(w => ct.includes(w));
      if (tWords.length > 0 && matchedWords.length >= Math.ceil(tWords.length * 0.7)) {
        score += 22;
      } else {
        score -= 30;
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

  async function fetchWithTimeout(url, options = {}, timeoutMs = 5500) {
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
      }, 6000);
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

      const linkTitle = cleanTagField(m[2]);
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
        const oeRes = await fetchWithTimeout(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(best.scUrl)}`, {}, 2500);
        if (oeRes.ok) {
          const oe = await oeRes.json();
          if (oe?.thumbnail_url) best.artworkUrl = upgradeArtworkUrl(oe.thumbnail_url);
        }
      } catch {}
    }

    return best;
  }

  async function searchItunesTrack(title, artist) {
    const query = `${title} ${artist}`.trim();
    if (!query) return null;

    try {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=6`;
      const res = await fetchWithTimeout(url, { method: "GET" }, 5000);
      if (!res.ok) return null;
      const data = await res.json();
      const results = Array.isArray(data?.results) ? data.results : [];
      if (results.length === 0) return null;

      const scored = results
        .filter(r => r && r.previewUrl)
        .map((r, idx) => ({
          previewUrl: r.previewUrl,
          artworkUrl: upgradeArtworkUrl(r.artworkUrl100 || r.artworkUrl60 || ""),
          score: scoreTrackCandidate(r.trackName || "", r.artistName || "", title, artist, Math.max(0, 8 - idx * 2))
        }))
        .sort((a, b) => b.score - a.score);

      if (scored.length === 0 || scored[0].score < 5) return null;
      return scored[0];
    } catch {
      return null;
    }
  }

  function applyMetaToCardDom(card, meta) {
    if (!card || !meta) return;
    if (meta.scUrl) {
      card.dataset.scUrl = meta.scUrl;
      const linkBtn = card.querySelector(".st-vinyl-link-btn");
      if (linkBtn) {
        linkBtn.classList.add("has-sc");
        linkBtn.title = "Открыть этот трек на SoundCloud";
      }
    }
    if (meta.artworkUrl) {
      card.dataset.artwork = meta.artworkUrl;
      const artEl = card.querySelector(".st-vinyl-art");
      if (artEl) {
        const safeUrl = String(meta.artworkUrl).replace(/["'()\\]/g, "");
        artEl.style.backgroundImage = `url("${safeUrl}")`;
        card.classList.add("has-art");
      }
    }
  }

  function applyMetaAcrossDom(favKey, meta) {
    if (!meta) return;
    document.querySelectorAll(".st-vinyl-card").forEach((c) => {
      if (makeFavKey(c.dataset.title || "", c.dataset.artist || "") === favKey) {
        applyMetaToCardDom(c, meta);
      }
    });
  }

  async function resolveTrackMetadata(title, artist, explicitScUrl = "", mode = "hybrid", artworkOnly = false) {
    const key = makeFavKey(title, artist);
    const cached = trackMetaCache.get(key) || {};
    const cleanExplicit = explicitScUrl && isValidScTrackUrl(explicitScUrl) ? normalizeScTrackUrl(explicitScUrl) : "";
    if (cleanExplicit && !cached.scUrl) {
      cached.scUrl = cleanExplicit;
    }

    const scCoolingDown = Date.now() < scBlockedUntil;
    const needSc = !artworkOnly && !scCoolingDown && (mode === "hybrid" || mode === "soundcloud") && !cached.scUrl && !cached.scChecked;
    const needItunes = (artworkOnly
      ? !cached.artworkUrl && !cached.itChecked
      : ((mode === "hybrid" || mode === "itunes") && !cached.previewUrl && !cached.itChecked) || (!cached.artworkUrl && !cached.itChecked));

    if (!needSc && !needItunes) {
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
      // Сначала быстро проверяем доступность SDK SoundCloud (≤2.2с), чтобы без VPN не висеть на /proxy/
      let canQuerySc = needSc;
      if (canQuerySc) {
        try {
          await loadSoundCloudSdk();
        } catch {
          canQuerySc = false;
        }
      }

      const tasks = [
        canQuerySc ? searchSoundCloudTrack(title, artist) : Promise.resolve(null),
        needItunes ? searchItunesTrack(title, artist) : Promise.resolve(null)
      ];
      const [scRes, itRes] = await Promise.all(tasks);

      const next = { ...(trackMetaCache.get(key) || {}), ...cached };
      if (canQuerySc) {
        next.scChecked = true;
        if (scRes?.scUrl) next.scUrl = scRes.scUrl;
        if (scRes?.artworkUrl && !next.artworkUrl) next.artworkUrl = scRes.artworkUrl;
      }
      if (needItunes && itRes) {
        next.itChecked = true;
        if (itRes.previewUrl) next.previewUrl = itRes.previewUrl;
        if (itRes.artworkUrl) next.artworkUrl = itRes.artworkUrl;
      }
      if (cleanExplicit && !next.artworkUrl && Date.now() >= scBlockedUntil) {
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
      applyMetaAcrossDom(key, next);
      return next;
    })();

    inflightMetaMap.set(inflightKey, job);
    try {
      return await job;
    } finally {
      inflightMetaMap.delete(inflightKey);
    }
  }

  let artHydrateBusy = false;
  async function hydrateVisibleCardsArtwork() {
    if (artHydrateBusy) return;
    const s = getSettings();
    if (s.pluginEnabled === false || s.showArtwork === false || s.musicSource === "synth") return;

    const pendingCards = Array.from(document.querySelectorAll(".st-vinyl-card:not(.has-art)")).slice(-8);
    if (pendingCards.length === 0) return;

    artHydrateBusy = true;
    try {
      for (const card of pendingCards) {
        if (!card.isConnected) continue;
        const title = card.dataset.title || "";
        const artist = card.dataset.artist || "";
        if (!title) continue;
        const key = makeFavKey(title, artist);
        const cached = trackMetaCache.get(key);
        if (cached?.artworkUrl) {
          applyMetaToCardDom(card, cached);
          continue;
        }
        if (cached?.itChecked) continue;
        await resolveTrackMetadata(title, artist, card.dataset.scUrl || "", "itunes", true);
      }
    } finally {
      artHydrateBusy = false;
    }
  }

  function openSoundCloudLinkForCard(card) {
    const title = card?.dataset?.title || "";
    const artist = card?.dataset?.artist || "";
    const key = makeFavKey(title, artist);
    const cachedSc = card?.dataset?.scUrl || trackMetaCache.get(key)?.scUrl || "";
    const targetUrl = cachedSc && isValidScTrackUrl(cachedSc)
      ? cachedSc
      : `https://soundcloud.com/search/sounds?q=${encodeURIComponent(`${title} ${artist}`.trim())}`;
    try {
      window.open(targetUrl, "_blank", "noopener,noreferrer");
    } catch {
      const a = document.createElement("a");
      a.href = targetUrl;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.click();
    }
  }

  // ---------------------------------------------------------------------------
  // 🔊 Гибридный аудио-движок (SoundCloud Widget + Track Preview + Web Audio)
  // ---------------------------------------------------------------------------
  let audioCtx = null;
  let stopAmbientFn = null;
  let stopTrackFn = null;
  let currentMasterGain = null;
  let currentAmbientIsLayered = false;
  let activeAudioCard = null;
  let activeCardIdentity = null;
  let activeStatusText = "🔊 NOW PLAYING";
  let isTrackLoading = false;
  let playbackToken = 0;
  let iosUnlockAudioEl = null;
  let trackAudioEl = null;

  const SILENT_WAV_URI = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

  function ensureTrackAudioEl() {
    if (!trackAudioEl) {
      trackAudioEl = new Audio();
      trackAudioEl.setAttribute("playsinline", "true");
      trackAudioEl.setAttribute("webkit-playsinline", "true");
      trackAudioEl.preload = "auto";
    }
    return trackAudioEl;
  }

  function unlockAudioEngine() {
    try {
      if (navigator.audioSession && navigator.audioSession.type !== "playback") {
        navigator.audioSession.type = "playback";
      }
    } catch (e) {}

    try {
      if (!iosUnlockAudioEl) {
        iosUnlockAudioEl = new Audio(SILENT_WAV_URI);
        iosUnlockAudioEl.setAttribute("playsinline", "true");
        iosUnlockAudioEl.volume = 0.01;
      }
      const p = iosUnlockAudioEl.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (e) {}

    try {
      const el = ensureTrackAudioEl();
      if (!el.src) {
        el.src = SILENT_WAV_URI;
        el.volume = 0.01;
        const tp = el.play();
        if (tp && typeof tp.then === "function") {
          tp.then(() => {
            if (el.src === SILENT_WAV_URI) el.pause();
          }).catch(() => {});
        }
      }
    } catch (e) {}

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;

    if (!audioCtx || audioCtx.state === "closed") {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended" || audioCtx.state === "interrupted") {
      try { audioCtx.resume(); } catch (e) {}
    }

    try {
      const buf = audioCtx.createBuffer(1, 1, 22050);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(audioCtx.destination);
      src.onended = () => { try { src.disconnect(); } catch (e) {} };
      src.start(0);
    } catch (e) {}

    return audioCtx;
  }

  function getVolume01() {
    const s = getSettings();
    const raw = typeof s.quietVolume === "number" ? s.quietVolume : 0.35;
    return Math.max(0.05, Math.min(1, raw));
  }

  function getTrackGainValue() {
    return Math.min(1.35, getVolume01() * 1.15);
  }

  function getMasterVolume(layeredUnderMusic = false) {
    const v = getVolume01();
    return layeredUnderMusic ? v * 0.20 : v * 1.42;
  }

  // 🐾 Мягкое мурчание котика при поглаживании (клике по котику)
  function playCatPurr() {
    const s = getSettings();
    if (!s.sound) return;
    const ctx = unlockAudioEngine();
    if (!ctx) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.value = Math.min(0.65, getMasterVolume() * 0.75);
    master.connect(ctx.destination);

    // Бархатистое вибро-мурчание
    const carrier = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const purrFilter = ctx.createBiquadFilter();
    const purrGain = ctx.createGain();

    carrier.type = "triangle";
    carrier.frequency.setValueAtTime(52, now);
    carrier.frequency.linearRampToValueAtTime(64, now + 0.35);
    carrier.frequency.linearRampToValueAtTime(48, now + 0.85);

    lfo.type = "sine";
    lfo.frequency.value = 24;
    lfoGain.gain.value = 18;

    purrFilter.type = "lowpass";
    purrFilter.frequency.value = 220;

    purrGain.gain.setValueAtTime(0.001, now);
    purrGain.gain.linearRampToValueAtTime(0.24, now + 0.12);
    purrGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

    lfo.connect(lfoGain);
    lfoGain.connect(carrier.frequency);
    carrier.connect(purrFilter);
    purrFilter.connect(purrGain);
    purrGain.connect(master);

    carrier.start(now);
    lfo.start(now);
    carrier.stop(now + 0.92);
    lfo.stop(now + 0.92);

    // Нежный колокольчик-мяу поверх мурчания
    const meow = ctx.createOscillator();
    const meowGain = ctx.createGain();
    meow.type = "sine";
    meow.frequency.setValueAtTime(580, now + 0.08);
    meow.frequency.exponentialRampToValueAtTime(760, now + 0.22);
    meow.frequency.exponentialRampToValueAtTime(510, now + 0.55);
    meowGain.gain.setValueAtTime(0.001, now + 0.08);
    meowGain.gain.linearRampToValueAtTime(0.09, now + 0.16);
    meowGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.58);
    meow.connect(meowGain);
    meowGain.connect(master);
    meow.start(now + 0.08);
    meow.stop(now + 0.6);

    setTimeout(() => {
      try {
        carrier.disconnect();
        lfo.disconnect();
        lfoGain.disconnect();
        purrFilter.disconnect();
        purrGain.disconnect();
        meow.disconnect();
        meowGain.disconnect();
        master.disconnect();
      } catch (e) {}
    }, 980);
  }

  // 🎚️ Винтажный звук плавной остановки моторчика пластинки при паузе
  function playVinylSpinDown() {
    const s = getSettings();
    if (!s.sound || !audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(155, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.38);
      g.gain.setValueAtTime(0.12 * Math.min(1, getMasterVolume(false)), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.onended = () => {
        try { osc.disconnect(); g.disconnect(); } catch (e) {}
      };
      osc.start(now);
      osc.stop(now + 0.42);
    } catch (e) {}
  }

  function buildCardIdentity(card) {
    if (!card) return null;
    const mes = card.closest("#chat .mes");
    return {
      inChat: Boolean(mes),
      mesId: mes ? (mes.getAttribute("mesid") || "") : "",
      isPreview: Boolean(card.closest("#st_vinyl_preview")),
      isShelf: Boolean(card.closest("#st_vinyl_shelf_list")),
      favKey: makeFavKey(card.dataset.title || "", card.dataset.artist || "")
    };
  }

  function reconcileActiveAudioCard() {
    if (!activeAudioCard || activeAudioCard.isConnected) return;
    if (activeCardIdentity?.inChat && activeCardIdentity.mesId !== "") {
      const mes = document.querySelector(`#chat .mes[mesid="${CSS.escape(activeCardIdentity.mesId)}"]`);
      const replacement = mes?.querySelector(".st-vinyl-card");
      if (replacement && makeFavKey(replacement.dataset.title || "", replacement.dataset.artist || "") === activeCardIdentity.favKey) {
        activeAudioCard = replacement;
        return;
      }
    } else if (activeCardIdentity?.isShelf) {
      const shelfCards = Array.from(document.querySelectorAll("#st_vinyl_shelf_list .st-vinyl-card"));
      const match = shelfCards.find(c => makeFavKey(c.dataset.title || "", c.dataset.artist || "") === activeCardIdentity.favKey);
      if (match) {
        activeAudioCard = match;
        return;
      }
    }
    stopVinylSound(false);
  }

  function syncPowerControlsUi() {
    const s = getSettings();
    const isOff = s.pluginEnabled === false;

    const masterBtn = document.getElementById("st_vinyl_master_toggle");
    const masterLbl = document.getElementById("st_vinyl_master_label");
    if (masterBtn) {
      masterBtn.classList.toggle("is-off", isOff);
    }
    if (masterLbl) {
      masterLbl.textContent = isOff
        ? "Расширение выключено — нажмите, чтобы включить"
        : "Расширение включено (нажмите, чтобы выключить)";
    }

    const wandBtn = document.getElementById("st_vinyl_wand_toggle");
    const wandLbl = document.getElementById("st_vinyl_wand_label");
    const wandIcon = document.getElementById("st_vinyl_wand_icon");
    if (wandLbl) {
      wandLbl.textContent = isOff ? "Включить Cozy Vinyl" : "Выключить Cozy Vinyl";
    }
    if (wandIcon) {
      wandIcon.style.color = isOff ? "#ff5c74" : "#4ade80";
    }
    if (wandBtn) {
      wandBtn.classList.toggle("is-off", isOff);
    }
  }

  function syncCardVisualState() {
    const s = getSettings();
    const isOff = s.pluginEnabled === false;
    document.querySelectorAll(".st-vinyl-card").forEach((c) => {
      const label = c.querySelector(".st-vinyl-label");
      if (c === activeAudioCard) {
        c.classList.add("is-playing");
        c.classList.remove("is-stopping");
        c.classList.toggle("is-loading", isTrackLoading);
        c.classList.toggle("is-audio-on", !isTrackLoading);
        if (label) label.textContent = activeStatusText || "🔊 NOW PLAYING";
      } else {
        c.classList.remove("is-audio-on", "is-loading");
        if (label) {
          label.textContent = c.classList.contains("is-playing") ? "NOW PLAYING" : "PAUSED";
        }
      }

      const favBtn = c.querySelector(".st-vinyl-fav-btn");
      if (favBtn) {
        const fav = isTrackFavorited(c.dataset.title || "", c.dataset.artist || "");
        favBtn.classList.toggle("is-fav", fav);
        favBtn.textContent = fav ? "♥" : "♡";
      }

      const powerBtn = c.querySelector(".st-vinyl-power-btn");
      if (powerBtn) {
        powerBtn.classList.toggle("is-off", isOff);
        powerBtn.title = isOff ? "Включить расширение Cozy Vinyl" : "Выключить расширение Cozy Vinyl";
      }
    });

    syncPowerControlsUi();
  }

  let scWidget = null;
  let scSdkPromise = null;
  let scBlockedUntil = 0;
  let currentTrackGain = null;
  const decodedPreviewCache = new Map();

  function stopAmbientOnly() {
    if (stopAmbientFn) {
      stopAmbientFn();
      stopAmbientFn = null;
    }
    currentMasterGain = null;
    currentAmbientIsLayered = false;
  }

  function stopTrackOnly() {
    if (stopTrackFn) {
      stopTrackFn();
      stopTrackFn = null;
    }
    currentTrackGain = null;
  }

  function stopVinylSound(withSpinDown = false) {
    playbackToken++;
    const prevCard = activeAudioCard;
    isTrackLoading = false;
    stopTrackOnly();
    stopAmbientOnly();

    if (withSpinDown) {
      playVinylSpinDown();
      if (prevCard && prevCard.isConnected) {
        prevCard.classList.add("is-stopping");
        setTimeout(() => prevCard.classList.remove("is-stopping"), 420);
      }
    }

    activeAudioCard = null;
    activeCardIdentity = null;
    activeStatusText = "🔊 NOW PLAYING";
    syncCardVisualState();
  }

  function updateLiveVolumes() {
    const vol = getVolume01();
    if (currentMasterGain) {
      currentMasterGain.gain.value = getMasterVolume(currentAmbientIsLayered);
    }
    if (currentTrackGain) {
      currentTrackGain.gain.value = getTrackGainValue();
    }
    if (trackAudioEl && !trackAudioEl.paused && trackAudioEl.src !== SILENT_WAV_URI) {
      trackAudioEl.volume = Math.min(1, vol);
    }
    if (scWidget && typeof scWidget.setVolume === "function") {
      try { scWidget.setVolume(Math.round(vol * 100)); } catch (e) {}
    }
  }

  // Переиспользуемые буферы шума без утечки памяти и лагов главного потока
  const noiseBufferCache = new WeakMap();

  function getSharedNoiseBuffer(ctx, kind = "white") {
    let byKind = noiseBufferCache.get(ctx);
    if (!byKind) {
      byKind = new Map();
      noiseBufferCache.set(ctx, byKind);
    }
    if (byKind.has(kind)) return byKind.get(kind);

    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (kind === "rain") {
        lastOut = (lastOut + 0.12 * white) / 1.12;
        data[i] = lastOut;
      } else if (kind === "brown") {
        lastOut = (lastOut + 0.04 * white) / 1.04;
        data[i] = lastOut;
      } else if (kind === "air") {
        data[i] = white * 0.04;
      } else if (kind === "vinyl") {
        data[i] = white * (Math.random() > 0.992 ? 0.45 : 0.045);
      } else {
        data[i] = white;
      }
    }
    byKind.set(kind, buffer);
    return buffer;
  }

  function startAmbientSynth(mode = "lofi", { layeredUnderMusic = false, withNeedleDrop = true } = {}) {
    stopAmbientOnly();
    const s = getSettings();
    if (!s.sound) return;

    const ctx = unlockAudioEngine();
    if (!ctx) return;

    let active = true;
    const intervals = new Set();
    const timeouts = new Set();
    const loopSources = new Set();
    const oneShotSources = new Set();

    const addInterval = (fn, ms) => {
      const id = setInterval(fn, ms);
      intervals.add(id);
      return id;
    };
    const addTimeout = (fn, ms) => {
      const id = setTimeout(() => {
        timeouts.delete(id);
        fn();
      }, ms);
      timeouts.add(id);
      return id;
    };

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 18;
    compressor.ratio.value = 3.5;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.2;
    compressor.connect(ctx.destination);

    const masterGain = ctx.createGain();
    masterGain.gain.value = getMasterVolume(layeredUnderMusic);
    masterGain.connect(compressor);
    currentMasterGain = masterGain;
    currentAmbientIsLayered = layeredUnderMusic;

    const createLoopingNoise = (kind) => {
      const src = ctx.createBufferSource();
      src.buffer = getSharedNoiseBuffer(ctx, kind);
      src.loop = true;
      loopSources.add(src);
      return src;
    };

    if (withNeedleDrop) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.045);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(g);
      g.connect(masterGain);
      osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch (e) {} };
      osc.start(now);
      osc.stop(now + 0.055);
    }

    if (mode === "rain" || mode === "storm") {
      const rainSrc = createLoopingNoise("rain");
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = mode === "storm" ? 760 : 920;
      filter.Q.value = 0.65;

      const gain = ctx.createGain();
      gain.gain.value = mode === "storm" ? 0.28 : 0.22;

      rainSrc.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      rainSrc.start();

      const playDrop = () => {
        if (!active) return;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        const freq = 680 + Math.random() * 620;
        const now = ctx.currentTime;
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.28, now + 0.045);
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(0.045, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 0.085);
        osc.connect(g);
        g.connect(masterGain);
        osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch (e) {} };
        osc.start(now);
        osc.stop(now + 0.09);
      };
      playDrop();
      addInterval(playDrop, 290);

      if (mode === "storm") {
        const playThunder = () => {
          if (!active) return;
          const thSrc = ctx.createBufferSource();
          thSrc.buffer = getSharedNoiseBuffer(ctx, "brown");
          thSrc.loop = true;
          oneShotSources.add(thSrc);

          const thFilter = ctx.createBiquadFilter();
          thFilter.type = "lowpass";
          thFilter.frequency.value = 185;
          const thGain = ctx.createGain();
          const now = ctx.currentTime;
          thGain.gain.setValueAtTime(0.001, now);
          thGain.gain.linearRampToValueAtTime(0.45, now + 0.35);
          thGain.gain.exponentialRampToValueAtTime(0.16, now + 1.4);
          thGain.gain.linearRampToValueAtTime(0.32, now + 1.9);
          thGain.gain.exponentialRampToValueAtTime(0.001, now + 4.1);
          thSrc.connect(thFilter);
          thFilter.connect(thGain);
          thGain.connect(masterGain);
          thSrc.onended = () => {
            oneShotSources.delete(thSrc);
            try { thSrc.disconnect(); thFilter.disconnect(); thGain.disconnect(); } catch (e) {}
          };
          thSrc.start(now);
          thSrc.stop(now + 4.2);
        };
        addTimeout(playThunder, 250);
        addInterval(playThunder, 6200);
      }
    } else if (mode === "fire") {
      const warmth = createLoopingNoise("brown");
      const lowFilter = ctx.createBiquadFilter();
      lowFilter.type = "lowpass";
      lowFilter.frequency.value = 190;
      const warmGain = ctx.createGain();
      warmGain.gain.value = 0.25;
      warmth.connect(lowFilter);
      lowFilter.connect(warmGain);
      warmGain.connect(masterGain);
      warmth.start();

      const crackleNoise = createLoopingNoise("white");
      crackleNoise.start();

      const triggerCracklePop = (freq, duration, peakGain, qVal = 2.0) => {
        if (!active) return;
        const now = ctx.currentTime;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = freq;
        bp.Q.value = qVal;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(peakGain, now + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0005, now + duration);

        crackleNoise.connect(bp);
        bp.connect(g);
        g.connect(masterGain);

        addTimeout(() => {
          try {
            crackleNoise.disconnect(bp);
            bp.disconnect();
            g.disconnect();
          } catch (e) {}
        }, Math.ceil(duration * 1000) + 40);
      };

      triggerCracklePop(1650, 0.024, 0.24, 2.2);

      addInterval(() => {
        if (!active) return;
        if (Math.random() < 0.78) {
          const freq = 1200 + Math.random() * 1900;
          const dur = 0.016 + Math.random() * 0.024;
          const peak = 0.16 + Math.random() * 0.18;
          triggerCracklePop(freq, dur, peak, 2.2);
        }
        if (Math.random() < 0.38) {
          addTimeout(() => {
            if (!active) return;
            triggerCracklePop(1700 + Math.random() * 1400, 0.014 + Math.random() * 0.016, 0.14 + Math.random() * 0.14, 2.5);
          }, 35 + Math.random() * 60);
        }
        if (Math.random() < 0.24) {
          triggerCracklePop(380 + Math.random() * 360, 0.04 + Math.random() * 0.03, 0.18 + Math.random() * 0.12, 1.4);
        }
      }, 155);
    } else if (mode === "fireflies") {
      const nightAir = createLoopingNoise("air");
      const airFilter = ctx.createBiquadFilter();
      airFilter.type = "bandpass";
      airFilter.frequency.value = 2400;
      airFilter.Q.value = 2.5;
      const airGain = ctx.createGain();
      airGain.gain.value = 0.08;
      nightAir.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(masterGain);
      nightAir.start();

      // Если поверх играет реальная песня — не мешаем ей синтезаторными нотами
      if (!layeredUnderMusic) {
        const chimeNotes = [329.63, 392.00, 493.88, 523.25, 659.25, 783.99, 987.77];
        const playChime = () => {
          if (!active) return;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.value = chimeNotes[Math.floor(Math.random() * chimeNotes.length)];
          const now = ctx.currentTime;
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.exponentialRampToValueAtTime(0.095, now + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.0005, now + 2.4);
          osc.connect(gain);
          gain.connect(masterGain);
          osc.onended = () => { try { osc.disconnect(); gain.disconnect(); } catch (e) {} };
          osc.start(now);
          osc.stop(now + 2.5);
        };
        playChime();
        addInterval(playChime, 1250);
      }
    } else {
      const vinylNoise = createLoopingNoise("vinyl");
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1150;
      filter.Q.value = 0.9;
      const noiseGain = ctx.createGain();
      noiseGain.gain.value = layeredUnderMusic ? 0.16 : 0.11;
      vinylNoise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(masterGain);
      vinylNoise.start();

      if (!layeredUnderMusic) {
        const chords = [
          [261.63, 329.63, 392.00, 493.88],
          [220.00, 261.63, 329.63, 392.00],
          [174.61, 220.00, 261.63, 349.23],
          [196.00, 246.94, 293.66, 392.00]
        ];
        let chordIdx = 0;
        const playChord = () => {
          if (!active) return;
          const chord = chords[chordIdx % chords.length];
          chordIdx++;
          const now = ctx.currentTime;
          chord.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = i % 2 === 0 ? "triangle" : "sine";
            osc.frequency.value = freq;
            const lp = ctx.createBiquadFilter();
            lp.type = "lowpass";
            lp.frequency.value = 920;
            const startAt = now + i * 0.09;
            gain.gain.setValueAtTime(0.001, startAt);
            gain.gain.exponentialRampToValueAtTime(0.095, startAt + 0.12);
            gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.35);
            osc.connect(lp);
            lp.connect(gain);
            gain.connect(masterGain);
            osc.onended = () => { try { osc.disconnect(); lp.disconnect(); gain.disconnect(); } catch (e) {} };
            osc.start(startAt);
            osc.stop(now + 2.45);
          });
        };
        playChord();
        addInterval(playChord, 2350);
      }
    }

    stopAmbientFn = () => {
      active = false;
      intervals.forEach(clearInterval);
      intervals.clear();
      timeouts.forEach(clearTimeout);
      timeouts.clear();
      loopSources.forEach((src) => {
        try { src.stop(); } catch (e) {}
        try { src.disconnect(); } catch (e) {}
      });
      loopSources.clear();
      oneShotSources.forEach((src) => {
        try { src.stop(); } catch (e) {}
        try { src.disconnect(); } catch (e) {}
      });
      oneShotSources.clear();
      try { masterGain.disconnect(); } catch (e) {}
      try { compressor.disconnect(); } catch (e) {}
    };
  }

  function loadSoundCloudSdk() {
    if (window.SC && window.SC.Widget) {
      return Promise.resolve(window.SC);
    }
    if (Date.now() < scBlockedUntil) {
      return Promise.reject(new Error("SC_COOLDOWN"));
    }
    if (scSdkPromise) return scSdkPromise;

    scSdkPromise = new Promise((resolve, reject) => {
      let settled = false;
      const script = document.createElement("script");
      script.src = "https://w.soundcloud.com/player/api.js";
      script.async = true;

      const fail = (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        scSdkPromise = null;
        scBlockedUntil = Date.now() + 180000;
        try { script.remove(); } catch (e) {}
        reject(new Error(code));
      };

      const timer = setTimeout(() => fail("SC_TIMEOUT"), 2200);

      script.onload = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (window.SC && window.SC.Widget) {
          resolve(window.SC);
        } else {
          scSdkPromise = null;
          scBlockedUntil = Date.now() + 180000;
          reject(new Error("SC_NO_GLOBAL"));
        }
      };

      script.onerror = () => fail("SC_LOAD_ERR");

      document.head.appendChild(script);
    });

    return scSdkPromise;
  }

  function ensureSoundCloudIframe(initialTrackUrl) {
    let host = document.getElementById("st_vinyl_sc_host");
    if (!host) {
      host = document.createElement("div");
      host.id = "st_vinyl_sc_host";
      host.style.cssText = "position:fixed;left:-9999px;bottom:0;width:220px;height:120px;opacity:0.001;pointer-events:none;z-index:-1;overflow:hidden;";
      document.body.appendChild(host);
    }
    let iframe = host.querySelector("iframe");
    let isFresh = false;
    if (!iframe) {
      isFresh = true;
      iframe = document.createElement("iframe");
      iframe.id = "st_vinyl_sc_iframe";
      iframe.width = "220";
      iframe.height = "120";
      iframe.setAttribute("allow", "autoplay; encrypted-media");
      iframe.setAttribute("frameborder", "no");
      iframe.setAttribute("scrolling", "no");
      iframe.src = `https://w.soundcloud.com/player/?url=${encodeURIComponent(initialTrackUrl)}&auto_play=true&buying=false&sharing=false&download=false&show_artwork=false&show_playcount=false&show_user=false&single_active=true`;
      host.appendChild(iframe);
    }
    return { iframe, isFresh };
  }

  async function playSoundCloudStream(scUrl, token, onFallback) {
    stopTrackOnly();
    let SC;
    try {
      SC = await loadSoundCloudSdk();
    } catch {
      return false;
    }
    if (token !== playbackToken) return true;

    return new Promise((resolve) => {
      let resolved = false;
      let started = false;
      const { iframe, isFresh } = ensureSoundCloudIframe(scUrl);
      const widget = scWidget || SC.Widget(iframe);
      scWidget = widget;

      const finishAttempt = (ok) => {
        if (resolved) return;
        resolved = true;
        clearTimeout(watchdog);
        resolve(ok);
      };

      const watchdog = setTimeout(() => {
        if (!started && token === playbackToken) {
          finishAttempt(false);
        }
      }, 6200);

      try {
        widget.unbind(SC.Widget.Events.PLAY);
        widget.unbind(SC.Widget.Events.PLAY_PROGRESS);
        widget.unbind(SC.Widget.Events.FINISH);
        widget.unbind(SC.Widget.Events.ERROR);
      } catch (e) {}

      const markPlaying = () => {
        if (token !== playbackToken || started) return;
        started = true;
        isTrackLoading = false;
        activeStatusText = "☁️ SOUNDCLOUD";
        try { widget.setVolume(Math.round(getVolume01() * 100)); } catch (e) {}
        syncCardVisualState();
        finishAttempt(true);
      };

      widget.bind(SC.Widget.Events.PLAY, markPlaying);
      widget.bind(SC.Widget.Events.PLAY_PROGRESS, (ev) => {
        if (ev && ev.currentPosition > 0) markPlaying();
      });
      widget.bind(SC.Widget.Events.FINISH, () => {
        if (token !== playbackToken) return;
        try {
          widget.seekTo(0);
          widget.play();
        } catch (e) {}
      });
      widget.bind(SC.Widget.Events.ERROR, () => {
        if (token !== playbackToken) return;
        if (!started) {
          finishAttempt(false);
        } else if (onFallback) {
          onFallback();
        }
      });

      stopTrackFn = () => {
        clearTimeout(watchdog);
        try {
          widget.unbind(SC.Widget.Events.PLAY);
          widget.unbind(SC.Widget.Events.PLAY_PROGRESS);
          widget.unbind(SC.Widget.Events.FINISH);
          widget.unbind(SC.Widget.Events.ERROR);
          widget.pause();
        } catch (e) {}
      };

      const onReadyToPlay = () => {
        if (token !== playbackToken) return;
        try {
          widget.setVolume(Math.round(getVolume01() * 100));
          widget.getCurrentSound((snd) => {
            if (token !== playbackToken) return;
            if (snd && (snd.policy === "BLOCK" || snd.streamable === false)) {
              finishAttempt(false);
              return;
            }
          });
          widget.play();
        } catch {
          finishAttempt(false);
        }
      };

      if (isFresh) {
        widget.bind(SC.Widget.Events.READY, function handleInitReady() {
          try { widget.unbind(SC.Widget.Events.READY); } catch (e) {}
          onReadyToPlay();
        });
      } else {
        widget.load(scUrl, {
          auto_play: true,
          buying: false,
          sharing: false,
          download: false,
          show_artwork: false,
          show_playcount: false,
          show_user: false,
          single_active: true,
          callback: onReadyToPlay
        });
      }
    });
  }

  async function playPreviewStream(previewUrl, token) {
    stopTrackOnly();
    if (!previewUrl) return false;

    const ctx = unlockAudioEngine();

    // 1. Нативное декодирование в Web Audio API: обходит Content-Type audio/x-m4p и истечение клик-жеста WebView
    if (ctx && typeof ctx.decodeAudioData === "function") {
      try {
        if (ctx.state === "suspended" || ctx.state === "interrupted") {
          try { await ctx.resume(); } catch (e) {}
        }

        let audioBuf = decodedPreviewCache.get(previewUrl);
        if (!audioBuf) {
          const res = await fetchWithTimeout(previewUrl, { method: "GET" }, 8000);
          if (!res.ok) throw new Error("PREVIEW_HTTP_" + res.status);
          const rawBuf = await res.arrayBuffer();
          if (token !== playbackToken) return true;
          audioBuf = await ctx.decodeAudioData(rawBuf.slice(0));
          if (decodedPreviewCache.size >= 6) {
            const oldestKey = decodedPreviewCache.keys().next().value;
            decodedPreviewCache.delete(oldestKey);
          }
          decodedPreviewCache.set(previewUrl, audioBuf);
        }

        if (token !== playbackToken) return true;

        const trackMaster = ctx.createGain();
        trackMaster.gain.value = getTrackGainValue();
        trackMaster.connect(ctx.destination);
        currentTrackGain = trackMaster;

        let active = true;
        const activeNodes = new Set();
        let nextLoopTimer = null;

        const scheduleIteration = (isFirst) => {
          if (!active || token !== playbackToken) return;
          const now = ctx.currentTime;
          const dur = audioBuf.duration;
          const fadeInDur = isFirst ? 0.45 : 1.15;
          const fadeOutDur = Math.min(1.25, dur * 0.2);

          const src = ctx.createBufferSource();
          src.buffer = audioBuf;
          const env = ctx.createGain();

          env.gain.setValueAtTime(0.001, now);
          env.gain.linearRampToValueAtTime(1.0, now + fadeInDur);
          if (dur > fadeInDur + fadeOutDur + 0.2) {
            env.gain.setValueAtTime(1.0, now + dur - fadeOutDur);
            env.gain.linearRampToValueAtTime(0.001, now + dur);
          }

          src.connect(env);
          env.connect(trackMaster);
          const pair = { src, env };
          activeNodes.add(pair);

          src.onended = () => {
            activeNodes.delete(pair);
            try { src.disconnect(); env.disconnect(); } catch (e) {}
          };

          src.start(now);

          const overlapMs = Math.max(800, Math.floor((dur - fadeOutDur * 0.85) * 1000));
          nextLoopTimer = setTimeout(() => scheduleIteration(false), overlapMs);
        };

        stopTrackFn = () => {
          active = false;
          if (nextLoopTimer) {
            clearTimeout(nextLoopTimer);
            nextLoopTimer = null;
          }
          activeNodes.forEach(({ src, env }) => {
            try { src.stop(); } catch (e) {}
            try { src.disconnect(); env.disconnect(); } catch (e) {}
          });
          activeNodes.clear();
          try { trackMaster.disconnect(); } catch (e) {}
          if (currentTrackGain === trackMaster) currentTrackGain = null;
        };

        scheduleIteration(true);
        isTrackLoading = false;
        activeStatusText = "🎵 NOW PLAYING";
        syncCardVisualState();
        return true;
      } catch (e) {
        stopTrackOnly();
      }
    }

    // 2. Резервный HTML5 <audio>, если Web Audio недоступен
    const el = ensureTrackAudioEl();
    const onEnded = () => {
      if (token !== playbackToken) return;
      try { el.currentTime = 0; void el.play(); } catch (e) {}
    };
    el.addEventListener("ended", onEnded);

    stopTrackFn = () => {
      el.removeEventListener("ended", onEnded);
      try { el.pause(); } catch (e) {}
    };

    try {
      el.src = previewUrl;
      el.currentTime = 0;
      el.volume = Math.min(1, getVolume01());
      await el.play();
      if (token !== playbackToken) {
        stopTrackOnly();
        return true;
      }
      isTrackLoading = false;
      activeStatusText = "🎵 NOW PLAYING";
      syncCardVisualState();
      return true;
    } catch {
      stopTrackOnly();
      return false;
    }
  }

  function updateCardAmbientLayer(nextMode, cardEl) {
    const s = getSettings();
    if (!s.sound) return;
    if (cardEl) cardEl.dataset.sound = nextMode;

    if (activeAudioCard === cardEl && stopTrackFn) {
      if (s.ambientWithMusic !== false) {
        startAmbientSynth(nextMode, { layeredUnderMusic: true, withNeedleDrop: false });
      } else {
        stopAmbientOnly();
      }
      syncCardVisualState();
      return;
    }

    startVinylSound(nextMode, cardEl);
  }

  async function startVinylSound(cardSoundMode = "lofi", cardEl = null) {
    stopVinylSound(false);
    const s = getSettings();
    if (!s.sound) return;

    const myToken = ++playbackToken;
    const mode = cardSoundMode || (s.soundMode && s.soundMode !== "auto" ? s.soundMode : "lofi");
    unlockAudioEngine();

    if (cardEl) {
      cardEl.dataset.sound = mode;
    }
    activeAudioCard = cardEl;
    activeCardIdentity = buildCardIdentity(cardEl);

    const musicSource = MUSIC_SOURCES.includes(s.musicSource) ? s.musicSource : "hybrid";
    const title = cardEl?.dataset?.title || "";
    const artist = cardEl?.dataset?.artist || "";
    const explicitScUrl = cardEl?.dataset?.scUrl || "";

    if (musicSource === "synth" || !title) {
      isTrackLoading = false;
      activeStatusText = "🔊 AMBIENT";
      startAmbientSynth(mode, { layeredUnderMusic: false, withNeedleDrop: true });
      syncCardVisualState();
      return;
    }

    isTrackLoading = true;
    activeStatusText = "⏳ LOADING...";
    if (s.ambientWithMusic !== false) {
      startAmbientSynth(mode, { layeredUnderMusic: true, withNeedleDrop: true });
    }
    syncCardVisualState();

    const activateSynthFallback = () => {
      if (myToken !== playbackToken) return;
      stopTrackOnly();
      isTrackLoading = false;
      activeStatusText = "🔊 AMBIENT";
      startAmbientSynth(mode, { layeredUnderMusic: false, withNeedleDrop: false });
      syncCardVisualState();
    };

    let meta = {};
    try {
      meta = await resolveTrackMetadata(title, artist, explicitScUrl, musicSource, false);
    } catch {}
    if (myToken !== playbackToken) return;

    if (cardEl && cardEl.isConnected) {
      applyMetaToCardDom(cardEl, meta);
    }

    const tryPreviewFallback = async () => {
      if (myToken !== playbackToken) return;
      let previewUrl = meta?.previewUrl || "";
      if (!previewUrl && musicSource === "hybrid") {
        const extra = await resolveTrackMetadata(title, artist, explicitScUrl, "itunes", false);
        if (myToken !== playbackToken) return;
        previewUrl = extra?.previewUrl || "";
      }
      if (previewUrl) {
        const ok = await playPreviewStream(previewUrl, myToken);
        if (ok) return;
      }
      activateSynthFallback();
    };

    if ((musicSource === "hybrid" || musicSource === "soundcloud") && meta?.scUrl) {
      const scOk = await playSoundCloudStream(meta.scUrl, myToken, () => {
        if (musicSource === "hybrid") {
          void tryPreviewFallback();
        } else {
          activateSynthFallback();
        }
      });
      if (myToken !== playbackToken) return;
      if (scOk) return;

      if (musicSource === "soundcloud") {
        if (window.toastr?.warning) {
          window.toastr.warning("SoundCloud недоступен (проверьте VPN или переключите источник на Авто-связку). Включён уютный винил 🎹");
        }
        activateSynthFallback();
        return;
      }
    } else if (musicSource === "soundcloud") {
      if (window.toastr?.info) {
        window.toastr.info("Трек на SoundCloud не найден или недоступен прокси ST — включён атмосферный звук 🎹");
      }
      activateSynthFallback();
      return;
    }

    await tryPreviewFallback();
  }

  function setPluginEnabled(nextState, notify = false) {
    const s = getSettings();
    s.pluginEnabled = Boolean(nextState);

    if (!s.pluginEnabled) {
      stopVinylSound(false);
      document.querySelectorAll("#chat .st-vinyl-auto-mount").forEach((el) => el.remove());
    }
    document.querySelectorAll("#chat .mes").forEach((m) => {
      delete m.dataset.vinylScanSig;
    });

    applyTheme();
    updatePrompt();
    syncCardVisualState();

    const ctx = window.SillyTavern?.getContext?.();
    ctx?.saveSettingsDebounced?.();

    if (s.pluginEnabled) {
      scanChat();
      if (notify && window.toastr?.success) {
        window.toastr.success("Плеер Cozy Vinyl снова включён 🎵");
      }
    } else if (notify && window.toastr?.info) {
      window.toastr.info("Плеер Cozy Vinyl выключен. Включить обратно можно в меню ✨ или в настройках расширения.");
    }
  }

  function escapeHtml(str = "") {
    return str.replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  function cleanTagField(str = "") {
    return String(str)
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, " ")
      .trim();
  }

  const VINYL_REGEX = /\[vinyl:\s*([^|\[\]\r\n]+?)\s*\|\s*([^|\[\]\r\n]+?)\s*\|\s*([^|\[\]\r\n]+?)(?:\s*\|\s*([^\[\]]+?))?\s*\]/gi;

  function splitLyricAndScUrl(fourthField = "") {
    if (!fourthField) return { lyric: "", scUrl: "" };
    const raw = String(fourthField).trim();
    const urlTail = raw.match(/^(.*?)\|\s*(https?:\/\/[^\s|\]]+)\s*$/i);
    if (urlTail) {
      return { lyric: urlTail[1].trim(), scUrl: urlTail[2].trim() };
    }
    if (/^https?:\/\/(www\.|m\.)?soundcloud\.com\//i.test(raw)) {
      return { lyric: "", scUrl: raw };
    }
    return { lyric: raw, scUrl: "" };
  }

  // SVG уютного котика, иконка SoundCloud ☁ и иконка питания ⏻
  const CAT_SVG = `<svg viewBox="0 0 32 20" aria-hidden="true"><path class="st-cat-tail" d="M6 15 C2 14, 1 9, 4 7"/><g class="st-cat-body"><ellipse cx="15" cy="14" rx="8.5" ry="5"/><circle cx="23" cy="11" r="4.2"/><polygon points="20,8 21.2,3.5 23.8,7.2"/><polygon points="23.5,7.2 26.2,3.8 26.8,8.5"/></g></svg><span class="st-cat-zzz">zZz</span><span class="st-cat-heart">♥</span>`;
  const POWER_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/></svg>`;
  const CLOUD_SVG = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 19H9a5 5 0 0 1-.4-9.98A6.5 6.5 0 0 1 21 10.5c0 .19-.01.38-.03.56A4 4 0 0 1 17.5 19Z"/></svg>`;

  function updateCardMarquee(card) {
    if (!card || !card.isConnected) return;
    [
      [".st-vinyl-title-wrap", ".st-vinyl-title"],
      [".st-vinyl-artist-wrap", ".st-vinyl-artist"]
    ].forEach(([wrapSel, textSel]) => {
      const wrap = card.querySelector(wrapSel);
      const textEl = card.querySelector(textSel);
      if (!wrap || !textEl) return;
      textEl.classList.remove("is-marquee");
      textEl.style.removeProperty("--st-marquee-shift");
      const wrapW = wrap.clientWidth;
      const textW = textEl.scrollWidth;
      if (wrapW > 20 && textW > wrapW + 4) {
        const shiftPx = Math.ceil(textW - wrapW + 16);
        textEl.style.setProperty("--st-marquee-shift", `-${shiftPx}px`);
        textEl.classList.add("is-marquee");
      }
    });
  }

  let marqueeRaf = 0;
  function scheduleRefreshMarquees() {
    if (marqueeRaf) cancelAnimationFrame(marqueeRaf);
    marqueeRaf = requestAnimationFrame(() => {
      marqueeRaf = 0;
      document.querySelectorAll(".st-vinyl-card").forEach(updateCardMarquee);
    });
  }

  function buildVinylHtml(title, artist, vibe, lyric, sound = "", explicitScUrl = "") {
    const s = getSettings();
    const cleanTitle = cleanTagField(title);
    const cleanArtist = cleanTagField(artist);
    const cleanVibe = cleanTagField(vibe);
    const cleanLyric = lyric ? cleanTagField(lyric) : "";

    const resolvedSound = sound || detectSoundMode(cleanVibe, `${cleanTitle} ${cleanLyric}`);
    const playClass = s.autoSpin ? "is-playing" : "";
    const compactClass = s.compactMode ? "is-compact" : "";
    const statusText = s.autoSpin ? "NOW PLAYING" : "PAUSED";
    const fav = isTrackFavorited(cleanTitle, cleanArtist);
    const drinkIcon = THEME_DRINKS[s.theme] || "☕";

    const cachedMeta = trackMetaCache.get(makeFavKey(cleanTitle, cleanArtist)) || {};
    const resolvedScUrl = (explicitScUrl && isValidScTrackUrl(explicitScUrl) ? normalizeScTrackUrl(explicitScUrl) : "") || cachedMeta.scUrl || "";
    const rawArtUrl = cachedMeta.artworkUrl || "";
    const safeArtCss = rawArtUrl ? String(rawArtUrl).replace(/["'()\\]/g, "") : "";
    const artClass = safeArtCss ? "has-art" : "";
    const artStyle = safeArtCss ? ` style="background-image:url(&quot;${escapeHtml(safeArtCss)}&quot;);"` : "";
    const scAttr = resolvedScUrl ? ` data-sc-url="${escapeHtml(resolvedScUrl)}"` : "";
    const linkTitle = resolvedScUrl ? "Открыть этот трек на SoundCloud" : "Найти этот трек на SoundCloud";

    const t = escapeHtml(cleanTitle);
    const a = escapeHtml(cleanArtist);
    const v = escapeHtml(cleanVibe);
    const lEsc = escapeHtml(cleanLyric);

    const l = cleanLyric
      ? `<div class="st-vinyl-wave"></div><div class="st-vinyl-lyric">«${lEsc}»</div>`
      : "";

    return `<div class="st-vinyl-card ${playClass} ${compactClass} ${artClass}" data-sound="${resolvedSound}" data-title="${t}" data-artist="${a}" data-vibe="${v}" data-lyric="${lEsc}"${scAttr} title="Нажми на пластинку для музыки, на котика — чтобы погладить, на плашку вайба — для смены погоды"><div class="st-vinyl-fx"><span class="st-vinyl-ember e1"></span><span class="st-vinyl-ember e2"></span><span class="st-vinyl-ember e3"></span><span class="st-vinyl-firefly f1"></span><span class="st-vinyl-firefly f2"></span><span class="st-vinyl-firefly f3"></span></div><div class="st-vinyl-deck"><div class="st-vinyl-cat" title="Погладить котика">${CAT_SVG}</div><div class="st-vinyl-disc"><span class="st-vinyl-art"${artStyle}></span></div><div class="st-vinyl-sheen"></div><div class="st-vinyl-arm"></div><div class="st-vinyl-led"></div><div class="st-vinyl-cup"><span class="st-vinyl-steam s1"></span><span class="st-vinyl-steam s2"></span><span class="st-vinyl-cup-icon">${drinkIcon}</span></div><div class="st-vinyl-notes"><span class="st-vinyl-note n1">♪</span><span class="st-vinyl-note n2">♫</span><span class="st-vinyl-note n3">✦</span></div></div><div class="st-vinyl-info"><div class="st-vinyl-top"><span class="st-vinyl-status"><span class="st-vinyl-eq"><span></span><span></span><span></span><span></span></span><span class="st-vinyl-label">${statusText}</span></span><span class="st-vinyl-actions"><span class="st-vinyl-vibe" title="Нажми, чтобы переключить атмосферу (Lo-Fi / Дождь / Гроза / Костёр / Светлячки)">${v}</span><span class="st-vinyl-link-btn ${resolvedScUrl ? "has-sc" : ""}" title="${linkTitle}">${CLOUD_SVG}</span><span class="st-vinyl-fav-btn ${fav ? "is-fav" : ""}" title="Сохранить пластинку в коллекцию">${fav ? "♥" : "♡"}</span><span class="st-vinyl-mini-btn" title="Свернуть / развернуть плеер">${s.compactMode ? "+" : "–"}</span></span></div><div class="st-vinyl-title-wrap"><div class="st-vinyl-title">${t}</div></div><div class="st-vinyl-artist-wrap"><div class="st-vinyl-artist">${a}</div></div>${l}</div></div>`;
  }

  function renderFavoritesShelf() {
    const listEl = document.getElementById("st_vinyl_shelf_list");
    const countEl = document.getElementById("st_vinyl_shelf_count");
    if (!listEl) return;

    const s = getSettings();
    const favs = Array.isArray(s.favorites) ? s.favorites : [];
    if (countEl) countEl.textContent = String(favs.length);

    if (favs.length === 0) {
      listEl.innerHTML = `<div class="st-vinyl-shelf-empty">Нажми <b>♡</b> на любой пластинке в чате, чтобы сохранить любимый трек и цитату на свою полку ✨</div>`;
      return;
    }

    listEl.innerHTML = favs
      .map(f => buildVinylHtml(f.title, f.artist, f.vibe || "🎹 Lo-Fi и винил", f.lyric || "", f.sound || "", f.scUrl || ""))
      .join("");
    scheduleRefreshMarquees();
    void hydrateVisibleCardsArtwork();
  }

  function toggleFavoriteFromCard(card) {
    const s = getSettings();
    const title = card.dataset.title || card.querySelector(".st-vinyl-title")?.textContent || "Unknown";
    const artist = card.dataset.artist || card.querySelector(".st-vinyl-artist")?.textContent || "Unknown";
    const vibe = card.querySelector(".st-vinyl-vibe")?.textContent || card.dataset.vibe || "🎹 Lo-Fi и винил";
    const lyric = card.dataset.lyric || "";
    const sound = resolveCardSound(card);
    const scUrl = card.dataset.scUrl || "";

    const key = makeFavKey(title, artist);
    const idx = s.favorites.findIndex(f => makeFavKey(f.title, f.artist) === key);

    if (idx >= 0) {
      s.favorites.splice(idx, 1);
    } else {
      s.favorites.unshift({ title, artist, vibe, lyric, sound, scUrl });
    }

    saveSettings();
    reconcileActiveAudioCard();
    syncCardVisualState();
    renderFavoritesShelf();
  }

  // Защита для TavernHelper (JS-Slash-Runner), iframe-рендеров, скриптов и интерактивной вёрстки
  const UNSAFE_SUBTREE_SELECTOR = "iframe, script, style, canvas, video, audio, object, embed, details, pre, code, textarea, .TH-render, [class*='TH-'], [id^='TH-']";
  const SKIP_TEXT_PARENT_SELECTOR = "script, style, pre, code, textarea, iframe, noscript, svg, button, select, option, .st-vinyl-card, .st-vinyl-auto-mount, .TH-render, [class*='TH-'], [id^='TH-'], [hidden]";

  function createVinylFragmentFromText(str) {
    const frag = document.createDocumentFragment();
    let lastIdx = 0;
    let matched = false;
    VINYL_REGEX.lastIndex = 0;
    let m;
    while ((m = VINYL_REGEX.exec(str)) !== null) {
      matched = true;
      if (m.index > lastIdx) {
        frag.appendChild(document.createTextNode(str.slice(lastIdx, m.index)));
      }
      const [, title, artist, vibe, fourth] = m;
      const { lyric, scUrl } = splitLyricAndScUrl(fourth);
      const detectedSound = detectSoundMode(cleanTagField(vibe), `${cleanTagField(title)} ${cleanTagField(lyric || "")}`);
      const tpl = document.createElement("template");
      tpl.innerHTML = buildVinylHtml(title, artist, vibe, lyric, detectedSound, scUrl);
      frag.appendChild(tpl.content);
      lastIdx = m.index + m[0].length;
    }
    if (!matched) return null;
    if (lastIdx < str.length) {
      frag.appendChild(document.createTextNode(str.slice(lastIdx)));
    }
    return frag;
  }

  function extractInlineVinylData(str = "") {
    VINYL_REGEX.lastIndex = 0;
    const m = VINYL_REGEX.exec(str);
    if (!m) return null;
    const [, title, artist, vibe, fourth] = m;
    const { lyric, scUrl } = splitLyricAndScUrl(fourth);
    const detectedSound = detectSoundMode(cleanTagField(vibe), `${cleanTagField(title)} ${cleanTagField(lyric || "")}`);
    return { title, artist, vibe, lyric: lyric || "", sound: detectedSound, scUrl: scUrl || "" };
  }

  // Безопасное скрытие сырого тега [vinyl: ...], если карточка смонтирована снаружи .mes_text
  function stripRawVinylTagsSafely(rootEl) {
    if (!rootEl) return;
    const leaves = Array.from(rootEl.querySelectorAll("p, span, em, i, strong, b, li, blockquote"));
    for (const leaf of leaves) {
      if (leaf.closest(".st-vinyl-card, .st-vinyl-auto-mount, .TH-render, [class*='TH-'], [id^='TH-']")) continue;
      if (leaf.matches?.(UNSAFE_SUBTREE_SELECTOR) || leaf.querySelector?.(UNSAFE_SUBTREE_SELECTOR)) continue;
      const hasChildMatch = Array.from(leaf.children).some((ch) => {
        VINYL_REGEX.lastIndex = 0;
        return VINYL_REGEX.test(ch.textContent || "");
      });
      if (hasChildMatch) continue;
      const txt = leaf.textContent || "";
      VINYL_REGEX.lastIndex = 0;
      if (!VINYL_REGEX.test(txt)) continue;
      VINYL_REGEX.lastIndex = 0;
      const stripped = txt.replace(VINYL_REGEX, "").trim();
      if (!stripped) {
        leaf.style.display = "none";
      } else {
        VINYL_REGEX.lastIndex = 0;
        leaf.innerHTML = (leaf.innerHTML || "").replace(VINYL_REGEX, "");
      }
    }
  }

  // Безопасная замена тега [vinyl: ...] без перезаписи .mes_text.innerHTML (не перезагружает iframe TavernHelper)
  function renderVinylInElement(el) {
    if (!el) return false;
    const fullText = el.textContent || "";
    if (!/\[vinyl:/i.test(fullText)) return false;

    const textNodes = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const p = node.parentElement;
        if (!p || p.closest(SKIP_TEXT_PARENT_SELECTOR)) return NodeFilter.FILTER_REJECT;
        if (!/\[vinyl:/i.test(node.nodeValue || "")) return NodeFilter.FILTER_SKIP;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let curNode;
    while ((curNode = walker.nextNode())) {
      textNodes.push(curNode);
    }

    let replacedAny = false;
    for (const tNode of textNodes) {
      const frag = createVinylFragmentFromText(tNode.nodeValue || "");
      if (frag && tNode.parentNode) {
        tNode.parentNode.replaceChild(frag, tNode);
        replacedAny = true;
      }
    }
    if (replacedAny) return true;

    const candidates = el.id === "st_vinyl_preview"
      ? [el]
      : Array.from(el.querySelectorAll("p, li, blockquote, div, span"));

    for (const cand of candidates) {
      if (cand.classList?.contains("mes_text")) continue;
      if (cand.closest(".st-vinyl-card, .st-vinyl-auto-mount, .TH-render, [class*='TH-'], [id^='TH-']")) continue;
      if (cand.matches?.(UNSAFE_SUBTREE_SELECTOR) || cand.querySelector?.(UNSAFE_SUBTREE_SELECTOR)) continue;

      const cText = cand.textContent || "";
      VINYL_REGEX.lastIndex = 0;
      if (!VINYL_REGEX.test(cText)) continue;

      const hasDeeperMatch = Array.from(cand.querySelectorAll("p, li, blockquote, div")).some((child) => {
        VINYL_REGEX.lastIndex = 0;
        return VINYL_REGEX.test(child.textContent || "");
      });
      if (hasDeeperMatch) continue;

      const cHtml = cand.innerHTML || "";
      VINYL_REGEX.lastIndex = 0;
      if (VINYL_REGEX.test(cHtml)) {
        VINYL_REGEX.lastIndex = 0;
        cand.innerHTML = cHtml.replace(VINYL_REGEX, (_, title, artist, vibe, fourth) => {
          const { lyric, scUrl } = splitLyricAndScUrl(fourth);
          const detectedSound = detectSoundMode(cleanTagField(vibe), `${cleanTagField(title)} ${cleanTagField(lyric || "")}`);
          return buildVinylHtml(title, artist, vibe, lyric, detectedSound, scUrl);
        });
        return true;
      }
    }

    return false;
  }

  function getCleanNarrativeText(rootEl) {
    if (!rootEl) return "";
    const parts = [];
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        if (p.closest(SKIP_TEXT_PARENT_SELECTOR)) return NodeFilter.FILTER_REJECT;
        const inlineStyle = p.getAttribute("style") || "";
        if (/display\s*:\s*none/i.test(inlineStyle)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeValue) parts.push(n.nodeValue);
    }
    return parts.join(" ").replace(/\s+/g, " ").trim();
  }

  function getEventElement(e) {
    const t = e?.target;
    if (!t) return null;
    return t.nodeType === 1 ? t : t.parentElement || null;
  }

  function isDomStreamingNow() {
    const stopBtn = document.getElementById("mes_stop");
    if (stopBtn && stopBtn.offsetParent !== null && getComputedStyle(stopBtn).display !== "none") {
      return true;
    }
    if (document.body.classList.contains("generating")) return true;
    return false;
  }

  let isScanning = false;

  function scanChat() {
    if (isScanning) return;
    const settings = getSettings();
    if (settings.pluginEnabled === false) {
      document.querySelectorAll("#chat .st-vinyl-auto-mount").forEach((el) => el.remove());
      return;
    }

    isScanning = true;

    try {
      const streaming = isDomStreamingNow();
      const allMessages = Array.from(document.querySelectorAll("#chat .mes"));
      let anyChanged = false;

      allMessages.forEach((mes, idx) => {
        const mesText = mes.querySelector(".mes_text");
        if (!mesText) return;

        const isLastMessage = idx === allMessages.length - 1;
        const fastSig = `${mes.getAttribute("mesid") || idx}:${mes.getAttribute("swipeid") || ""}:${mesText.childNodes.length}:${(mesText.textContent || "").length}:${settings.autoWidget}`;

        if (!streaming && !isLastMessage && mes.dataset.vinylScanSig === fastSig) {
          return;
        }

        if (renderVinylInElement(mesText) || mesText.querySelector(".st-vinyl-card")) {
          const autoMount = mes.querySelector(".st-vinyl-auto-mount");
          if (autoMount) autoMount.remove();
          if (!streaming) mes.dataset.vinylScanSig = `${mes.getAttribute("mesid") || idx}:${mes.getAttribute("swipeid") || ""}:${mesText.childNodes.length}:${(mesText.textContent || "").length}:${settings.autoWidget}`;
          anyChanged = true;
          return;
        }

        const rawText = getCleanNarrativeText(mesText);
        if (/\[vinyl:[^\]]*$/i.test(rawText)) {
          const autoMount = mes.querySelector(".st-vinyl-auto-mount");
          if (autoMount) autoMount.remove();
          return;
        }

        if (streaming && isLastMessage) {
          const autoMount = mes.querySelector(".st-vinyl-auto-mount");
          if (autoMount) autoMount.remove();
          return;
        }

        const fallbackTagTrack = extractInlineVinylData(rawText);
        if (fallbackTagTrack) {
          stripRawVinylTagsSafely(mesText);
        }

        const isUser = mes.getAttribute("is_user") === "true";
        const isSystem = mes.getAttribute("is_system") === "true";
        if (!fallbackTagTrack && (isUser || isSystem)) {
          if (!streaming) mes.dataset.vinylScanSig = fastSig;
          return;
        }

        let mount = mes.querySelector(".st-vinyl-auto-mount");
        if (!fallbackTagTrack && settings.autoWidget === false) {
          if (mount) mount.remove();
          if (!streaming) mes.dataset.vinylScanSig = fastSig;
          return;
        }

        if (!fallbackTagTrack && rawText.length < 15) {
          if (mount) mount.remove();
          if (!streaming) mes.dataset.vinylScanSig = fastSig;
          return;
        }

        const swipeId = mes.getAttribute("swipeid") || "";
        const stateKey = `${rawText.length}:${hashText(rawText)}:${swipeId}`;
        if (mount && mount.dataset.stateKey === stateKey) {
          if (!streaming) mes.dataset.vinylScanSig = fastSig;
          return;
        }

        const trackData = fallbackTagTrack || pickAutoTrack(rawText);
        if (!mount) {
          mount = document.createElement("div");
          mount.className = "st-vinyl-auto-mount";
          mesText.insertAdjacentElement("afterend", mount);
        }
        mount.dataset.stateKey = stateKey;
        mount.innerHTML = buildVinylHtml(trackData.title, trackData.artist, trackData.vibe, trackData.lyric, trackData.sound, trackData.scUrl || "");
        if (!streaming) {
          mes.dataset.vinylScanSig = `${mes.getAttribute("mesid") || idx}:${swipeId}:${mesText.childNodes.length}:${(mesText.textContent || "").length}:${settings.autoWidget}`;
        }
        anyChanged = true;
      });

      reconcileActiveAudioCard();
      syncCardVisualState();
      if (anyChanged) {
        scheduleRefreshMarquees();
        void hydrateVisibleCardsArtwork();
      }
    } finally {
      isScanning = false;
    }
  }

  document.addEventListener("pointerdown", (e) => {
    const targetEl = getEventElement(e);
    if (!targetEl) return;
    if (targetEl.closest(".st-vinyl-power-btn, .st-vinyl-link-btn, .st-vinyl-mini-btn, .st-vinyl-fav-btn")) return;
    if (targetEl.closest(".st-vinyl-card")) {
      unlockAudioEngine();
    }
  }, { passive: true });

  document.addEventListener("touchend", (e) => {
    const targetEl = getEventElement(e);
    if (!targetEl) return;
    if (targetEl.closest(".st-vinyl-power-btn, .st-vinyl-link-btn, .st-vinyl-mini-btn, .st-vinyl-fav-btn")) return;
    if (targetEl.closest(".st-vinyl-card")) {
      unlockAudioEngine();
    }
  }, { passive: true });

  // Обработка кликов по SoundCloud ☁, котику, избранному, сворачиванию, вайбу и пластинке
  document.addEventListener("click", (e) => {
    const targetEl = getEventElement(e);
    const card = targetEl?.closest?.(".st-vinyl-card");
    if (!card) return;

    const powerBtn = targetEl.closest(".st-vinyl-power-btn");
    if (powerBtn) {
      e.stopPropagation();
      const sNow = getSettings();
      setPluginEnabled(sNow.pluginEnabled === false, true);
      return;
    }

    const linkBtn = targetEl.closest(".st-vinyl-link-btn");
    if (linkBtn) {
      e.stopPropagation();
      openSoundCloudLinkForCard(card);
      return;
    }

    const catEl = targetEl.closest(".st-vinyl-cat");
    if (catEl) {
      e.stopPropagation();
      catEl.classList.remove("is-purring");
      void catEl.offsetWidth;
      catEl.classList.add("is-purring");
      playCatPurr();
      return;
    }

    const favBtn = targetEl.closest(".st-vinyl-fav-btn");
    if (favBtn) {
      e.stopPropagation();
      toggleFavoriteFromCard(card);
      return;
    }

    const miniBtn = targetEl.closest(".st-vinyl-mini-btn");
    if (miniBtn) {
      e.stopPropagation();
      const compact = card.classList.toggle("is-compact");
      miniBtn.textContent = compact ? "+" : "–";
      updateCardMarquee(card);
      return;
    }

    const s = getSettings();

    const vibeBadge = targetEl.closest(".st-vinyl-vibe");
    if (vibeBadge) {
      e.stopPropagation();
      const current = resolveCardSound(card);
      const nextIdx = (SOUND_MODES.indexOf(current) + 1) % SOUND_MODES.length;
      const nextSound = SOUND_MODES[nextIdx];
      card.dataset.sound = nextSound;
      card.dataset.manualSound = nextSound;
      vibeBadge.textContent = SOUND_NAMES[nextSound];
      card.classList.add("is-playing");
      if (!s.sound) {
        s.sound = true;
        const soundChk = document.getElementById("st_vinyl_sound");
        if (soundChk) soundChk.checked = true;
        saveSettings();
      }
      updateCardAmbientLayer(nextSound, card);
      return;
    }

    const soundToPlay = resolveCardSound(card);

    if (activeAudioCard !== card) {
      if (!s.sound) {
        s.sound = true;
        const soundChk = document.getElementById("st_vinyl_sound");
        if (soundChk) soundChk.checked = true;
        saveSettings();
      }
      card.classList.remove("is-stopping");
      card.classList.add("is-playing");
      void startVinylSound(soundToPlay, card);
      return;
    }

    card.classList.remove("is-playing", "is-audio-on", "is-loading");
    stopVinylSound(true);
  });

  // Быстрый пункт включения/выключения в меню чата ✨ (#extensionsMenu)
  function mountWandMenuButton() {
    const menu = document.getElementById("extensionsMenu");
    if (!menu || document.getElementById("st_vinyl_wand_toggle")) return;

    const s = getSettings();
    const isOff = s.pluginEnabled === false;
    const item = document.createElement("div");
    item.id = "st_vinyl_wand_toggle";
    item.className = `list-group-item flex-container flexGap5 interactable ${isOff ? "is-off" : ""}`;
    item.tabIndex = 0;
    item.innerHTML = `
      <div id="st_vinyl_wand_icon" class="fa-solid fa-power-off extensionsMenuExtensionButton" style="color:${isOff ? "#ff5c74" : "#4ade80"};"></div>
      <span id="st_vinyl_wand_label">${isOff ? "Включить Cozy Vinyl" : "Выключить Cozy Vinyl"}</span>
    `;
    item.addEventListener("click", () => {
      const cur = getSettings();
      setPluginEnabled(cur.pluginEnabled === false, true);
    });
    menu.appendChild(item);
  }

  function syncSettingsPanelControls() {
    const s = getSettings();
    const setChk = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(val);
    };
    const setSel = (id, val) => {
      const el = document.getElementById(id);
      if (el && val !== undefined) el.value = val;
    };

    setChk("st_vinyl_sound", s.sound);
    setChk("st_vinyl_ambient_mix", s.ambientWithMusic !== false);
    setChk("st_vinyl_artwork", s.showArtwork !== false);
    setChk("st_vinyl_autospin", s.autoSpin);
    setChk("st_vinyl_mascot", s.cozyMascot !== false);
    setChk("st_vinyl_compact", s.compactMode);
    setChk("st_vinyl_enabled", s.enabled);
    setSel("st_vinyl_music_source", s.musicSource || "hybrid");
    setSel("st_vinyl_sound_mode", s.soundMode || "auto");
    setSel("st_vinyl_theme", s.theme || "glass");

    const vol = typeof s.quietVolume === "number" ? s.quietVolume : 0.35;
    const volInput = document.getElementById("st_vinyl_volume");
    if (volInput) volInput.value = String(vol);
    const volLbl = document.getElementById("st_vinyl_vol_label");
    if (volLbl) volLbl.textContent = `${Math.round(vol * 100)}%`;

    syncPowerControlsUi();
  }

  // Панель настроек в меню Extensions
  function mountSettingsUi() {
    const container = document.getElementById("extensions_settings2") || document.getElementById("extensions_settings");
    if (!container) return;
    if (document.getElementById("st-vinyl-settings")) {
      syncSettingsPanelControls();
      return;
    }

    const s = getSettings();
    const isOff = s.pluginEnabled === false;
    const previewMode = s.soundMode && s.soundMode !== "auto" && SOUND_NAMES[s.soundMode] ? s.soundMode : "rain";
    const previewVibe = SOUND_NAMES[previewMode] || "🌧️ Шум дождя";
    const volInit = typeof s.quietVolume === "number" ? s.quietVolume : 0.35;

    const html = `
      <div id="st-vinyl-settings" class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header">
          <b>🎵 Cozy Vinyl Player</b>
          <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content">
          <button type="button" id="st_vinyl_master_toggle" class="st-vinyl-master-btn ${isOff ? "is-off" : ""}">
            <span class="st-vinyl-master-icon">${POWER_SVG}</span>
            <span id="st_vinyl_master_label">${isOff ? "Расширение выключено — нажмите, чтобы включить" : "Расширение включено (нажмите, чтобы выключить)"}</span>
          </button>
          <label class="checkbox_label"><input type="checkbox" id="st_vinyl_sound" ${s.sound ? "checked" : ""}><span>Включить звук при клике</span></label>
          <label class="checkbox_label"><input type="checkbox" id="st_vinyl_ambient_mix" ${s.ambientWithMusic !== false ? "checked" : ""}><span>🌧️ Фоновый шум сцены поверх песни (дождь / костёр / винил)</span></label>
          <label class="checkbox_label"><input type="checkbox" id="st_vinyl_artwork" ${s.showArtwork !== false ? "checked" : ""}><span>🖼️ Обложка трека на яблоке пластинки</span></label>
          <label class="checkbox_label"><input type="checkbox" id="st_vinyl_autospin" ${s.autoSpin ? "checked" : ""}><span>Крутить пластинку сразу</span></label>
          <label class="checkbox_label"><input type="checkbox" id="st_vinyl_mascot" ${s.cozyMascot !== false ? "checked" : ""}><span>🐾 Котик и чашка с паром на деке</span></label>
          <label class="checkbox_label"><input type="checkbox" id="st_vinyl_compact" ${s.compactMode ? "checked" : ""}><span>Компактный режим (мини-плеер)</span></label>
          <label class="checkbox_label"><input type="checkbox" id="st_vinyl_enabled" ${s.enabled ? "checked" : ""}><span>Авто-промпт для бота (необязательно)</span></label>
          <div style="margin-top:8px;">
            <label for="st_vinyl_music_source">Источник музыки:</label>
            <select id="st_vinyl_music_source" class="text_pole">
              <option value="hybrid" ${s.musicSource === "hybrid" ? "selected" : ""}>☁️ SoundCloud + Авто-превью (рекомендуется)</option>
              <option value="soundcloud" ${s.musicSource === "soundcloud" ? "selected" : ""}>☁️ Только SoundCloud (полные треки)</option>
              <option value="itunes" ${s.musicSource === "itunes" ? "selected" : ""}>🎵 Студийное превью трека (без прокси и VPN)</option>
              <option value="synth" ${s.musicSource === "synth" ? "selected" : ""}>🎹 Только уютные звуки атмосферы (без песен)</option>
            </select>
          </div>
          <div style="margin-top:10px;">
            <button type="button" id="st_vinyl_sc_diag" class="menu_button" style="width:100%;">🔎 Проверить ответ SoundCloud</button>
            <pre id="st_vinyl_sc_diag_result" style="display:none;white-space:pre-wrap;overflow-wrap:anywhere;max-height:260px;overflow:auto;margin-top:8px;padding:8px;border-radius:8px;background:rgba(0,0,0,.12);font-size:11px;"></pre>
          </div>
          <div style="margin-top:8px;">
            <label for="st_vinyl_volume">Громкость звука: <span id="st_vinyl_vol_label">${Math.round(volInit * 100)}%</span></label>
            <input type="range" id="st_vinyl_volume" min="0.05" max="1" step="0.05" value="${volInit}" style="width:100%;">
          </div>
          <div style="margin-top:8px;">
            <label for="st_vinyl_sound_mode">Атмосферный звук и эффект:</label>
            <select id="st_vinyl_sound_mode" class="text_pole">
              <option value="auto" ${s.soundMode === "auto" ? "selected" : ""}>🪄 Авто под сцену (Дождь / Костёр / Светлячки / Lo-Fi)</option>
              <option value="lofi" ${s.soundMode === "lofi" ? "selected" : ""}>🎹 Lo-Fi и винил</option>
              <option value="rain" ${s.soundMode === "rain" ? "selected" : ""}>🌧️ Шум дождя</option>
              <option value="storm" ${s.soundMode === "storm" ? "selected" : ""}>⛈️ Дождь и гроза</option>
              <option value="fire" ${s.soundMode === "fire" ? "selected" : ""}>🔥 Треск костра</option>
              <option value="fireflies" ${s.soundMode === "fireflies" ? "selected" : ""}>✨ Светлячки и ночь</option>
            </select>
          </div>
          <div style="margin-top:8px;">
            <label for="st_vinyl_theme">Тема плеера:</label>
            <select id="st_vinyl_theme" class="text_pole">
              <option value="glass" ${s.theme === "glass" ? "selected" : ""}>🧊 Liquid Glass (Матовое стекло)</option>
              <option value="noir" ${s.theme === "noir" ? "selected" : ""}>🍷 Velvet Noir (Тёмный бархат)</option>
              <option value="neon" ${s.theme === "neon" ? "selected" : ""}>📼 Retro Neon (Ночной неон)</option>
              <option value="dark" ${s.theme === "dark" ? "selected" : ""}>🌙 Ночной Lo-Fi</option>
              <option value="latte" ${s.theme === "latte" ? "selected" : ""}>☕ Тёплый латте</option>
              <option value="pink" ${s.theme === "pink" ? "selected" : ""}>🌸 Нежная сакура</option>
              <option value="matcha" ${s.theme === "matcha" ? "selected" : ""}>🍵 Уютная матча</option>
            </select>
          </div>
          <div id="st_vinyl_preview" style="margin-top:10px;">
            [vinyl: Sweater Weather | The Neighbourhood | ${previewVibe} | Нажми на пластинку для звука, погладь котика на деке, а сердечком ♡ сохраняй треки в коллекцию!]
          </div>
          <div class="st-vinyl-shelf-box">
            <div class="st-vinyl-shelf-header">
              <span>💿 Моя коллекция пластинок (<span id="st_vinyl_shelf_count">0</span>)</span>
            </div>
            <div id="st_vinyl_shelf_list" class="st-vinyl-shelf-list"></div>
          </div>
        </div>
      </div>`;
    container.insertAdjacentHTML("beforeend", html);
    renderVinylInElement(document.getElementById("st_vinyl_preview"));
    renderFavoritesShelf();
    syncCardVisualState();
    scheduleRefreshMarquees();
    void hydrateVisibleCardsArtwork();

    const save = () => {
      saveSettings();
      applyTheme();
      updatePrompt();
    };

    document.getElementById("st_vinyl_master_toggle")?.addEventListener("click", () => {
      setPluginEnabled(getSettings().pluginEnabled === false, true);
    });
    document.getElementById("st_vinyl_enabled")?.addEventListener("change", (e) => {
      getSettings().enabled = e.target.checked;
      save();
    });
    document.getElementById("st_vinyl_sound")?.addEventListener("change", (e) => {
      const cur = getSettings();
      cur.sound = e.target.checked;
      if (!cur.sound) stopVinylSound(false);
      save();
    });
    document.getElementById("st_vinyl_ambient_mix")?.addEventListener("change", (e) => {
      const cur = getSettings();
      cur.ambientWithMusic = e.target.checked;
      save();
      if (activeAudioCard && stopTrackFn) {
        if (cur.ambientWithMusic) {
          startAmbientSynth(resolveCardSound(activeAudioCard), { layeredUnderMusic: true, withNeedleDrop: false });
        } else {
          stopAmbientOnly();
        }
      }
    });
    document.getElementById("st_vinyl_artwork")?.addEventListener("change", (e) => {
      const cur = getSettings();
      cur.showArtwork = e.target.checked;
      save();
      if (cur.showArtwork) void hydrateVisibleCardsArtwork();
    });
    document.getElementById("st_vinyl_autospin")?.addEventListener("change", (e) => {
      const cur = getSettings();
      cur.autoSpin = e.target.checked;
      document.querySelectorAll(".st-vinyl-card").forEach((c) => {
        if (c !== activeAudioCard) {
          c.classList.toggle("is-playing", cur.autoSpin);
        }
      });
      syncCardVisualState();
      save();
    });
    document.getElementById("st_vinyl_mascot")?.addEventListener("change", (e) => {
      getSettings().cozyMascot = e.target.checked;
      save();
    });
    document.getElementById("st_vinyl_compact")?.addEventListener("change", (e) => {
      const cur = getSettings();
      cur.compactMode = e.target.checked;
      document.querySelectorAll(".st-vinyl-card").forEach((c) => {
        c.classList.toggle("is-compact", cur.compactMode);
        const btn = c.querySelector(".st-vinyl-mini-btn");
        if (btn) btn.textContent = cur.compactMode ? "+" : "–";
      });
      scheduleRefreshMarquees();
      save();
    });
    document.getElementById("st_vinyl_music_source")?.addEventListener("change", (e) => {
      const cur = getSettings();
      cur.musicSource = MUSIC_SOURCES.includes(e.target.value) ? e.target.value : "hybrid";
      if (cur.musicSource === "soundcloud" || cur.musicSource === "hybrid") {
        scBlockedUntil = 0;
      }
      save();
      if (cur.musicSource !== "synth") void hydrateVisibleCardsArtwork();
      if (activeAudioCard) {
        const card = activeAudioCard;
        void startVinylSound(resolveCardSound(card), card);
      }
    });
    document.getElementById("st_vinyl_sc_diag")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const out = document.getElementById("st_vinyl_sc_diag_result");
      if (!out) return;
      btn.disabled = true;
      out.style.display = "block";
      out.textContent = "Проверяю ответ прокси SoundCloud…";
      try {
        const targetUrl = "https://soundcloud.com/search/sounds?q=" + encodeURIComponent("Apocalypse Cigarettes After Sex");
        const proxyUrl = "/proxy/" + encodeURIComponent(targetUrl);
        const res = await fetchWithTimeout(proxyUrl, {
          method: "GET",
          headers: { Accept: "text/html,application/xhtml+xml,*/*;q=0.8" }
        }, 8000);
        const html = await res.text();
        const rawTitle = (html.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/i) || [])[1] || "не найден";
        const pageTitle = rawTitle.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\\s+/g, " ").trim();
        const checks = ["captcha", "cloudflare", "consent", "search", "soundcloud", "access denied", "robot"];
        const found = checks.filter(word => html.toLowerCase().includes(word));
        const start = html.slice(0, 300).replace(/</g, "&lt;").replace(/>/g, "&gt;");
        out.textContent = [
          "HTTP: " + res.status + " " + res.statusText,
          "Content-Type: " + (res.headers.get("content-type") || "не указан"),
          "Размер: " + html.length + " символов",
          "Заголовок страницы: " + pageTitle,
          "Найденные маркеры: " + (found.length ? found.join(", ") : "нет"),
          "Первые 300 символов ответа:",
          start
        ].join("\\n");
      } catch (err) {
        out.textContent = "Ошибка проверки: " + (err?.message || String(err));
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById("st_vinyl_volume")?.addEventListener("input", (e) => {
      const cur = getSettings();
      const val = parseFloat(e.target.value);
      cur.quietVolume = isNaN(val) ? 0.35 : val;
      const lbl = document.getElementById("st_vinyl_vol_label");
      if (lbl) lbl.textContent = `${Math.round(cur.quietVolume * 100)}%`;
      updateLiveVolumes();
      save();
    });
    document.getElementById("st_vinyl_sound_mode")?.addEventListener("change", (e) => {
      const cur = getSettings();
      cur.soundMode = e.target.value;
      save();
      const previewCard = document.querySelector("#st_vinyl_preview .st-vinyl-card");
      if (previewCard && cur.soundMode !== "auto" && SOUND_NAMES[cur.soundMode]) {
        delete previewCard.dataset.manualSound;
        previewCard.dataset.sound = cur.soundMode;
        const badge = previewCard.querySelector(".st-vinyl-vibe");
        if (badge) badge.textContent = SOUND_NAMES[cur.soundMode];
      }
      if (activeAudioCard && cur.soundMode !== "auto") {
        activeAudioCard.dataset.sound = cur.soundMode;
        updateCardAmbientLayer(cur.soundMode, activeAudioCard);
      }
    });
    document.getElementById("st_vinyl_theme")?.addEventListener("change", (e) => {
      getSettings().theme = e.target.value;
      save();
    });
  }

  let hooksRegistered = false;
  function registerTavernEvents() {
    if (hooksRegistered) return;
    const ctx = window.SillyTavern?.getContext?.();
    const es = ctx?.eventSource;
    const et = ctx?.event_types;
    if (!es || !et) return;

    hooksRegistered = true;

    const triggerScan = () => {
      setTimeout(scanChat, 80);
      setTimeout(scanChat, 450);
    };

    const eventsToWatch = [
      "GENERATION_ENDED",
      "GENERATION_STOPPED",
      "CHARACTER_MESSAGE_RENDERED",
      "USER_MESSAGE_RENDERED",
      "MESSAGE_RECEIVED",
      "MESSAGE_UPDATED",
      "MESSAGE_EDITED",
      "MESSAGE_SWIPED",
      "IMPERSONATE_READY",
      "MORE_MESSAGES_LOADED"
    ];

    eventsToWatch.forEach((name) => {
      if (et[name]) {
        es.on(et[name], triggerScan);
      }
    });

    if (et.CHAT_CHANGED) {
      es.on(et.CHAT_CHANGED, () => {
        if (activeCardIdentity?.inChat) {
          stopVinylSound(false);
        }
        triggerScan();
      });
    }

    ["APP_READY", "EXTENSION_SETTINGS_LOADED"].forEach((name) => {
      if (et[name]) {
        es.on(et[name], () => {
          applyTheme();
          updatePrompt();
          mountSettingsUi();
          mountWandMenuButton();
          renderFavoritesShelf();
          triggerScan();
        });
      }
    });
  }

  let mutationTimer = null;
  let resizeBound = false;

  function initVinylExtension() {
    applyTheme();
    updatePrompt();
    mountSettingsUi();
    mountWandMenuButton();
    registerTavernEvents();
    scanChat();

    if (!resizeBound) {
      resizeBound = true;
      window.addEventListener("resize", scheduleRefreshMarquees, { passive: true });
    }

    const chat = document.getElementById("chat");
    if (chat && !chat.dataset.vinylObserved) {
      chat.dataset.vinylObserved = "1";
      new MutationObserver((mutations) => {
        if (getSettings().pluginEnabled === false) return;
        const externalChange = mutations.some((m) => {
          const targetEl = m.target.nodeType === 1 ? m.target : m.target.parentElement;
          return targetEl && !targetEl.closest(".st-vinyl-card, .st-vinyl-auto-mount, .TH-render");
        });
        if (!externalChange) return;
        if (mutationTimer) clearTimeout(mutationTimer);
        mutationTimer = setTimeout(scanChat, 200);
      }).observe(chat, { childList: true, subtree: true, characterData: true });
    }
  }

  if (window.jQuery) {
    window.jQuery(() => initVinylExtension());
  } else {
    initVinylExtension();
  }
  setTimeout(initVinylExtension, 900);
  setTimeout(initVinylExtension, 2500);

  // Нативная совместимость с TauriTavern
  const ttReady = window.__TAURITAVERN__?.ready ?? window.__TAURITAVERN_MAIN_READY__;
  if (ttReady && typeof ttReady.then === "function") {
    ttReady.then(() => setTimeout(initVinylExtension, 120)).catch(() => {});
  }
})();
