import express, {
  type Request,
  type Response,
  type ErrorRequestHandler,
} from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import { pino } from "pino";
import { z } from "zod";
import * as c from "../../shared/contracts.js";
import * as actions from "./modules/reservations.js";
import { onboard, approve } from "./modules/organizations.js";
import { nearby } from "./modules/matching.js";
import { metrics } from "./modules/analytics.js";
import * as read from "./modules/donations.js";
import { authenticate, session, cookie, logout } from "./auth.js";
import { env } from "./config.js";
import { Failure } from "./errors.js";
export const log = pino({ level: env.NODE_ENV === "test" ? "silent" : "info" });
export const app = express();
const api = express.Router();
function ok(res: Response, data: unknown, status = 200) {
  res
    .status(status)
    .json({ success: true, data, message: "Operation completed successfully" });
}
app.use(
  helmet(),
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    res.on("finish", () =>
      log.info({
        method: req.method,
        route: req.route?.path,
        status: res.statusCode,
      }),
    );
    if (
      (req.headers.origin && req.headers.origin !== env.ORIGIN) ||
      (!["GET", "HEAD"].includes(req.method) &&
        (req.headers.origin !== env.ORIGIN || !req.is("application/json")))
    )
      throw new Failure(403, "ORIGIN", "Use the application origin and JSON");
    next();
  },
  express.json({ limit: "24kb" }),
  cookieParser(),
);
app.use("/api/v1", api);
api.get("/health", async (_, res) => {
  if (
    mongoose.connection.readyState !== 1 ||
    !(await mongoose.connection.db!.admin().command({ hello: 1 }))
      .isWritablePrimary
  )
    throw new Failure(503, "UNAVAILABLE", "Database unavailable");
  ok(res, { ready: true });
});
const limit = rateLimit({
  windowMs: 900000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(new Failure(429, "RATE_LIMIT", "Try again later")),
});

for (const method of ["login", "register"]) {
  api.post("/auth/" + method, limit, async (req, res) => {
    const signup = method === "register";
    const { token, user } = await authenticate(
      (signup ? c.register : c.credentials).parse(req.body),
      signup,
    );
    res.cookie("plate", token, { ...cookie, maxAge: 28800000 });
    ok(res, user, signup ? 201 : 200);
  });
}
api.use(async (req, res, next) => {
  res.locals.user = await session(req.cookies.plate);
  next();
});
api.get("/auth/me", (_, res) => ok(res, res.locals.user));
api.post("/auth/logout", async (_, res) => {
  await logout(res.locals.user.owner);
  res.clearCookie("plate", cookie);
  ok(res, {});
});
function handle(fn: (u: c.User, r: Request) => Promise<unknown>, code = 200) {
  return async (req: Request, res: Response) =>
    ok(res, await fn(res.locals.user, req), code);
}
const id = (r: Request) => c.id.parse(r.params.id);
api.post(
  "/organizations",
  handle((u, r) => onboard(u, c.profile.parse(r.body)), 201),
);
api.get(
  "/organizations",
  handle((u, r) => read.organizations(u, c.page.parse(r.query))),
);
api.post(
  "/organizations/:id/verify",
  handle((u, r) => approve(u, id(r))),
);
api.get(
  "/donations",
  handle((u, r) => read.list(u, c.filters.parse(r.query))),
);
api.post(
  "/donations",
  handle((u, r) => actions.create(u, c.donation.parse(r.body)), 201),
);
api.get(
  "/donations/nearby",
  handle((u, r) => nearby(u, c.filters.parse(r.query))),
);
api.get(
  "/donations/:id",
  handle((u, r) => read.detail(u, id(r))),
);
api.get(
  "/donations/:id/activities",
  handle((u, r) => read.history(u, id(r), c.page.parse(r.query))),
);
for (const cmd of c.commands)
  api.post(
    "/donations/:id/" + cmd,
    handle((u, r) => actions.transition(u, id(r), cmd, r.body)),
  );
api.get(
  "/reservations",
  handle((u, r) => read.bookings(u, c.page.parse(r.query))),
);
api.get(
  "/activities",
  handle((u) => read.recent(u)),
);
api.get(
  "/analytics",
  handle((u) => metrics(u)),
);
app.use(() => {
  throw new Failure(404, "NOT_FOUND", "Route not found");
});
const errors: ErrorRequestHandler = (err, _req, res, _next) => {
  void _next;
  const invalid = err instanceof z.ZodError;
  const result =
    err instanceof Failure
      ? err
      : invalid || err.status === 400
        ? new Failure(400, "VALIDATION_ERROR", "Invalid request")
        : err.status === 413
          ? new Failure(413, "TOO_LARGE", "Request too large")
          : err.code === 11000
            ? new Failure(
                409,
                "DUPLICATE",
                "Email, profile or reservation already exists",
              )
            : err.name?.startsWith("Mongo") ||
                mongoose.connection.readyState !== 1
              ? new Failure(503, "UNAVAILABLE", "Database unavailable")
              : new Failure(500, "INTERNAL", "Something went wrong");
  if (result.status >= 500)
    log.error({ type: err.name, status: result.status });
  res.status(result.status).json({
    success: false,
    error: {
      code: result.code,
      message: result.message,
      details: invalid
        ? err.issues.map((x: z.core.$ZodIssue) => ({
            path: x.path,
            message: x.message,
          }))
        : [],
    },
  });
};
app.use(errors);
