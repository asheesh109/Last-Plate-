import { Donation, Activity, Organization, Reservation } from "../models.js";
import { found } from "../errors.js";
import { type User, filters } from "../../../shared/contracts.js";
import { ready, permit } from "./organizations.js";
import { type Filters, nearby, paginate, search } from "./matching.js";
import { refresh } from "./reservations.js";
export function scope(u: User) {
  ready(u);
  return u.role === "admin"
    ? {}
    : u.role === "donor"
      ? { donor: u.owner }
      : { ngo: u.owner };
}
export function needs() {
  return {
    $or: [
      { status: { $in: ["EXPIRED", "REJECTED"] } },
      { reported: true },
      { status: "RESERVED", verifiedAt: { $ne: null }, handoverAt: null },
      {
        status: { $in: ["AVAILABLE", "RESERVED"] },
        deadline: { $lt: new Date(Date.now() + 3600000) },
      },
    ],
  };
}
export async function list(u: User, f: Filters) {
  const access = scope(u);
  await refresh();
  const views = {
    all: {},
    active: { status: { $in: ["AVAILABLE", "RESERVED", "PICKED_UP"] } },
    reserved: { status: "RESERVED" },
    completed: { status: "DISTRIBUTED" },
    attention: needs(),
    reported: { reported: true },
    failed: { status: { $in: ["CANCELLED", "REJECTED", "EXPIRED"] } },
  };
  return (
    await Donation.aggregate([
      { $match: { ...access, ...views[f.view], ...search(f) } },
      { $sort: { updatedAt: -1, _id: -1 } },
      { $unset: u.role === "admin" ? ["__v"] : ["__v", "reportReason"] },
      ...paginate(f),
    ])
  )[0];
}
export async function detail(u: User, id: string) {
  const access = scope(u);
  await refresh();
  const d = await Donation.findOne({ _id: id, ...access })
    .select(u.role === "admin" ? "-__v" : "-__v -reportReason")
    .lean();
  if (d) return d;
  if (u.role === "ngo")
    return found((await nearby(u, filters.parse({}), id)).items[0]);
  return found(null);
}
export async function history(
  u: User,
  id: string,
  f: Pick<Filters, "page" | "limit">,
) {
  const item = await detail(u, id);
  return (
    await Activity.aggregate([
      { $match: { donation: id } },
      { $sort: { at: -1, _id: -1 } },
      {
        $project: {
          title: 1,
          at: 1,
          action: 1,
          donation: 1,
          ...(u.role === "admin"
            ? { reason: 1 }
            : item.instructions && u.role === "donor"
              ? {
                  reason: {
                    $cond: [
                      {
                        $or: [
                          { $eq: ["$action", "Listing reported"] },
                          { $eq: ["$action", "Report reviewed"] },
                        ],
                      },
                      "$$REMOVE",
                      "$reason",
                    ],
                  },
                }
              : {}),
        },
      },
      ...paginate(f),
    ])
  )[0];
}
export async function organizations(
  u: User,
  f: Pick<Filters, "page" | "limit">,
) {
  permit(u, "admin");
  return (
    await Organization.aggregate([
      { $match: { role: "ngo" } },
      { $sort: { verified: 1, createdAt: -1 } },
      ...paginate(f),
    ])
  )[0];
}
export async function bookings(u: User, f: Pick<Filters, "page" | "limit">) {
  const access = scope(u);
  await refresh();
  return (
    await Reservation.aggregate([
      { $match: access },
      { $sort: { createdAt: -1 } },
      { $set: { ref: { $toObjectId: "$donation" } } },
      {
        $lookup: {
          from: "donations",
          localField: "ref",
          foreignField: "_id",
          as: "item",
          pipeline: [{ $project: { title: 1 } }],
        },
      },
      { $set: { title: { $first: "$item.title" } } },
      { $unset: ["ref", "item"] },
      ...paginate(f),
    ])
  )[0];
}
export async function recent(u: User) {
  permit(u, "donor", "admin");
  return Donation.aggregate([
    { $match: scope(u) },
    { $sort: { updatedAt: -1 } },
    { $limit: 5 },
    { $set: { key: { $toString: "$_id" } } },
    {
      $lookup: {
        from: "activities",
        localField: "key",
        foreignField: "donation",
        as: "events",
        pipeline: [
          { $sort: { at: -1 } },
          { $limit: 1 },
          { $project: { title: 1, donation: 1, action: 1, at: 1 } },
        ],
      },
    },
    { $unwind: "$events" },
    { $replaceWith: "$events" },
  ]);
}
