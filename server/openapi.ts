import { writeFile } from "node:fs/promises";
import { z } from "zod";
import * as c from "../shared/contracts.js";
const paths: Record<string, Record<string, unknown>> = {};
const schema = (value: z.ZodType) =>
  z.toJSONSchema(value, { io: "input", unrepresentable: "any" });
function route(
  method: string,
  path: string,
  summary: string,
  input?: z.ZodType,
  code = 200,
  publicRoute = false,
) {
  const parameters: unknown[] = path.includes("{id}")
    ? [{ name: "id", in: "path", required: true, schema: schema(c.id) }]
    : [];
  if (method === "get" && input) {
    const query = schema(input);
    for (const [name, field] of Object.entries(query.properties ?? {}))
      parameters.push({
        name,
        in: "query",
        required: query.required?.includes(name) ?? false,
        schema: field,
      });
  }
  const body =
    method === "get"
      ? undefined
      : {
          required: true,
          content: {
            "application/json": { schema: schema(input ?? z.strictObject({})) },
          },
        };
  const entry = (paths[path] ??= {});
  entry[method] = {
    summary,
    parameters,
    security: publicRoute ? [] : [{ session: [] }],
    requestBody: body,
    responses: {
      [code]: {
        description: "Success",
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["success", "data", "message"],
              properties: {
                success: { const: true },
                data: { type: "object" },
                message: { type: "string" },
              },
            },
          },
        },
      },
      default: {
        description: "See docs/api.md for error codes",
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["success", "error"],
              properties: {
                success: { const: false },
                error: {
                  type: "object",
                  required: ["code", "message", "details"],
                },
              },
            },
          },
        },
      },
    },
  };
}
route("get", "/health", "Check primary", undefined, 200, true);
route(
  "post",
  "/auth/register",
  "Create user and session",
  c.register,
  201,
  true,
);
route("post", "/auth/login", "Sign in", c.credentials, 200, true);
route("get", "/auth/me", "Get current user");
route("post", "/auth/logout", "Revoke sessions");

route("post", "/organizations", "Create own profile", c.profile, 201);
route("get", "/organizations", "List rescue profiles", c.page);
route("post", "/organizations/{id}/verify", "Approve an organization");
route("get", "/donations", "List visible donations", c.filters);
route("get", "/donations/nearby", "Rank nearby eligible donations", c.filters);
route("post", "/donations", "Publish donation", c.donation, 201);
route("get", "/donations/{id}", "Read donation");
route("get", "/donations/{id}/activities", "View timeline", c.page);
for (const command of c.commands)
  route(
    "post",
    "/donations/{id}/" + command,
    command,
    command === "verify"
      ? c.checklist
      : [
            "reject",
            "fail",
            "cancel",
            "release",
            "report",
            "dismiss",
            "suspend",
          ].includes(command)
        ? c.reason
        : undefined,
  );
route("get", "/reservations", "List reservation attempts", c.page);
route("get", "/activities", "Latest activity on recent donations");
route("get", "/analytics", "View impact");
await writeFile(
  "docs/openapi.json",
  JSON.stringify(
    {
      openapi: "3.1.0",
      info: { title: "The Last Plate", version: "1.0.0" },
      servers: [{ url: "/api/v1" }],
      components: {
        securitySchemes: {
          session: { type: "apiKey", in: "cookie", name: "plate" },
        },
      },
      paths,
    },
    null,
    2,
  ) + "\n",
);
