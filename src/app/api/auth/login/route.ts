import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getDb } from "../../../../lib/mongodb";
import { signAuthToken } from "../../../../lib/jwt";

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, originalHex] = String(storedHash || "").split(":");
  if (!salt || !originalHex) return false;
  const derivedHex = crypto
    .scryptSync(password, salt, 64)
    .toString("hex");
  const a = Buffer.from(originalHex, "hex");
  const b = Buffer.from(derivedHex, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
      return NextResponse.json(
        { success: false, error: "Valid email and password are required." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const users = db.collection("users");
    const user = await users.findOne({ email });

    if (!user || !verifyPassword(password, String(user.passwordHash || ""))) {
      return NextResponse.json(
        { success: false, error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const role: "admin" | "user" = user.role === "admin" ? "admin" : "user";
    const sessionData = {
      userId: String(user._id),
      name: String(user.name || ""),
      contactNo: String(user.contactNo || ""),
      email: String(user.email || ""),
      role,
    };

    const token = await signAuthToken(sessionData);

    return NextResponse.json({
      success: true,
      token,
      user: {
        id: sessionData.userId,
        name: sessionData.name,
        contactNo: sessionData.contactNo,
        email: sessionData.email,
        role: sessionData.role,
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Login failed.";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}