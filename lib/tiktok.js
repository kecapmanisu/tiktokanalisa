function normalizeString(value) {
  if (value === undefined || value === null) return "";
  return String(value).trim();
}

function normalizeNumber(value) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const cleaned = String(value).replace(/[^\d.\-]/g, "");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function pickFirst(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return null;
}

function validateTikTokUrl(inputUrl) {
  if (!inputUrl || typeof inputUrl !== "string") {
    throw new Error("URL tidak boleh kosong.");
  }

  let parsed;
  try {
    parsed = new URL(inputUrl);
  } catch (err) {
    throw new Error("Format URL tidak valid.");
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("URL harus diawali http atau https.");
  }

  const hostname = parsed.hostname.toLowerCase();
  const allowed =
    hostname === "tiktok.com" ||
    hostname.endsWith(".tiktok.com") ||
    hostname === "vt.tiktok.com" ||
    hostname === "vm.tiktok.com";

  if (!allowed) {
    throw new Error("Link harus berasal dari domain TikTok.");
  }

  return parsed.toString();
}

function pickWidth(data) {
  return normalizeNumber(pickFirst(
    data.width,
    data.video_width,
    data.videoWidth,
    data?.video_info?.width,
    data?.video?.width,
    data?.play_addr?.width
  ));
}

function pickHeight(data) {
  return normalizeNumber(pickFirst(
    data.height,
    data.video_height,
    data.videoHeight,
    data?.video_info?.height,
    data?.video?.height,
    data?.play_addr?.height
  ));
}

async function analyzeTikTokLink(inputUrl) {
  const safeUrl = validateTikTokUrl(inputUrl);
  const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(safeUrl)}`;

  const response = await fetch(apiUrl, {
    method: "GET",
    headers: {
      "Accept": "application/json, text/plain, */*",
      "User-Agent": "PatchStudioTikTokChecker/1.0"
    }
  });

  if (!response.ok) {
    throw new Error(`Analyzer API returned ${response.status}.`);
  }

  const json = await response.json();
  if (json.code !== 0 || !json.data) {
    throw new Error(json.msg || "Link TikTok tidak bisa dianalisis.");
  }

  const d = json.data;
  const author = d.author || {};
  const width = pickWidth(d);
  const height = pickHeight(d);

  return {
    inputUrl: safeUrl,
    title: normalizeString(pickFirst(d.title, d.full_title, "Untitled video")),
    cover: normalizeString(pickFirst(d.cover, d.origin_cover, d.ai_dynamic_cover)),
    createTime: normalizeNumber(pickFirst(d.create_time, d.createTime)),
    region: normalizeString(pickFirst(d.region, author.region, author.country_code, author.country)),
    author: {
      id: normalizeString(pickFirst(author.id, author.uid, d.author_id)),
      uniqueId: normalizeString(pickFirst(author.unique_id, author.uniqueId, author.sec_uid, author.short_id)),
      nickname: normalizeString(pickFirst(author.nickname, author.name))
    },
    stats: {
      views: normalizeNumber(pickFirst(d.play_count, d.playCount, d.view_count)),
      likes: normalizeNumber(pickFirst(d.digg_count, d.diggCount, d.like_count)),
      comments: normalizeNumber(pickFirst(d.comment_count, d.commentCount)),
      shares: normalizeNumber(pickFirst(d.share_count, d.shareCount))
    },
    streams: {
      source: {
        label: "Source Quality",
        url: normalizeString(pickFirst(d.play, d.wmplay, d.wm_play)),
        sizeBytes: normalizeNumber(pickFirst(d.size, d.wm_size, d.wmSize)),
        fps: normalizeNumber(pickFirst(d.fps, d.frame_rate, d.frameRate)),
        width,
        height
      },
      mobile: {
        label: "Mobile Version",
        url: normalizeString(pickFirst(d.hdplay, d.hd_play, d.play, d.wmplay)),
        sizeBytes: normalizeNumber(pickFirst(d.hd_size, d.hdSize, d.size)),
        fps: normalizeNumber(pickFirst(d.hd_fps, d.hdFrameRate, d.fps, d.frame_rate)),
        width,
        height
      }
    }
  };
}

module.exports = {
  analyzeTikTokLink,
  validateTikTokUrl
};
