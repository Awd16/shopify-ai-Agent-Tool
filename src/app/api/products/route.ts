import { NextResponse } from "next/server";
import { shopifyAdminRequest } from "@/src/lib/shopify"; // or "../../../lib/shopify"

export async function GET() {
  try {
    const res = await shopifyAdminRequest("/products.json?limit=50&status=active", {
      method: "GET",
    });

    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json(
        {
          success: false,
          error: data.errors || data.error || "Failed to fetch products",
        },
        { status: res.status }
      );
    }

    return NextResponse.json({
      success: true,
      products: data.products || [],
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Server error fetching catalog",
      },
      { status: 500 }
    );
  }
}