const express = require("express");
const path = require("path");
const { initDb } = require("./src/db");
const adsRouter = require("./src/ads");
const messagesRouter = require("./src/messages");
const adminRouter = require("./src/admin");
const webhook = require("./src/webhook");

const app = express();
const PORT = process.env.PORT || 3000;

app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (req, res) => {
  res.json({ ok: true, app: "divar" });
});

app.use("/api", adsRouter);
app.use("/api", messagesRouter);
app.use("/api", adminRouter);
app.use("/", webhook.router);

app.use((req, res) => {
  res.status(404).json({ error: "not_found" });
});

async function start() {
  try {
    await initDb();
  } catch (e) {
    console.error("Database error:", e.message);
  }

  app.listen(PORT, async () => {
    console.log("Server started on port " + PORT);
    await webhook.setWebhook();
  });
}

start();
