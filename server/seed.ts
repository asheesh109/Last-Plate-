import { randomBytes } from "node:crypto";
import { writeFile, readFile } from "node:fs/promises";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { connect, User, Organization, Donation } from "./src/models.js";
import { env } from "./src/config.js";
import { identity, onboard } from "./src/modules/organizations.js";
import { create, transition } from "./src/modules/reservations.js";
import {
  categories,
  type User as Actor,
  type Role,
} from "../shared/contracts.js";
if (env.NODE_ENV === "production") throw Error("Development fixtures only");
await connect(env.MONGO_URI);
try {
  const names = [
    "Marigold Wedding Kitchen",
    "Harbour Table",
    "Belapur Community Pantry",
    "Vashi Food Collective",
    "Network Review",
  ];
  const handles = ["wedding", "restaurant", "pantry", "collective", "review"];
  const coordinates = [
    [73.035, 19.021],
    [72.875, 19.067],
    [73.043, 19.028],
    [72.998, 19.071],
    [0, 0],
  ];
  const actors: Actor[] = [];
  let passwords: Record<string, string>;
  try {
    passwords = JSON.parse(await readFile(".env.plate", "utf8"));
  } catch {
    passwords = Object.fromEntries(
      handles.map((h) => [
        h + "@example.test",
        randomBytes(18).toString("base64url"),
      ]),
    );
    await writeFile(".env.plate", JSON.stringify(passwords, null, 2), {
      flag: "wx",
      mode: 0o600,
    });
  }
  for (const [i, name] of names.entries()) {
    const email = handles[i] + "@example.test",
      role: Role = i === 4 ? "admin" : i < 2 ? "donor" : "ngo";
    let user = await User.findOne({ email }).select("+hash");
    if (!user)
      user = await User.create({
        role,
        email,
        hash: await bcrypt.hash(passwords[email], 12),
      });
    if (
      user.role !== role ||
      !(await bcrypt.compare(passwords[email], user.hash))
    )
      throw Error("Fixture account mismatch");
    let actor = await identity(user.id, email, role);
    if (role !== "admin" && !actor.profile) {
      const [lng, lat] = coordinates[i];
      await onboard(actor, {
        name,
        area: ["CBD Belapur", "Kurla", "Belapur", "Vashi"][i],
        lng,
        lat,
        radius: 40,
        capacity: 300,
        preferences: [...categories],
      });
      if (role === "ngo")
        await Organization.updateOne(
          { owner: user.id },
          { verified: true, reviewedAt: new Date(), reviewedBy: "fixture" },
        );
      actor = await identity(user.id, email, role);
    }
    actors.push(actor);
  }
  const titles = [
    "Wedding lunch · vegetable pulao",
    "Whole wheat rolls",
    "Fresh orchard fruit",
    "Sealed rice packets",
    "Lentil dal and rice",
    "Seasonal vegetables",
    "Community dinner",
  ];
  for (const [i, title] of titles.entries()) {
    const donor = actors[i === 3 || i === 5 ? 1 : 0];
    if (await Donation.exists({ donor: donor.owner, title })) continue;
    const [lng, lat] = [
      coordinates[0],
      [73.025, 19.045],
      [73.01, 19.06],
      coordinates[1],
      [73.07, 19.035],
      [72.92, 19.04],
      [73.038, 19.03],
    ][i];
    const d = await create(donor, {
      title,
      category: categories[[0, 2, 3, 1, 0, 3, 0][i]],
      diet: "Vegetarian",
      servings: [100, 60, 45, 120, 80, 50, 70][i],
      area: [
        "CBD Belapur",
        "Nerul",
        "Seawoods",
        "Kurla",
        "Kharghar",
        "Chembur",
        "Belapur",
      ][i],
      lng,
      lat,
      description:
        "Fictional collection for a demonstration. No real food is offered.",
      handling: "Packed by the kitchen team after preparation.",
      storage:
        "Held in the kitchen collection area. Verify conditions on arrival.",
      packaging: "Closed food containers",
      allergens:
        "Full allergen information unavailable. Confirm with the kitchen.",
      instructions: "Demo only · meet the coordinator at the service entrance.",
      prepared: new Date(Date.now() - 1800000).toISOString(),
      deadline: new Date(
        Date.now() + [6, 10, 15, 36, 8, 16, 5][i] * 3600000,
      ).toISOString(),
    });
    if (i >= 4) {
      const ngo = actors[i === 5 ? 3 : 2];
      await transition(ngo, d.id, "reserve", {});
      if (i !== 6) {
        await transition(ngo, d.id, "verify", {
          handling: true,
          packaging: true,
          allergens: true,
          procedure: true,
        });
        await transition(donor, d.id, "handover", {});
        await transition(ngo, d.id, "pickup", {});
        await transition(ngo, d.id, "distribute", {});
      }
    }
  }
  console.log(
    "Fictional profiles and rescue records ready in",
    mongoose.connection.name,
  );
} finally {
  await mongoose.disconnect();
}
