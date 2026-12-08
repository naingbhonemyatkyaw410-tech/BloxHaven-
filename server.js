const express = require("express");
const multer = require("multer");
const cors = require("cors");
const helmet = require("helmet");

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || "https://blox-haven-store.onrender.com" }));
app.use(express.json({ limit: "100kb" }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (/^image\/(jpeg|png|webp)$/.test(file.mimetype)) return cb(null, true);
    cb(new Error("Please upload a JPG, PNG, or WEBP receipt image."));
  }
});

app.get("/health", (_req, res) => res.json({ ok: true, service: "BLOX HAVEN order API" }));

app.post("/api/orders", upload.single("receipt"), async (req, res) => {
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.ADMIN_CHAT_ID;
    if (!token || !chatId) {
      return res.status(503).json({ error: "Order service is not configured yet. Please contact admin." });
    }
    const { item, buyer, payment, details } = req.body;
    if (!item || !buyer || !payment || !req.file) {
      return res.status(400).json({ error: "Please complete your name, payment method, and receipt image." });
    }
    if (String(buyer).length > 80 || String(item).length > 200 || String(details || "").length > 500) {
      return res.status(400).json({ error: "Some order details are too long." });
    }
    const caption = [
      "🛒 BLOX HAVEN — NEW ORDER",
      "📦 Item: " + item,
      "👤 Buyer: " + buyer,
      "💳 Payment: " + payment,
      "💰 Account: 09961300007",
      "🏷 Account name: Daw thirithone",
      "📝 KPay Note: shop",
      "📄 Details: " + (details || "None"),
      "",
      "⏳ Status: PAYMENT RECEIPT RECEIVED — VERIFY MANUALLY"
    ].join("\n");

    const form = new FormData();
    form.append("chat_id", chatId);
    form.append("caption", caption);
    form.append("photo", new Blob([req.file.buffer], { type: req.file.mimetype }), req.file.originalname || "receipt.jpg");

    const tg = await fetch("https://api.telegram.org/bot" + token + "/sendPhoto", { method: "POST", body: form });
    const result = await tg.json();
    if (!tg.ok || !result.ok) {
      console.error("Telegram delivery failed:", result);
      return res.status(502).json({ error: "Could not send the receipt to admin. Please try again or contact admin." });
    }
    return res.json({ ok: true, status: "submitted", item });
  } catch (err) {
    console.error(err);
    return res.status(400).json({ error: err.message || "Order could not be submitted." });
  }
});

app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err.message || "Invalid request." });
});

const port = process.env.PORT || 3000;
app.listen(port, "0.0.0.0", () => console.log("BLOX HAVEN API listening on " + port));
