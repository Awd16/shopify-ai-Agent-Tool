import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getDb } from "../../../lib/mongodb";

export type TableKey = "products" | "inventory" | "orders" | "promotions";

const VALID_TABLES: TableKey[] = [
  "products",
  "inventory",
  "orders",
  "promotions",
];

const INITIAL_RECORDS: Array<{
  table: TableKey;
  f1: string;
  f2: string;
  f3: string;
  f4: string;
}> = [
  // 1. Products
  {
    table: "products",
    f1: "PRD-101",
    f2: "Obsidian Runner Sneakers",
    f3: "Footwear",
    f4: "$89.00",
  },
  {
    table: "products",
    f1: "PRD-102",
    f2: "Minimalist Desk Lamp",
    f3: "Home & Office",
    f4: "$45.00",
  },
  {
    table: "products",
    f1: "PRD-103",
    f2: "Canvas Everyday Tote",
    f3: "Accessories",
    f4: "$29.00",
  },
  // 2. Inventory
  {
    table: "inventory",
    f1: "STK-201",
    f2: "SKU-SNK-01",
    f3: "Main Warehouse",
    f4: "42",
  },
  {
    table: "inventory",
    f1: "STK-202",
    f2: "SKU-LMP-02",
    f3: "Retail Hub",
    f4: "18",
  },
  // 3. Orders
  {
    table: "orders",
    f1: "#ORD-301",
    f2: "Usman Mahmood",
    f3: "$89.00",
    f4: "Paid",
  },
  {
    table: "orders",
    f1: "#ORD-302",
    f2: "Ayesha Khan",
    f3: "$74.00",
    f4: "Pending",
  },
  // 4. Discounts & Suppliers
  {
    table: "promotions",
    f1: "PRM-401",
    f2: "Winter Store Sale",
    f3: "WINTER20",
    f4: "20% OFF",
  },
  {
    table: "promotions",
    f1: "SUP-402",
    f2: "Nordic Packaging Co.",
    f3: "Supplier",
    f4: "Active",
  },
];

function isValidTable(val: unknown): val is TableKey {
  return typeof val === "string" && VALID_TABLES.includes(val as TableKey);
}

export async function GET() {
  try {
    const db = await getDb();
    const col = db.collection("store_table_records");

    const seededFlag = await col.findOne({ _seedMarker: "v1_initialized" });
    if (!seededFlag) {
      const existingCount = await col.countDocuments();
      if (existingCount === 0) {
        await col.insertMany(
          INITIAL_RECORDS.map((r) => ({ ...r, createdAt: new Date() }))
        );
      }
      await col.insertOne({
        _seedMarker: "v1_initialized",
        createdAt: new Date(),
      });
    }

    const docs = await col
      .find({ _seedMarker: { $exists: false } })
      .sort({ createdAt: 1, _id: 1 })
      .toArray();

    const grouped: Record<
      TableKey,
      Array<{ id: string; f1: string; f2: string; f3: string; f4: string }>
    > = {
      products: [],
      inventory: [],
      orders: [],
      promotions: [],
    };

    for (const d of docs) {
      if (isValidTable(d.table)) {
        grouped[d.table].push({
          id: String(d._id),
          f1: String(d.f1 || ""),
          f2: String(d.f2 || ""),
          f3: String(d.f3 || ""),
          f4: String(d.f4 || ""),
        });
      }
    }

    return NextResponse.json({ records: grouped });
  } catch (err) {
    console.error("GET /api/table-records error:", err);
    return NextResponse.json(
      { error: "Failed to load records from MongoDB Atlas" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const table = body?.table;
    const f1 = String(body?.f1 || "").trim();
    const f2 = String(body?.f2 || "").trim();
    const f3 = String(body?.f3 || "").trim();
    const f4 = String(body?.f4 || "").trim();

    if (!isValidTable(table) || !f1 || !f2 || !f3 || !f4) {
      return NextResponse.json(
        { error: "Valid table and all 4 fields are required" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const col = db.collection("store_table_records");
    const result = await col.insertOne({
      table,
      f1,
      f2,
      f3,
      f4,
      createdAt: new Date(),
    });

    return NextResponse.json(
      {
        record: {
          id: String(result.insertedId),
          f1,
          f2,
          f3,
          f4,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/table-records error:", err);
    return NextResponse.json(
      { error: "Failed to create record in MongoDB Atlas" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body?.id || "").trim();
    const table = body?.table;
    const f1 = String(body?.f1 || "").trim();
    const f2 = String(body?.f2 || "").trim();
    const f3 = String(body?.f3 || "").trim();
    const f4 = String(body?.f4 || "").trim();

    if (!ObjectId.isValid(id) || !isValidTable(table) || !f1 || !f2 || !f3 || !f4) {
      return NextResponse.json(
        { error: "Valid id, table, and all 4 fields are required" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const col = db.collection("store_table_records");
    const updated = await col.findOneAndUpdate(
      { _id: new ObjectId(id), table },
      { $set: { f1, f2, f3, f4, updatedAt: new Date() } },
      { returnDocument: "after" }
    );

    if (!updated) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }

    return NextResponse.json({
      record: {
        id: String(updated._id),
        f1: String(updated.f1),
        f2: String(updated.f2),
        f3: String(updated.f3),
        f4: String(updated.f4),
      },
    });
  } catch (err) {
    console.error("PATCH /api/table-records error:", err);
    return NextResponse.json(
      { error: "Failed to update record in MongoDB Atlas" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get("id") || "").trim();

    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Valid id is required" }, { status: 400 });
    }

    const db = await getDb();
    const col = db.collection("store_table_records");
    const deleted = await col.deleteOne({ _id: new ObjectId(id) });

    if (deleted.deletedCount === 0) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }

    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    console.error("DELETE /api/table-records error:", err);
    return NextResponse.json(
      { error: "Failed to delete record from MongoDB Atlas" },
      { status: 500 }
    );
  }
}