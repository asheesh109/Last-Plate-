import { Donation, Reservation, Organization } from "../models.js";
import { conversion, type User } from "../../../shared/contracts.js";
import { scope, needs } from "./donations.js";
import { refresh } from "./reservations.js";
export async function metrics(u: User) {
  const access = scope(u);
  await refresh();
  const [[m], attempts, organizations] = await Promise.all([
    Donation.aggregate([
      { $match: access },
      {
        $facet: {
          groups: [
            {
              $group: {
                _id: "$status",
                count: { $sum: 1 },
                servings: { $sum: "$servings" },
              },
            },
          ],
          attention: [{ $match: needs() }, { $count: "n" }],
          donors: [
            {
              $match: {
                status: { $in: ["AVAILABLE", "RESERVED", "PICKED_UP"] },
              },
            },
            { $group: { _id: "$donor" } },
            { $count: "n" },
          ],
        },
      },
    ]),
    Reservation.countDocuments(access),
    Organization.countDocuments({ role: "ngo", verified: true }),
  ]);
  const counts: Record<string, number> = {};
  let servings = 0;
  for (const g of m.groups) {
    counts[g._id] = g.count;
    if (g._id === "DISTRIBUTED") servings = g.servings;
  }
  const rescues = counts.DISTRIBUTED || 0;
  return {
    rescues,
    servings,
    attempts,
    rate: conversion(rescues, attempts),
    organizations,
    donors: m.donors[0]?.n ?? 0,
    expired: counts.EXPIRED || 0,
    cancelled: counts.CANCELLED || 0,
    active:
      (counts.AVAILABLE || 0) +
      (counts.RESERVED || 0) +
      (counts.PICKED_UP || 0),
    reserved: counts.RESERVED || 0,
    attention: m.attention[0]?.n ?? 0,
  };
}
