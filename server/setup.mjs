import { readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
const template = await readFile(".env.example", "utf8");
await writeFile(
  ".env",
  template.replace(
    "JWT_SECRET=",
    "JWT_SECRET=" + randomBytes(48).toString("hex"),
  ),
  { flag: "wx" },
);
console.log("Created local .env");
