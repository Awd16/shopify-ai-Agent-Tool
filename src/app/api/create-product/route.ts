import { NextRequest, NextResponse } from "next/server";
import { shopifyAdminRequest } from "@/src/lib/shopify"; // or "../../../lib/shopify"

function buildVariants(
  price: string,
  colors: string[],
  sizes: string[]
): Array<{
  option1?: string;
  option2?: string;
  price: string;
}> {
  const cleanPrice = String(price || "89.99").trim();
  const colorList =
    Array.isArray(colors) && colors.length > 0 ? colors : ["Default"];
  const hasRealSizes =
    Array.isArray(sizes) && sizes.length > 0 && sizes[0] !== "Standard";

  if (!hasRealSizes) {
    return colorList.map((color) => ({
      option1: color,
      price: cleanPrice,
    }));
  }

  const variants: Array<{ option1: string; option2: string; price: string }> = [];
  for (const color of colorList) {
    for (const size of sizes) {
      variants.push({
        option1: color,
        option2: size,
        price: cleanPrice,
      });
    }
  }
  return variants;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      title,
      description,
      price,
      category,
      imageUrl,
      colors = [],
      sizes = [],
    } = body;

    if (!title || !String(title).trim()) {
      return NextResponse.json(
        { success: false, error: "Product title is required" },
        { status: 400 }
      );
    }

    const hasRealSizes =
      Array.isArray(sizes) && sizes.length > 0 && sizes[0] !== "Standard";

    const options = hasRealSizes
      ? [{ name: "Color" }, { name: "Size" }]
      : [{ name: "Color" }];

    const variants = buildVariants(price, colors, sizes);

    const payload: Record<string, any> = {
      product: {
        title: String(title).trim(),
        body_html: description ? `<p>${String(description)}</p>` : "",
        product_type: category || "General",
        status: "active",
        options,
        variants,
      },
    };

    if (
      typeof imageUrl === "string" &&
      (imageUrl.startsWith("https://") || imageUrl.startsWith("http://"))
    ) {
      payload.product.images = [{ src: imageUrl }];
    }

    const res = await shopifyAdminRequest("/products.json", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok || !data.product) {
      return NextResponse.json(
        {
          success: false,
          error: data.errors || data.error || "Failed to publish product to Shopify",
        },
        { status: res.status || 500 }
      );
    }

    const createdProduct = data.product;

    return NextResponse.json({
      success: true,
      productId: createdProduct.id,
      variantCount: Array.isArray(createdProduct.variants)
        ? createdProduct.variants.length
        : variants.length,
      product: createdProduct,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Server error creating product",
      },
      { status: 500 }
    );
  }
}