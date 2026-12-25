import { identity } from "./modules/organizations.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";
import { User } from "./models.js";
import { env } from "./config.js";
import { Failure } from "./errors.js";
import { id } from "../../shared/contracts.js";
const dummy = bcrypt.hashSync(randomBytes(24).toString("hex"), 12);
export const cookie = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/api/v1",
};
export const unauthorized = () =>
  new Failure(401, "UNAUTHORIZED", "Please sign in again");
export async function authenticate(
  input: { email: string; password: string; role?: "ngo" | "donor" },
  register: boolean,
) {
  const { email, password } = input;
  const user = register
    ? await User.create({
        email,
        role: input.role,
        hash: await bcrypt.hash(password, 12),
      })
    : await User.findOne({ email }).select("+hash");
  if (
    (!register && !(await bcrypt.compare(password, user?.hash ?? dummy))) ||
    !user
  )
    throw new Failure(401, "INVALID_LOGIN", "Incorrect email or password");
  const token = jwt.sign({ version: user.version }, env.JWT_SECRET, {
    subject: user.id,
    expiresIn: "8h",
    algorithm: "HS256",
  });
  return { user: await identity(user.id, user.email, user.role), token };
}
export async function session(token: string) {
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    throw unauthorized();
  }
  if (
    typeof payload === "string" ||
    !id.safeParse(payload.sub).success ||
    !Number.isInteger(payload.version)
  )
    throw unauthorized();
  const user = await User.findOne({
    _id: payload.sub,
    version: payload.version,
  });
  if (!user) throw unauthorized();
  return identity(user.id, user.email, user.role);
}
export async function logout(owner: unknown) {
  await User.updateOne({ _id: owner }, { $inc: { version: 1 } });
}
