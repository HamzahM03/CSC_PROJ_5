import type { RequestHandler } from "express";
import type { User } from "@supabase/supabase-js";
import { createAuthClient, createUserDatabase } from "./supabase.js";

declare module "express-serve-static-core" {
  interface Request {
    authUser?: { id: User["id"]; email: NonNullable<User["email"]> | null };
    userDatabase?: ReturnType<typeof createUserDatabase>;
  }
}

function isUnauthorized(status: number | undefined): boolean {
  return status === 400 || status === 401 || status === 403 || status === 404 || status === 422;
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  res.set("Cache-Control", "no-store");

  // Accept a single Bearer authorization header and reject ambiguous credentials.
  const headers = req.headersDistinct.authorization ?? [];
  const token = headers.length === 1
    ? /^Bearer +([A-Za-z0-9._~+/-]+=*)$/i.exec(headers[0])?.[1]
    : undefined;

  if (!token) {
    res.set("WWW-Authenticate", "Bearer").status(401).json({ error: "Bearer access token required" });
    return;
  }

  try {
    // Verify the supplied token with Supabase on an isolated client.
    const { data, error } = await createAuthClient().auth.getUser(token);

    if (error && !isUnauthorized(error.status)) {
      res.status(503).json({ error: "Authentication service unavailable" });
      return;
    }

    if (error || !data.user?.id) {
      res.set("WWW-Authenticate", 'Bearer error="invalid_token"')
        .status(401).json({ error: "Invalid or expired access token" });
      return;
    }

    // Expose the verified identity and a database client scoped to this token.
    req.userDatabase = createUserDatabase(token);
    req.authUser = { id: data.user.id, email: data.user.email ?? null };
  } catch {
    res.status(503).json({ error: "Authentication service unavailable" });
    return;
  }

  next();
};
