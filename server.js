const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { TicketList } = require("./linked-list");

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "tickets.json");
const PUBLIC_DIR = path.join(__dirname, "public");
const tickets = new TicketList();

function loadData() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) return;
  try {
    const rows = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    rows.forEach(row => tickets.append(row));
  } catch (err) {
    console.error("Could not read data/tickets.json:", err.message);
  }
}

function saveData() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const temp = DATA_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(tickets.toArray(), null, 2));
  fs.renameSync(temp, DATA_FILE);
}

function send(res, status, data, type = "application/json") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(type === "application/json" ? JSON.stringify(data) : data);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 1e6) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch { reject(new Error("Invalid JSON body")); }
    });
    req.on("error", reject);
  });
}

function validTicket(input) {
  const categories = ["Water", "Electricity", "Sanitation", "Roads", "Internet", "Other"];
  const priorities = ["Low", "Medium", "High", "Urgent"];
  return input &&
    typeof input.title === "string" && input.title.trim().length >= 4 &&
    typeof input.location === "string" && input.location.trim().length >= 2 &&
    categories.includes(input.category) &&
    priorities.includes(input.priority);
}

function ticketStats() {
  const all = tickets.toArray();
  return {
    total: all.length,
    open: all.filter(t => t.status === "Open").length,
    progress: all.filter(t => t.status === "In progress").length,
    resolved: all.filter(t => t.status === "Resolved").length,
    urgent: all.filter(t => t.priority === "Urgent" && t.status !== "Resolved").length
  };
}

async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/tickets") {
    const direction = url.searchParams.get("direction") === "backward" ? "backward" : "forward";
    const query = (url.searchParams.get("q") || "").toLowerCase().trim();
    const status = url.searchParams.get("status") || "All";
    let rows = tickets.toArray(direction);
    if (query) rows = rows.filter(t =>
      [t.id, t.title, t.location, t.category, t.description].join(" ").toLowerCase().includes(query));
    if (status !== "All") rows = rows.filter(t => t.status === status);
    return send(res, 200, { tickets: rows, stats: ticketStats(), listSize: tickets.size });
  }

  if (req.method === "POST" && url.pathname === "/api/tickets") {
    const body = await readBody(req);
    if (!validTicket(body)) return send(res, 400, { error: "Check the title, location, category and priority." });
    const ticket = {
      id: "CP-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
      title: body.title.trim(),
      category: body.category,
      location: body.location.trim(),
      description: String(body.description || "").trim().slice(0, 1000),
      priority: body.priority,
      status: "Open",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    tickets.append(ticket);
    saveData();
    return send(res, 201, { ticket, stats: ticketStats() });
  }

  const match = url.pathname.match(/^\/api\/tickets\/([A-Za-z0-9-]+)$/);
  if (match) {
    const id = match[1];
    if (req.method === "PATCH") {
      const body = await readBody(req);
      const allowed = ["Open", "In progress", "Resolved"];
      if (!allowed.includes(body.status)) return send(res, 400, { error: "Invalid status." });
      const updated = tickets.update(id, { status: body.status, updatedAt: new Date().toISOString() });
      if (!updated) return send(res, 404, { error: "Ticket not found." });
      saveData();
      return send(res, 200, { ticket: updated, stats: ticketStats() });
    }
    if (req.method === "DELETE") {
      const removed = tickets.remove(id);
      if (!removed) return send(res, 404, { error: "Ticket not found." });
      saveData();
      return send(res, 200, { removed, stats: ticketStats() });
    }
  }

  send(res, 404, { error: "API route not found." });
}

const mime = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json" };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  try {
    if (url.pathname.startsWith("/api/")) return await handleApi(req, res, url);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === "/") pathname = "/index.html";
    const filePath = path.resolve(PUBLIC_DIR, "." + pathname);
    if (!filePath.startsWith(PUBLIC_DIR + path.sep)) return send(res, 403, "Forbidden", "text/plain");
    fs.readFile(filePath, (err, content) => {
      if (err) return send(res, 404, "Not found", "text/plain");
      send(res, 200, content, mime[path.extname(filePath)] || "application/octet-stream");
    });
  } catch (err) {
    console.error(err);
    send(res, 500, { error: "Server error. Please try again." });
  }
});

loadData();
server.listen(PORT, "0.0.0.0", () => {
  console.log(`CivicPulse is running at http://localhost:${PORT}`);
  console.log(`Doubly linked list loaded with ${tickets.size} ticket(s).`);
});
