import express from "express";
import rateLimit from "express-rate-limit";
import { extractOrder } from "./extract.js";

const app = express();
app.use(express.json({ limit: "200kb" }));
app.set("trust proxy", 1);
app.use("/extract", rateLimit({ windowMs: 60 * 60 * 1000, limit: 15 }));
app.use(express.static("public"));

app.post("/extract", async (req, res) => {
  const emails: unknown = req.body?.emails;
  if (!Array.isArray(emails) || emails.length === 0 || emails.length > 10) {
    res.status(400).json({ error: "Send between 1 and 10 emails" });
    return;
  }
  const texts = emails.map((e) => String(e).trim()).filter(Boolean);
  if (texts.length === 0 || texts.some((t) => t.length > 5000)) {
    res.status(400).json({ error: "Each email must be 1 to 5000 characters" });
    return;
  }

  const results = await Promise.allSettled(texts.map(extractOrder));
  res.json({
    results: results.map((r) =>
      r.status === "fulfilled"
        ? { ok: true, order: r.value }
        : { ok: false, error: "Could not extract this email" },
    ),
  });
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => console.log(`http://localhost:${port}`));