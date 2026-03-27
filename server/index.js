import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import express from "express";
import { handler } from "./controller/lib/index.js";
import { handleSepayWebhook } from "./controller/lib/sepayWebhook.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, ".env") });

const app = express();
app.use(express.json());
app.use((req, res, next) => {
  console.log("Incoming:", req.method, req.url);
  next();
});
app.get("/",async (req, res) => {
  res.send(await handler(req));
});

app.post("/", async (req, res) => {
  console.log("Telegram update:", req.body);
  res.send(await handler(req));
});

function mountSepayWebhook(routePath) {
  app.post(routePath, (req, res) => {
    handleSepayWebhook(req, res).catch((err) => {
      console.error("SePay webhook handler error:", err);
      if (!res.headersSent) {
        res.status(500).json({ success: false, message: "internal_error" });
      }
    });
  });
}
// SePay dashboard hay dùng /webhook/sepay; code gốc là /webhooks/sepay
mountSepayWebhook("/webhooks/sepay");
mountSepayWebhook("/webhook/sepay");

app.listen(5000, () => {
  console.log("Server running on 5000");
});


