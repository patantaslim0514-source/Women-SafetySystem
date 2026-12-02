const fs = require("fs");
const path = require("path");
const express = require("express");

const envPath = path.join(__dirname, ".env");
if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envPath);
}

const apiRoutes = require("./backend/routes");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, "women-safety-system");

app.set("trust proxy", 1);

// Basic security headers (SAMEORIGIN allows internal Android App Simulator frame)
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

app.use(express.json({ limit: "256kb" }));

// Mount REST API routes
app.use("/api", apiRoutes);

// Compatibility health endpoint
app.get("/health", (_req, res) => {
  res.json({ status: "ok", port: PORT, database: "sqlite" });
});

// Serve static frontend application
app.use(express.static(PUBLIC_DIR));

app.get("/", (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

// API 404 handler
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error("Server error:", err);
  res.status(err.status || 500).json({
    error: err.message || "Internal server error."
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Women Safety System running at http://localhost:${PORT}`);
  });
}

module.exports = app;
