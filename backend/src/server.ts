import "dotenv/config";
import app from "./app.js";

const PORT = process.env.PORT ? Number(process.env.PORT) : 5000;

app.listen(PORT, () => {
  console.log(`[2nd-home-backend] listening on http://localhost:${PORT}`);
});
