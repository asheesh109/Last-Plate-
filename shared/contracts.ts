import { z } from "zod";
export const roles = ["donor", "ngo"] as const;
export const categories = [
  "Cooked meals",
  "Packaged food",
  "Bakery products",
  "Fruits and vegetables",
] as const;
export const diets = ["Vegetarian", "Non-vegetarian"] as const;
export const states = [
  "AVAILABLE",
  "RESERVED",
  "PICKED_UP",
  "DISTRIBUTED",
  "CANCELLED",
  "REJECTED",
  "EXPIRED",
] as const;
export const id = z.string().regex(/^[a-f0-9]{24}$/);
export const credentials = z.strictObject({
  email: z.email().max(254).toLowerCase(),
  password: z
    .string()
    .min(10, "Use at least 10 characters")
    .max(72)
    .refine(
      (p) => new TextEncoder().encode(p).length <= 72,
      "Use up to 72 bytes",
    ),
});
export const register = credentials.extend({ role: z.enum(roles) });
const text = z.string().trim().min(1, "Required").max(500);
export const coords = {
  lng: z.number().min(-180).max(180),
  lat: z.number().min(-90).max(90),
};
export const profile = z.strictObject({
  name: text.max(90),
  area: text.max(80),
  ...coords,
  capacity: z.number().int().positive().max(100000),
  radius: z.number().positive().max(200),
  preferences: z.array(z.enum(categories)).min(1).max(4),
});
export const donation = z
  .strictObject({
    title: text.max(100),
    description: text,
    category: z.enum(categories),
    diet: z.enum(diets),
    servings: z.number().int().positive().max(100000),
    prepared: z.iso.datetime({ offset: true }),
    deadline: z.iso.datetime({ offset: true }),
    storage: text,
    packaging: text,
    allergens: text,
    handling: text,
    instructions: text,
    area: text.max(80),
    ...coords,
  })
  .superRefine((d, ctx) => {
    if (Date.parse(d.prepared) > Date.now())
      ctx.addIssue({
        code: "custom",
        path: ["prepared"],
        message: "Preparation must be in the past",
      });
    if (
      Date.parse(d.deadline) <= Date.now() ||
      Date.parse(d.deadline) <= Date.parse(d.prepared)
    )
      ctx.addIssue({
        code: "custom",
        path: ["deadline"],
        message: "Choose a future deadline after preparation",
      });
  });
export const checklist = z.strictObject({
  handling: z.literal(true),
  packaging: z.literal(true),
  allergens: z.literal(true),
  procedure: z.literal(true),
});
export const reason = z.strictObject({ reason: text });
export const commands = [
  "reserve",
  "release",
  "cancel",
  "verify",
  "handover",
  "pickup",
  "distribute",
  "reject",
  "fail",
  "report",
  "suspend",
  "dismiss",
] as const;
export const page = z.strictObject({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});
export const filters = page.extend({
  q: text.max(80).optional(),
  category: z.enum(categories).optional(),
  diet: z.enum(diets).optional(),
  radius: z.coerce.number().positive().max(200).optional(),
  min: z.coerce.number().int().positive().optional(),
  hours: z.coerce.number().positive().max(1000).optional(),
  view: z
    .enum([
      "all",
      "active",
      "completed",
      "attention",
      "reported",
      "reserved",
      "failed",
    ])
    .default("all"),
});
export type Profile = z.infer<typeof profile>;
export type Input = z.infer<typeof donation>;
export type Role = "donor" | "ngo" | "admin";
export type User = {
  email: string;
  owner: string;
  role: Role;
  profile?: Profile & { verified: boolean };
};
export type Command = (typeof commands)[number];
export type State = (typeof states)[number];
export type Item = Omit<Input, "instructions" | "lng" | "lat"> & {
  instructions?: string;
  _id: string;
  donorName: string;
  agency?: string;
  status: State;
  location: { coordinates: [number, number] };
  distance?: number;
  score?: number;
  verifiedAt?: string;
  handoverAt?: string;
  reported?: boolean;
  reportReason?: string;
  released?: boolean;
  donor: string;
  ngo?: string;
  updatedAt: string;
};
export type List<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
};
export type EventRow = {
  _id: string;
  action: string;
  at: string;
  reason?: string;
  title: string;
  donation: string;
};
export type Metrics = {
  rescues: number;
  servings: number;
  donors: number;
  organizations: number;
  rate: number;
  expired: number;
  cancelled: number;
  attempts: number;
  active: number;
  reserved: number;
  attention: number;
};
export function timedOut(deadline: string, now = Date.now()) {
  return Date.parse(deadline) <= now;
}
export function conversion(done: number, attempts: number) {
  return attempts ? Math.round((done * 1000) / attempts) / 10 : 0;
}
