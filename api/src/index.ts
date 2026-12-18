import cors from "cors";
import express from "express";
import "dotenv/config";
import { requireAuth } from "./requireAuth.js";
import type { Request, Response, NextFunction } from "express";

const app = express();
const PORT = process.env.PORT || 3000;
const gameResponseFields = "id,title,platform,completed";

function parseGameId(value: string): number | null {
  const id = Number(value);
  return /^\d+$/.test(value) && Number.isSafeInteger(id) && id > 0 ? id : null;
}

// Match exact origins from the allow list. An empty list grants no CORS access.
const allowedOrigins = (process.env.CORS_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type"],
  })
);
// Game handlers keep explicit owner checks alongside the database RLS policies.
app.use("/games", requireAuth);
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Game Collection API is running!" });
});

app.get("/auth/me", requireAuth, (req, res) => {
  if (!req.authUser) {
    res.set("WWW-Authenticate", "Bearer").status(401).json({ error: "Authentication required" });
    return;
  }

  res.json(req.authUser);
});

app.get("/games", async (req, res, next) => {
  const { platform } = req.query;

  let query = req.userDatabase!
    .from("games")
    .select(gameResponseFields)
    .eq("user_id", req.authUser!.id);

  if (typeof platform === "string") {
    query = query.eq("platform", platform);
  }

  const { data, error } = await query;

  if (error) {
    next(error);
    return;
  }

  res.status(200).json(data);
});

app.get("/games/:id", async (req, res, next) => {
  const id = parseGameId(req.params.id);

  if (id === null) {
    res.status(400).json({ error: "Invalid game ID" });
    return;
  }

  const { data, error } = await req.userDatabase!
    .from("games")
    .select(gameResponseFields)
    .eq("id", id)
    .eq("user_id", req.authUser!.id)
    .maybeSingle();

  if (error) {
    next(error);
    return;
  }

  if (!data) {
    res.status(404).json({ error: "Game not found" });
    return;
  }

  res.status(200).json(data);
});

app.post("/games", async (req, res, next) => {
  const { title, platform, completed = false } = req.body ?? {};

  if (
    typeof title !== "string" ||
    !title.trim() ||
    typeof platform !== "string" ||
    !platform.trim() ||
    typeof completed !== "boolean"
  ) {
    res.status(400).json({ error: "Invalid game data" });
    return;
  }

  const { data, error } = await req.userDatabase!
    .from("games")
    // Ownership comes from the verified request identity, not from the body.
    .insert({
      title: title.trim(),
      platform: platform.trim(),
      completed,
      user_id: req.authUser!.id,
    })
    .select(gameResponseFields)
    .single();

  if (error) {
    next(error);
    return;
  }

  res.status(201).json(data);
});

app.put("/games/:id", async (req, res, next) => {
  const id = parseGameId(req.params.id);
  const { title, platform, completed } = req.body ?? {};

  if (id === null) {
    res.status(400).json({ error: "Invalid game ID" });
    return;
  }

  if (
    typeof title !== "string" ||
    !title.trim() ||
    typeof platform !== "string" ||
    !platform.trim() ||
    typeof completed !== "boolean"
  ) {
    res.status(400).json({ error: "Invalid game data" });
    return;
  }

  const { data, error } = await req.userDatabase!
    .from("games")
    .update({ title: title.trim(), platform: platform.trim(), completed })
    .eq("id", id)
    .eq("user_id", req.authUser!.id)
    .select(gameResponseFields)
    .maybeSingle();

  if (error) {
    next(error);
    return;
  }

  if (!data) {
    res.status(404).json({ error: "Game not found" });
    return;
  }

  res.status(200).json(data);
});

app.delete("/games/:id", async (req, res, next) => {
  const id = parseGameId(req.params.id);

  if (id === null) {
    res.status(400).json({ error: "Invalid game ID" });
    return;
  }

  const { data, error } = await req.userDatabase!
    .from("games")
    .delete()
    .eq("id", id)
    .eq("user_id", req.authUser!.id)
    .select("id")
    .maybeSingle();

  if (error) {
    next(error);
    return;
  }

  if (!data) {
    res.status(404).json({ error: "Game not found" });
    return;
  }

  res.status(200).json({ message: "Game deleted successfully" });
});

app.use(
  (
    err: Error & { status?: number },
    _req: Request,
    res: Response,
    next: NextFunction
  ) => {
    if (res.headersSent) {
      next(err);
      return;
    }

    if (err.status === 400) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }

    if (err.status === 413) {
      res.status(413).json({ error: "Request body is too large" });
      return;
    }

    if (err.status === 415) {
      res.status(415).json({ error: "Unsupported request body encoding" });
      return;
    }

    // Parser and database errors can include request values.
    console.error("Unexpected API error");
    res.status(500).json({ error: "Internal server error" });
  }
);

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

export default app;
