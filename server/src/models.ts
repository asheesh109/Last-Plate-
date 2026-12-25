import mongoose, { Schema, model } from "mongoose";
import { states, categories, diets } from "../../shared/contracts.js";
mongoose.set("transactionAsyncLocalStorage", true);
const str = {
  type: String,
  required: true as const,
  trim: true,
  maxlength: 500,
};
const count = { type: Number, required: true as const, min: 1, max: 100000 };
const point = {
  type: { type: String, enum: ["Point"], required: true as const },
  coordinates: {
    type: [Number],
    required: true as const,
    validate: (v: number[]) =>
      v.length === 2 && Math.abs(v[0]) <= 180 && Math.abs(v[1]) <= 90,
  },
};
const stamp = { timestamps: true } as const;
export const User = model(
  "User",
  new Schema(
    {
      email: { ...str, unique: true },
      hash: { ...str, select: false },
      version: { type: Number, default: 0 },
      role: { ...str, enum: ["donor", "ngo", "admin"] },
    },
    stamp,
  ),
);
export const Organization = model(
  "Organization",
  new Schema(
    {
      owner: { ...str, unique: true },
      name: str,
      area: str,
      role: { ...str, enum: ["donor", "ngo"] },
      location: point,
      capacity: count,
      radius: { type: Number, required: true, min: 0, max: 200 },
      preferences: [{ type: String, enum: categories }],
      verified: { type: Boolean, default: false },
      reviewedBy: String,
      reviewedAt: Date,
    },
    stamp,
  ),
);
const schema = new Schema(
  {
    donor: str,
    donorName: str,
    title: str,
    description: str,
    category: { ...str, enum: categories },
    diet: { ...str, enum: diets },
    servings: count,
    prepared: { type: Date, required: true },
    deadline: { type: Date, required: true },
    handling: str,
    storage: str,
    packaging: str,
    allergens: str,
    instructions: str,
    area: str,
    location: point,
    status: { ...str, enum: states, default: "AVAILABLE" },
    ngo: String,
    agency: String,
    reservation: String,
    verifiedAt: Date,
    handoverAt: Date,
    reported: { type: Boolean, default: false },
    reportReason: String,
  },
  stamp,
);
schema.index({ location: "2dsphere", status: 1 });
schema.index({ donor: 1, updatedAt: -1 });
schema.index({ ngo: 1, updatedAt: -1 });
schema.index({ status: 1, deadline: 1 });
export const Donation = model("Donation", schema);
const reservations = new Schema(
  {
    donation: str,
    ngo: str,
    donor: str,
    state: {
      ...str,
      enum: [
        "RESERVED",
        "PICKED_UP",
        "DISTRIBUTED",
        "RELEASED",
        "REJECTED",
        "CANCELLED",
        "EXPIRED",
      ],
    },
    active: { type: Boolean, default: true },
    reason: String,
  },
  stamp,
);
reservations.index(
  { donation: 1 },
  { unique: true, partialFilterExpression: { active: true } },
);
reservations.index({ ngo: 1, createdAt: -1 });
export const Reservation = model("Reservation", reservations);
export const Verification = model(
  "Verification",
  new Schema(
    {
      reservation: { ...str, unique: true },
      ngo: str,
      donation: str,
      handling: Boolean,
      packaging: Boolean,
      allergens: Boolean,
      procedure: Boolean,
    },
    stamp,
  ),
  "verification_records",
);
const events = new Schema(
  {
    donation: str,
    title: str,
    actor: str,
    action: str,
    reason: String,
    at: { type: Date, default: Date.now },
  },
  stamp,
);
events.index({ donation: 1, at: -1 });
export const Activity = model("Activity", events);
export const database = "the_last_plate";
export async function connect(uri: string, dbName = database) {
  if (dbName !== database && !/^tlp_test_[a-f0-9-]+$/.test(dbName))
    throw Error("Unexpected database");
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 10000 });
  if (!(await mongoose.connection.db!.admin().command({ hello: 1 })).setName)
    throw Error("Replica set required");
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}
