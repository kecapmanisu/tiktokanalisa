const $ = (id) => document.getElementById(id);

const urlInput = $("urlInput");
const analyzeBtn = $("analyzeBtn");
const clearBtn = $("clearBtn");
const statusBox = $("status");
const activityLog = $("activityLog");
const statusHeadline = $("statusHeadline");
const statusBadge = $("statusBadge");

function pushLog(message, tone = "") {
  const line = document.createElement("div");
  line.textContent = `> ${message}`;
  if (tone) line.classList.add(tone);
  activityLog.appendChild(line);
  while (activityLog.children.length > 10) {
    activityLog.removeChild(activityLog.firstChild);
  }
  activityLog.scrollTop = activityLog.scrollHeight;
}

function setInlineStatus(message, tone = "") {
  statusBox.textContent = message;
  statusBox.className = `inline-status ${tone}`.trim();
}

function setBanner(headline, badgeText) {
  statusHeadline.textContent = headline;
  statusBadge.textContent = badgeText;
}

function formatCount(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return new Intl.NumberFormat("en-US").format(value);
}

function formatSize(bytes) {
  if (!bytes || Number.isNaN(bytes)) return "-";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  const decimals = value >= 100 || idx === 0 ? 0 : 2;
  return `${value.toFixed(decimals)} ${units[idx]}`;
}

function formatDate(timestampSeconds) {
  if (!timestampSeconds) return "-";
  const dt = new Date(timestampSeconds * 1000);
  if (Number.isNaN(dt.getTime())) return "-";
  return dt.toLocaleString("id-ID");
}

function formatShortDate(timestampSeconds) {
  if (!timestampSeconds) return "---";
  const dt = new Date(timestampSeconds * 1000);
  if (Number.isNaN(dt.getTime())) return "---";
  return dt.toLocaleDateString("id-ID");
}

function computeEngagementRate(stats) {
  const views = stats.views || 0;
  if (!views) return "-";
  const total = (stats.likes || 0) + (stats.comments || 0) + (stats.shares || 0);
  return `${((total / views) * 100).toFixed(2)}%`;
}

function qualityLabel(width, height) {
  const maxDim = Math.max(width || 0, height || 0);
  if (maxDim >= 1920) return "FHD (1080p+)";
  if (maxDim >= 1280) return "HD+ (720p+)";
  if (maxDim >= 720) return "HD (720p)";
  if (maxDim >= 480) return "SD (480p)";
  if (maxDim > 0) return "Low";
  return "N/A";
}

function sanitizeText(text) {
  return (text || "").toString().trim() || "-";
}

async function estimateFps(videoElement) {
  if (typeof videoElement.requestVideoFrameCallback !== "function") return null;

  return new Promise((resolve) => {
    let frames = 0;
    let started = false;
    let startMediaTime = 0;
    let settled = false;

    const finish = (value) => {
      if (settled) return;
      settled = true;
      try { videoElement.pause(); } catch (err) {}
      resolve(value);
    };

    const onFrame = (now, metadata) => {
      if (!started) {
        started = true;
        startMediaTime = metadata.mediaTime;
      }
      frames += 1;
      const elapsed = metadata.mediaTime - startMediaTime;
      if (elapsed >= 0.8) {
        finish(elapsed > 0 ? Math.max(1, Math.round(frames / elapsed)) : null);
        return;
      }
      videoElement.requestVideoFrameCallback(onFrame);
    };

    videoElement.muted = true;
    videoElement.playsInline = true;
    videoElement.currentTime = Math.min(0.2, Number(videoElement.duration) || 0);

    Promise.resolve(videoElement.play())
      .then(() => {
        videoElement.requestVideoFrameCallback(onFrame);
        setTimeout(() => finish(null), 2500);
      })
      .catch(() => finish(null));
  });
}

async function analyzeVideoStream(url, fallbackSizeBytes, fallbackFps, apiWidth, apiHeight, label) {
  if (!url) {
    pushLog(`${label}: stream URL not available.`, "warn");
    return {
      quality: apiWidth && apiHeight ? qualityLabel(apiWidth, apiHeight) : "N/A",
      fps: fallbackFps || null,
      resolution: apiWidth && apiHeight ? `${apiWidth}x${apiHeight}` : "-",
      sizeText: formatSize(fallbackSizeBytes)
    };
  }

  pushLog(`${label}: reading video metadata...`);

  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;

    let settled = false;

    const fallback = (reason) => {
      if (settled) return;
      settled = true;
      if (reason) pushLog(`${label}: ${reason}`, "warn");
      resolve({
        quality: apiWidth && apiHeight ? qualityLabel(apiWidth, apiHeight) : "N/A",
        fps: fallbackFps || null,
        resolution: apiWidth && apiHeight ? `${apiWidth}x${apiHeight}` : "-",
        sizeText: formatSize(fallbackSizeBytes)
      });
      try {
        video.removeAttribute("src");
        video.load();
      } catch (err) {}
    };

    const finish = async () => {
      if (settled) return;
      settled = true;

      let fps = fallbackFps || null;
      if (!fps) {
        try {
          fps = await estimateFps(video);
        } catch (err) {
          fps = null;
        }
      }

      const width = video.videoWidth || apiWidth || 0;
      const height = video.videoHeight || apiHeight || 0;
      pushLog(`${label}: ${qualityLabel(width, height)} / ${width && height ? `${width}x${height}` : "-"} / ${fps || "N/A"} FPS`, "ok");

      resolve({
        quality: qualityLabel(width, height),
        fps,
        resolution: width && height ? `${width}x${height}` : "-",
        sizeText: formatSize(fallbackSizeBytes)
      });

      try {
        video.removeAttribute("src");
        video.load();
      } catch (err) {}
    };

    video.onloadedmetadata = () => { finish(); };
    video.onerror = () => fallback("failed to load video metadata.");
    setTimeout(() => fallback("metadata timeout, fallback applied."), 6000);

    video.src = url;
  });
}

function setStreamCard(prefix, data) {
  $(`${prefix}Quality`).textContent = data.quality || "N/A";
  $(`${prefix}Fps`).textContent = data.fps ? String(data.fps) : "N/A";
  $(`${prefix}Res`).textContent = data.resolution || "-";
  $(`${prefix}Size`).textContent = data.sizeText || "-";
}

function populateStaticData(data) {
  $("coverBox").style.backgroundImage = data.cover ? `url("${data.cover}")` : "none";
  $("authorLine").textContent = data.author.nickname || (data.author.uniqueId ? `@${data.author.uniqueId}` : "TikTok author");
  $("titleLine").textContent = sanitizeText(data.title);
  $("urlLine").textContent = sanitizeText(data.inputUrl);

  $("authorId").textContent = sanitizeText(data.author.id);
  $("authorHandle").textContent = data.author.uniqueId ? `@${data.author.uniqueId.replace(/^@/, "")}` : "-";
  $("region").textContent = sanitizeText(data.region);
  $("date").textContent = formatDate(data.createTime);

  $("views").textContent = formatCount(data.stats.views);
  $("likes").textContent = formatCount(data.stats.likes);
  $("comments").textContent = formatCount(data.stats.comments);
  $("shares").textContent = formatCount(data.stats.shares);
  $("engagementRate").textContent = computeEngagementRate(data.stats);

  $("sourceSize").textContent = formatSize(data.streams.source.sizeBytes);
  $("mobileSize").textContent = formatSize(data.streams.mobile.sizeBytes);

  $("miniAuthor").textContent = data.author.uniqueId ? `@${data.author.uniqueId.replace(/^@/, "")}` : "---";
  $("miniRegion").textContent = sanitizeText(data.region || "---");
  $("miniEngagement").textContent = computeEngagementRate(data.stats);
  $("miniDate").textContent = formatShortDate(data.createTime);
}

function resetUI() {
  urlInput.value = "";
  $("coverBox").style.backgroundImage = "none";
  $("authorLine").textContent = "@author";
  $("titleLine").textContent = "Paste link TikTok untuk membaca metadata dan kualitas stream.";
  $("urlLine").textContent = "Waiting for URL input...";

  [
    "authorId", "authorHandle", "region", "date", "views", "likes", "comments", "shares",
    "engagementRate", "sourceQuality", "sourceFps", "sourceRes", "sourceSize",
    "mobileQuality", "mobileFps", "mobileRes", "mobileSize"
  ].forEach((id) => {
    $(id).textContent = id.includes("Quality") || id.includes("Fps") || id.includes("Res") || id.includes("Size") ? "---" : "-";
  });

  $("miniAuthor").textContent = "---";
  $("miniRegion").textContent = "---";
  $("miniEngagement").textContent = "---";
  $("miniDate").textContent = "---";

  activityLog.innerHTML = "";
  pushLog("System standing by...");
  pushLog("Awaiting TikTok link protocol...");
  setInlineStatus("System standing by...");
  setBanner("Link analyzer standby", "Only URL Mode");
  localStorage.removeItem("lastTikTokUrl");
}

async function handleAnalyze() {
  const url = urlInput.value.trim();

  if (!url || !/tiktok\.com|vt\.tiktok\.com|vm\.tiktok\.com/i.test(url)) {
    setInlineStatus("Masukkan link video TikTok yang valid.", "error");
    setBanner("URL not recognized", "Need valid link");
    pushLog("Validation failed: invalid TikTok URL.", "error");
    return;
  }

  analyzeBtn.disabled = true;
  analyzeBtn.textContent = "Analyzing...";
  setInlineStatus("Mengambil data dari link TikTok...");
  setBanner("Fetching TikTok metadata", "Protocol Active");
  pushLog("TikTok URL accepted.", "ok");
  pushLog("Requesting metadata from /api/analyze...");

  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url })
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.success) {
      throw new Error(payload?.error || `Request failed with ${response.status}`);
    }

    const data = payload.data;
    populateStaticData(data);
    pushLog(`Author detected: ${data.author.uniqueId || data.author.nickname || "unknown"}.`, "ok");
    pushLog(`Engagement rate: ${computeEngagementRate(data.stats)}.`, "ok");
    setInlineStatus("Data link berhasil diambil. Mengukur stream video...");
    setBanner("Video streams detected", "Measuring Quality");

    const [sourceMeta, mobileMeta] = await Promise.all([
      analyzeVideoStream(
        data.streams.source.url,
        data.streams.source.sizeBytes,
        data.streams.source.fps,
        data.streams.source.width,
        data.streams.source.height,
        "Source Quality"
      ),
      analyzeVideoStream(
        data.streams.mobile.url,
        data.streams.mobile.sizeBytes,
        data.streams.mobile.fps,
        data.streams.mobile.width,
        data.streams.mobile.height,
        "Mobile Version"
      )
    ]);

    setStreamCard("source", sourceMeta);
    setStreamCard("mobile", mobileMeta);

    setInlineStatus("Selesai. Website checker siap dipakai.", "success");
    setBanner("Calibration complete", "Website Ready");
    pushLog("Analysis complete. Patch Studio web app ready.", "ok");
    localStorage.setItem("lastTikTokUrl", url);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Terjadi error.";
    setInlineStatus(message, "error");
    setBanner("Process interrupted", "Check Log");
    pushLog(`Error: ${message}`, "error");
  } finally {
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = "Analyze Link";
  }
}

analyzeBtn.addEventListener("click", handleAnalyze);
clearBtn.addEventListener("click", resetUI);
urlInput.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    handleAnalyze();
  }
});

const lastUrl = localStorage.getItem("lastTikTokUrl");
pushLog("Interface initialized.", "ok");
if (lastUrl) {
  urlInput.value = lastUrl;
  pushLog("Last TikTok URL restored from local storage.");
}
