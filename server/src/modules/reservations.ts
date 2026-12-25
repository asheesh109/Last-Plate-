import mongoose from "mongoose";
import { Donation, Activity, Reservation, Verification } from "../models.js";
import { conflict, found } from "../errors.js";
import {
  filters,
  type Input,
  type User,
  type Command,
  reason,
  checklist,
} from "../../../shared/contracts.js";
import { permit, ready, point } from "./organizations.js";
import { eligible, nearby } from "./matching.js";
const tx = <T>(fn: () => Promise<T>) => mongoose.connection.transaction(fn);
const live = { $expr: { $gt: ["$deadline", "$$NOW"] } };
const after = { returnDocument: "after" as const };
function record(
  d: { _id: unknown; title: string },
  actor: string,
  action: string,
  reason?: string,
) {
  return Activity.create({
    donation: String(d._id),
    title: d.title,
    actor,
    action,
    reason,
  });
}
export function create(u: User, input: Input) {
  permit(u, "donor");
  ready(u);
  return tx(async () => {
    const { lng, lat, ...data } = input;
    const d = await Donation.create({
      ...data,
      donor: u.owner,
      donorName: u.profile!.name,
      location: point(lng, lat),
    });
    await record(d, u.owner, "Listed");
    return d;
  });
}
export function reserve(u: User, id: string) {
  const criteria = eligible(u),
    p = u.profile!;
  return tx(async () => {
    const d = await Donation.findOneAndUpdate(
      {
        _id: id,
        ...criteria,
        ...live,
        location: {
          $geoWithin: { $centerSphere: [[p.lng, p.lat], p.radius / 6378.137] },
        },
      },
      { $set: { status: "RESERVED", ngo: u.owner, agency: p.name } },
      after,
    );
    if (!d) return conflict("This listing is no longer available or eligible.");
    const booking = await Reservation.create({
      donation: id,
      donor: d.donor,
      ngo: u.owner,
      state: "RESERVED",
    });
    d.reservation = booking.id;
    await d.save();
    await record(d, u.owner, "Reserved");
    return d;
  });
}
export async function expire() {
  const stale = await Donation.find({
    status: { $in: ["AVAILABLE", "RESERVED"] },
    deadline: { $lte: new Date() },
  })
    .select("_id")
    .limit(100)
    .lean();
  for (const row of stale)
    await tx(async () => {
      const d = await Donation.findOneAndUpdate(
        {
          _id: row._id,
          status: { $in: ["AVAILABLE", "RESERVED"] },
          deadline: { $lte: new Date() },
        },
        { $set: { status: "EXPIRED" } },
        after,
      );
      if (!d) return;
      if (d.reservation)
        await Reservation.updateOne(
          { _id: d.reservation },
          { $set: { active: false, state: "EXPIRED" } },
        );
      await record(d, "system", "Pickup deadline passed");
    });
  return stale.length;
}
export async function refresh() {
  while ((await expire()) === 100) {
    continue;
  }
}
const labels = {
  verify: "Checklist completed",
  handover: "Handover confirmed",
  pickup: "Collected",
  distribute: "Distribution confirmed",
  cancel: "Cancelled by donor",
  release: "Reservation released",
  reject: "Rejected at collection",
  fail: "Collection failed",
  suspend: "Suspended by administrator",
  dismiss: "Report reviewed",
  report: "Listing reported",
};
export function transition(
  u: User,
  id: string,
  action: Command,
  body: unknown,
) {
  ready(u);
  if (action === "reserve") return reserve(u, id);
  return tx(async () => {
    const admin = action === "suspend" || action === "dismiss";
    const donor = action === "cancel" || action === "handover";
    permit(u, admin ? "admin" : donor ? "donor" : "ngo");
    const filter = {
      _id: id,
      ...(admin
        ? {}
        : donor
          ? { donor: u.owner }
          : action === "report"
            ? { $or: [{ ngo: u.owner }, { status: "AVAILABLE" as const }] }
            : { ngo: u.owner }),
    };
    const old = found(await Donation.findOne(filter));
    if (action === "report" && old.ngo !== u.owner)
      found((await nearby(u, filters.parse({}), id)).items[0]);
    const pending = ["AVAILABLE", "RESERVED"].includes(old.status);
    const message = [
      "report",
      "cancel",
      "reject",
      "fail",
      "suspend",
      "release",
      "dismiss",
    ].includes(action)
      ? reason.parse(body).reason
      : undefined;
    const update: Record<string, unknown> = {};
    const unset: Record<string, 1> = {};
    if (action === "dismiss") {
      if (!old.reported) conflict("No outstanding report");
      update.reported = false;
      unset.reportReason = 1;
    } else if (action === "report") {
      if (!pending || old.reported) conflict("This listing cannot be reported");
      update.reported = true;
      update.reportReason = message;
    } else if (action === "suspend" || action === "cancel") {
      if (!pending || old.handoverAt)
        conflict("Cancellation is no longer available");
      update.status = "CANCELLED";
      if (admin) update.reported = false;
    } else if (action === "distribute") {
      if (old.status !== "PICKED_UP")
        conflict("Pickup must be confirmed first");
      update.status = "DISTRIBUTED";
    } else {
      if (old.status !== "RESERVED")
        conflict("A current reservation is required");
      switch (action) {
        case "verify":
          if (old.verifiedAt) conflict("Already reviewed");
          await Verification.create({
            ...checklist.parse(body),
            donation: id,
            ngo: u.owner,
            reservation: found(old.reservation),
          });
          update.verifiedAt = new Date();
          break;
        case "handover":
          if (!old.verifiedAt || old.handoverAt)
            conflict("A new completed checklist is required");
          update.handoverAt = new Date();
          break;
        case "pickup":
          if (!old.handoverAt || !old.verifiedAt)
            conflict("Wait for verified donor handover");
          update.status = "PICKED_UP";
          break;
        case "release":
          if (old.handoverAt) conflict("Handover already confirmed");
          update.status = "AVAILABLE";
          Object.assign(unset, {
            reservation: 1,
            ngo: 1,
            agency: 1,
            verifiedAt: 1,
          });
          break;
        case "reject":
        case "fail":
          update.status = "REJECTED";
          break;
      }
    }
    const d = await Donation.findOneAndUpdate(
      {
        ...filter,
        status: old.status,
        ...(pending && action !== "dismiss" && live),
      },
      { $set: update, $unset: unset },
      after,
    );
    if (!d) return conflict("Pickup deadline passed or listing changed");
    if (old.reservation && update.status) {
      const result = await Reservation.updateOne(
        { _id: old.reservation, active: true },
        {
          $set: {
            state: action === "release" ? "RELEASED" : update.status,
            active: update.status === "PICKED_UP",
            reason: message,
          },
        },
      );
      if (!result.matchedCount) conflict("Reservation already closed");
    }
    await record(d, u.owner, labels[action], message);
    return { _id: id, status: d.status };
  });
}
