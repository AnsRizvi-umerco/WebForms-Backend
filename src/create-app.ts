import type { NextFunction, Request, Response } from "express";
import express from "express";
import { API_BASE_PATH } from "@/constants/api";
import { attachAuth, bindOperationsPool } from "@/middleware/auth";
import { errorHandler } from "@/middleware/errorHandler";
import v1Routes from "@/routes/v1/index";
import webhooksRoutes from "@/routes/v1/webhooks.routes";
import inboundRoutes from "@/routes/v1/inbound.routes";

function openCors(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
  } else {
    res.setHeader("Access-Control-Allow-Origin", "*");
  }

  const requestedHeaders = req.headers["access-control-request-headers"];
  res.setHeader(
    "Access-Control-Allow-Headers",
    typeof requestedHeaders === "string" && requestedHeaders.trim()
      ? requestedHeaders
      : "Content-Type, Authorization, If-None-Match, If-Match, Accept, Cache-Control"
  );
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Expose-Headers", "ETag");
  res.setHeader("Access-Control-Max-Age", "86400");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  next();
}

export function createApp() {
  const app = express();
  app.disable("etag");
  app.use(openCors);

  app.get("/health", (_req, res) => {
    res.json({ ok: true, version: "v1" });
  });

  app.use(
    `${API_BASE_PATH}/webhooks`,
    express.raw({ type: "application/json" }),
    (req, _res, next) => {
      if (Buffer.isBuffer(req.body)) {
        req.body = req.body.toString("utf8");
      }
      next();
    },
    webhooksRoutes
  );

  app.use(
    `${API_BASE_PATH}/inbound`,
    express.json({ limit: "2mb" }),
    express.text({ type: "text/plain", limit: "2mb" }),
    inboundRoutes
  );

  app.use(express.json({ limit: "2mb" }));
  app.use(express.text({ type: "text/plain", limit: "2mb" }));

  app.use(attachAuth);
  app.use(bindOperationsPool);
  app.use(API_BASE_PATH, v1Routes);

  app.use(errorHandler);

  return app;
}
