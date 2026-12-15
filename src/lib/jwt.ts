import "server-only";
import { SignJWT, jwtVerify } from "jose";

const secretKey = new TextEncoder().encode(
  (process.env.JWT_SECRET || "dev-secret-change-in-production").trim()
);

export interface SessionPayload {
  userId: string;
  name: string;
  contactNo: string;
  email: string;
  role: "admin" | "user";
}

export async function signAuthToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secretKey);
}

export async function verifyAuthToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey);
    return {
      userId: String(payload.userId || ""),
      name: String(payload.name || ""),
      contactNo: String(payload.contactNo || ""),
      email: String(payload.email || ""),
      role: payload.role === "admin" ? "admin" : "user",
    };
  } catch {
    return null;
  }
}