import { Types, type PipelineStage } from "mongoose";
import type { z } from "zod";
import type { filters, User } from "../../../shared/contracts.js";
import { Donation } from "../models.js";
import { permit, point, ready } from "./organizations.js";
export type Filters = z.infer<typeof filters>;
export function eligible(u: User) {
  permit(u, "ngo");
  ready(u);
  const p = u.profile!;
  return {
    status: "AVAILABLE" as const,
    deadline: { $gt: new Date() },
    servings: { $lte: p.capacity },
    category: { $in: p.preferences },
  };
}
export const redact: PipelineStage[] = [
  {
    $set: {
      location: {
        type: { $literal: "Point" },
        coordinates: [
          { $round: [{ $arrayElemAt: ["$location.coordinates", 0] }, 2] },
          { $round: [{ $arrayElemAt: ["$location.coordinates", 1] }, 2] },
        ],
      },
    },
  },
  { $unset: ["instructions", "donor", "reportReason", "reservation", "__v"] },
];
export function search(f: Filters) {
  const query = f.q
    ? { title: new RegExp(f.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }
    : {};
  return {
    ...query,
    ...(f.diet && { diet: f.diet }),
    ...(f.category && { category: f.category }),
    ...(f.min && { servings: { $gte: f.min } }),
    ...(f.hours && {
      deadline: { $lte: new Date(Date.now() + f.hours * 3600000) },
    }),
  };
}
export function paginate(f: Pick<Filters, "page" | "limit">): PipelineStage[] {
  return [
    {
      $facet: {
        items: [{ $skip: (f.page - 1) * f.limit }, { $limit: f.limit }],
        total: [{ $count: "n" }],
      },
    },
    {
      $set: {
        total: { $ifNull: [{ $first: "$total.n" }, 0] },
        page: { $literal: f.page },
        limit: { $literal: f.limit },
      },
    },
    { $set: { pages: { $ceil: { $divide: ["$total", f.limit] } } } },
  ];
}
export async function nearby(u: User, f: Filters, id?: string) {
  const base = eligible(u),
    p = u.profile!,
    meters = Math.min(f.radius ?? p.radius, p.radius) * 1000;
  const query = {
    $and: [base, search(f), id ? { _id: new Types.ObjectId(id) } : {}],
  };
  return (
    await Donation.aggregate([
      {
        $geoNear: {
          near: point(p.lng, p.lat),
          spherical: true,
          maxDistance: meters,
          distanceField: "meters",
          query,
        },
      },
      {
        $set: {
          score: {
            $round: [
              {
                $add: [
                  {
                    $multiply: [
                      50,
                      {
                        $subtract: [
                          1,
                          { $divide: ["$meters", p.radius * 1000] },
                        ],
                      },
                    ],
                  },
                  {
                    $multiply: [
                      30,
                      {
                        $divide: [
                          1,
                          {
                            $add: [
                              1,
                              {
                                $max: [
                                  0,
                                  {
                                    $divide: [
                                      { $subtract: ["$deadline", "$$NOW"] },
                                      3600000,
                                    ],
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  { $multiply: [20, { $divide: ["$servings", p.capacity] }] },
                ],
              },
              1,
            ],
          },
          distance: { $round: [{ $divide: ["$meters", 1000] }, 1] },
        },
      },
      { $unset: "meters" },
      ...redact,
      { $sort: { score: -1, deadline: 1, _id: 1 } },
      ...paginate(f),
    ])
  )[0];
}
