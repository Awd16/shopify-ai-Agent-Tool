import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getDb } from "../../../../lib/mongodb";

const ADMIN_EMAIL = "azibbutt94@gmail.com";

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body?.name || "").trim();
    const contactNo = String(body?.contactNo || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");

    if (name.length < 2) {
      return NextResponse.json(
        { success: false, error: "Name must be at least 2 characters." },
        { status: 400 }
      );
    }
    if (!/^[0-9+\-\s()]{7,20}$/.test(contactNo)) {
      return NextResponse.json(
        { success: false, error: "Enter a valid contact number." },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: "Enter a valid email address." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { success: false, error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const users = db.collection("users");

    const existing = await users.findOne({ email });
    if (existing) {
      return NextResponse.json(
        { success: false, error: "Email is already registered." },
        { status: 409 }
      );
    }

    const role: "admin" | "user" = email === ADMIN_EMAIL ? "admin" : "user";

    const doc = {
      name,
      contactNo,
      email,
      passwordHash: hashPassword(password),
      role,
      createdAt: new Date().toISOString(),
    };

    const result = await users.insertOne(doc);

    return NextResponse.json({
      success: true,
      user: {
        id: String(result.insertedId),
        name: doc.name,
        contactNo: doc.contactNo,
        email: doc.email,
        role: doc.role,
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Registration failed.";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}