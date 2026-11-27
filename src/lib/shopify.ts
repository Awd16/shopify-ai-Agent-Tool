let cachedToken: string | null = null;
let tokenExpiresAt = 0;
let pendingTokenRequest: Promise<string> | null = null;

function normalizeStoreDomain(rawDomain?: string): string {
  const cleaned = (rawDomain || "brotherhood-f5g25mtk.myshopify.com")
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "")
    .trim();
  return cleaned.endsWith(".myshopify.com")
    ? cleaned
    : `${cleaned}.myshopify.com`;
}

async function requestNewAccessToken(): Promise<string> {
  const storeDomain = normalizeStoreDomain(process.env.SHOPIFY_STORE_DOMAIN);
  const clientId = (process.env.SHOPIFY_CLIENT_ID || "").trim();
  const clientSecret = (process.env.SHOPIFY_CLIENT_SECRET || "").trim();

  if (!clientId || !clientSecret) {
    throw new Error(
      "Missing SHOPIFY_CLIENT_ID or SHOPIFY_CLIENT_SECRET in environment variables"
    );
  }

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "client_credentials",
  });

  const res = await fetch(`https://${storeDomain}/admin/oauth/access_token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
    cache: "no-store",
  });

  const data = await res.json();

  if (!res.ok || !data.access_token) {
    throw new Error(
      `Shopify token exchange failed (${res.status}): ${JSON.stringify(data)}`
    );
  }

  const expiresInSeconds =
    typeof data.expires_in === "number" ? data.expires_in : 86399;
  const safetyBufferMs = Math.min(60_000, Math.floor(expiresInSeconds * 1000 * 0.1));

  cachedToken = data.access_token as string;
  tokenExpiresAt = Date.now() + expiresInSeconds * 1000 - safetyBufferMs;

  return cachedToken;
}

export async function getShopifyAccessToken(
  forceRefresh = false
): Promise<string> {
  if (forceRefresh) {
    cachedToken = null;
    tokenExpiresAt = 0;
  }

  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }

  if (!pendingTokenRequest) {
    pendingTokenRequest = requestNewAccessToken().finally(() => {
      pendingTokenRequest = null;
    });
  }

  return pendingTokenRequest;
}

export async function shopifyAdminRequest(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const storeDomain = normalizeStoreDomain(process.env.SHOPIFY_STORE_DOMAIN);
  const apiVersion = (process.env.SHOPIFY_API_VERSION || "2026-10").trim();
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const url = `https://${storeDomain}/admin/api/${apiVersion}${cleanPath}`;

  let token = await getShopifyAccessToken();

  let response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": token,
      ...(init.headers || {}),
    },
    cache: "no-store",
  });

  if (response.status === 401) {
    token = await getShopifyAccessToken(true);
    response = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": token,
        ...(init.headers || {}),
      },
      cache: "no-store",
    });
  }

  return response;
}