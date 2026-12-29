"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { DEFAULT_PLAN, analyze, sensitivity, createStore } = require("../lib/umbrella");
const store = createStore();
const PORT = process.env.PORT || 3035;
const indexHtml = path.join(__dirname, "..", "public", "index.html");
function send(res, status, body, type = "application/json") {
  res.writeHead(status, { "Content-Type": type });
  res.end(type === "application/json" ? JSON.stringify(body) : body);
}
function readBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => { data += c; if (data.length > 1e6) req.destroy(); });
    req.on("end", () => { try { resolve(JSON.parse(data || "{}")); } catch { resolve(null); } });
  });
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (req.method === "GET" && url.pathname === "/")
      return send(res, 200, fs.readFileSync(indexHtml, "utf8"), "text/html; charset=utf-8");
    if (req.method === "GET" && url.pathname === "/api/defaults")
      return send(res, 200, { defaultPlan: DEFAULT_PLAN });
    if (req.method === "POST" && url.pathname === "/api/analyze") {
      const body = await readBody(req);
      if (!body) return send(res, 400, { error: "Invalid JSON" });
      return send(res, 200, { analysis: analyze(body), sensitivity: sensitivity(body) });
    }
    if (req.method === "GET" && url.pathname === "/api/scenarios")
      return send(res, 200, { scenarios: store.list() });
    if (req.method === "POST" && url.pathname === "/api/scenarios") {
      const body = await readBody(req);
      if (!body) return send(res, 400, { error: "Invalid JSON" });
      return send(res, 201, { scenario: store.add(body.name, body.plan || {}) });
    }
    const del = url.pathname.match(/^\/api\/scenarios\/(\d+)$/);
    if (req.method === "DELETE" && del)
      return store.remove(del[1]) ? send(res, 200, { deleted: true }) : send(res, 404, { error: "Not found" });
    return send(res, 404, { error: "Not found" });
  } catch (err) {
    if (err.errors) return send(res, 400, { error: "Validation failed", fields: err.errors });
    return send(res, 500, { error: "Server error" });
  }
});
if (require.main === module) server.listen(PORT, () => console.log(`Umbrella Liability Coverage Planner on http://localhost:${PORT}`));
module.exports = server;
