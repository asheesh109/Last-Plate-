import { Organization } from "../models.js";
import { Failure, found } from "../errors.js";
import type { User, Role, Profile } from "../../../shared/contracts.js";
export function permit(user: User, ...roles: Role[]) {
  if (!roles.includes(user.role))
    throw new Failure(
      403,
      "FORBIDDEN",
      "This action is not available for your role",
    );
}
export function ready(user: User) {
  if (user.role !== "admin" && !user.profile)
    throw new Failure(403, "PROFILE", "Complete your profile first");
  if (user.role === "ngo" && !user.profile?.verified)
    throw new Failure(403, "PENDING", "Organization review is pending");
}
export const point = (lng: number, lat: number) => ({
  type: "Point" as const,
  coordinates: [lng, lat] as [number, number],
});
export async function identity(
  owner: string,
  email: string,
  role: Role,
): Promise<User> {
  const org = await Organization.findOne({ owner }).lean();
  const profile = org
    ? {
        name: org.name,
        area: org.area,
        capacity: org.capacity,
        radius: org.radius,
        preferences: org.preferences,
        verified: org.verified,
        lng: org.location!.coordinates[0],
        lat: org.location!.coordinates[1],
      }
    : undefined;
  return { owner, email, role, profile };
}
export async function onboard(u: User, p: Profile) {
  permit(u, "donor", "ngo");
  const { lng, lat, ...rest } = p;
  await Organization.create({
    ...rest,
    role: u.role === "ngo" ? "ngo" : "donor",
    owner: u.owner,
    location: point(lng, lat),
  });
  return identity(u.owner, u.email, u.role);
}
export async function approve(u: User, id: string) {
  permit(u, "admin");
  return found(
    await Organization.findOneAndUpdate(
      { _id: id, role: "ngo", verified: false },
      { $set: { verified: true, reviewedBy: u.owner, reviewedAt: new Date() } },
      { returnDocument: "after" },
    ),
  );
}
