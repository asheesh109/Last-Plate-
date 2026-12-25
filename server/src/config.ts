import "dotenv/config";
import { z } from "zod";
export const env = z
  .object({
    PORT: z.coerce.number().int().positive().max(65535),
    ORIGIN: z.url().refine((v) => new URL(v).origin === v),
    MONGO_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
    JWT_SECRET: z.string().min(48),
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
  })
  .refine((v) => v.NODE_ENV !== "production" || v.ORIGIN.startsWith("https://"))
  .parse(process.env);
