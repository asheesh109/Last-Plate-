import { beforeAll, afterAll, it, expect } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { app } from "../server/src/app.js";
import { env } from "../server/src/config.js";
import {
  connect,
  User,
  Organization,
  Donation,
  Activity,
  Reservation,
  Verification,
} from "../server/src/models.js";
import { categories } from "../shared/contracts.js";
const db = "tlp_test_" + randomUUID().slice(0, 24);
const api = request(app);
function client(cookie = "") {
  const call = (path: string) => "/api/v1" + path;
  return {
    get: (p: string) => api.get(call(p)).set("Cookie", cookie),
    post: (p: string, b: object = {}) =>
      api.post(call(p)).set("Cookie", cookie).set("Origin", env.ORIGIN).send(b),
  };
}
const guest = client(),
  password = randomUUID();
async function signup(name: string, role = "ngo", lat = 19.023) {
  const email = name + "@example.test";
  const res = await guest
    .post("/auth/register", { email, password, role })
    .expect(201);
  const a = client(res.headers["set-cookie"][0].split(";")[0]);
  if (name === "admin") {
    await User.updateOne({ email }, { role: "admin" });
    return a;
  }
  await a
    .post("/organizations", {
      name,
      area: "Belapur",
      lng: 73.036,
      lat,
      preferences: categories,
      radius: 30,
      capacity: 150,
    })
    .expect(201);
  return a;
}
let donor: ReturnType<typeof client>,
  one: typeof donor,
  two: typeof donor,
  admin: typeof donor,
  far: typeof donor;
const input = {
  title: "Lunch",
  area: "Belapur",
  category: categories[0],
  diet: "Vegetarian",
  servings: 100,
  prepared: new Date(Date.now() - 60000).toISOString(),
  deadline: new Date(Date.now() + 3600000).toISOString(),
  lng: 73.035,
  lat: 19.021,
  description: "Rice",
  handling: "Packed at kitchen",
  allergens: "Unknown",
  packaging: "Boxes",
  storage: "Kitchen",
  instructions: "Private entrance",
};
const checks = {
  handling: true,
  allergens: true,
  packaging: true,
  procedure: true,
};
const make = async () =>
  "/donations/" +
  (await donor.post("/donations", input).expect(201)).body.data._id;
beforeAll(async () => {
  await connect(env.MONGO_URI, db);
  donor = await signup("donor", "donor");
  admin = await signup("admin");
  one = await signup("one");
  two = await signup("two");
  far = await signup("far", "ngo", 20);
  await one.get("/donations/nearby").expect(403);
  for (const org of await Organization.find({ role: "ngo" }))
    await admin.post("/organizations/" + org.id + "/verify").expect(200);
}, 60000);
afterAll(async () => {
  if (mongoose.connection.name === db) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}, 30000);
it("rejects anonymous, expired, injected, cross-origin and privileged requests", async () => {
  await guest.get("/health").expect(200);
  await guest.get("/analytics").expect(401);
  await client("plate=" + jwt.sign({}, env.JWT_SECRET, { expiresIn: -10 }))
    .get("/auth/me")
    .expect(401);
  await guest.post("/auth/login", { email: { $ne: null } }).expect(400);
  await guest
    .post("/auth/login", {})
    .set("Origin", "https://evil.invalid")
    .expect(403);
  await guest
    .post("/auth/register", {
      role: "admin",
      email: "x@example.test",
      password,
    })
    .expect(400);
  await guest
    .post("/auth/login", {
      email: "donor@example.test",
      password: randomUUID(),
    })
    .expect(401);
  await donor.get("/organizations").expect(403);
  await one.post("/donations", input).expect(403);
  await donor
    .post("/organizations/" + new mongoose.Types.ObjectId() + "/verify")
    .expect(403);
  await donor.get("/donations?page=0").expect(400);
});
it("validates declarations and applies geospatial, quantity and privacy filters", async () => {
  for (const invalid of [
    { lng: 185 },
    { lat: -91 },
    { storage: "" },
    { handling: " " },
    { servings: 0 },
    { allergens: "" },
    { deadline: "2020-01-01T00:00:00Z" },
  ])
    await donor.post("/donations", { ...input, ...invalid }).expect(400);
  const p = await make();
  const item = (await one.get("/donations/nearby?radius=3").expect(200)).body
    .data.items[0];
  expect(item.distance).toBeGreaterThan(0);
  expect(item.instructions).toBeUndefined();
  for (const q of [
    "radius=0.01",
    "min=101",
    "category=Packaged%20food",
    "hours=0.1",
  ])
    expect((await one.get("/donations/nearby?" + q)).body.data.total).toBe(0);
  await far.get(p).expect(404);
  await far.post(p + "/reserve").expect(409);
  await one.post(p + "/report", { reason: "Check packaging" }).expect(200);
  await one.post(p + "/suspend", { reason: "No" }).expect(403);
  await admin.post(p + "/suspend", { reason: "Review" }).expect(200);
});
it("gives one concurrent claimant the reservation and counts distribution exactly once", async () => {
  const p = await make(),
    id = p.split("/").pop();
  const results = await Promise.all(
    [one, two].map((a) => a.post(p + "/reserve")),
  );
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  const [winner, loser] = results[0].status === 200 ? [one, two] : [two, one];
  expect(await Reservation.countDocuments({ donation: id, active: true })).toBe(
    1,
  );
  await loser.get(p).expect(404);
  await loser.get(p + "/activities").expect(404);
  await loser.post(p + "/pickup").expect(404);
  await winner.post(p + "/distribute").expect(409);
  await winner.post(p + "/pickup").expect(409);
  await winner.post(p + "/verify", {}).expect(400);
  await donor.post(p + "/handover").expect(409);
  await winner.post(p + "/verify", checks).expect(200);
  await donor.post(p + "/handover").expect(200);
  await winner.post(p + "/pickup").expect(200);
  await winner.post(p + "/pickup").expect(409);
  await winner.post(p + "/distribute").expect(200);
  await winner.post(p + "/distribute").expect(409);
  expect(await Activity.countDocuments({ donation: id })).toBe(6);
  expect(await Verification.countDocuments({ donation: id })).toBe(1);
  for (const user of [winner, admin, donor])
    expect((await user.get("/analytics")).body.data).toMatchObject({
      servings: 100,
      rescues: 1,
      rate: 100,
    });
}, 45000);
it("releases then allows a new booking, rejects and records failed pickup", async () => {
  const p = await make();
  await one.post(p + "/reserve").expect(200);
  await one.post(p + "/release", { reason: "Transport" }).expect(200);
  await two.post(p + "/reserve").expect(200);
  await two.post(p + "/reject", { reason: "Damaged packaging" }).expect(200);
  await one.post(p + "/reserve").expect(409);
  const q = await make();
  await one.post(q + "/reserve").expect(200);
  await one.post(q + "/fail", { reason: "No access" }).expect(200);
  await donor
    .post((await make()) + "/cancel", { reason: "Withdrawn" })
    .expect(200);
});
it("blocks pickup and closes an active booking when time expires after handover", async () => {
  const path = await make(),
    donation = path.split("/").pop();
  await two.post(path + "/reserve").expect(200);
  await two.post(path + "/verify", checks).expect(200);
  await donor.post(path + "/handover").expect(200);
  await two.post(path + "/release", { reason: "Changed plans" }).expect(409);
  await Donation.updateOne({ _id: donation }, { deadline: new Date(0) });
  await two.post(path + "/pickup").expect(409);
  expect((await two.get(path)).body.data.status).toBe("EXPIRED");
  expect(await Reservation.countDocuments({ donation, active: true })).toBe(0);
  expect(
    await Activity.countDocuments({
      donation,
      action: "Pickup deadline passed",
    }),
  ).toBe(1);
});
it("enforces capacity both in the feed and on a direct reservation", async () => {
  const item = (
    await donor
      .post("/donations", { ...input, servings: 151, title: "Oversized lot" })
      .expect(201)
  ).body.data;
  expect((await two.get("/donations/nearby?q=Oversized")).body.data.total).toBe(
    0,
  );
  await two.post("/donations/" + item._id + "/reserve").expect(409);
});
it("enforces expiration before cleanup and revokes sessions", async () => {
  const p = await make();
  await Donation.updateOne(
    { _id: p.split("/").pop() },
    { deadline: new Date(0) },
  );
  await one.post(p + "/reserve").expect(409);
  expect((await donor.get(p)).body.data.status).toBe("EXPIRED");
  await one.post("/auth/logout").expect(200);
  await one.get("/auth/me").expect(401);
});
