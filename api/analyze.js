const { analyzeTikTokLink } = require("../lib/tiktok");

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST" && req.method !== "GET") {
    res.statusCode = 405;
    res.end(JSON.stringify({ success: false, error: "Method not allowed." }));
    return;
  }

  try {
    let url = "";

    if (req.method === "GET") {
      url = req.query?.url || "";
    } else {
      if (typeof req.body === "object" && req.body !== null) {
        url = req.body.url || "";
      } else if (typeof req.body === "string") {
        try {
          url = JSON.parse(req.body).url || "";
        } catch (err) {
          url = "";
        }
      }
    }

    const data = await analyzeTikTokLink(url);
    res.statusCode = 200;
    res.end(JSON.stringify({ success: true, data }));
  } catch (error) {
    res.statusCode = 400;
    res.end(JSON.stringify({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error."
    }));
  }
};
