export const ADMIN_EMAIL = "azibbutt94@gmail.com";
export const ADMIN_NAME = "azib butt";
export const STORE_DOMAIN = "brotherhood-f5g25mtk.myshopify.com";

export const CUSTOMER_ALLOWED_ROUTES = [
  "/about",
  "/contact",
  "/pricing",
  "/ai-chatbot",
  "/login",
  "/register",
  "/signup",
];

export interface AuthUserLike {
  name?: string | null;
  email?: string | null;
  role?: string | null;
}

export function isAzibAdmin(user?: AuthUserLike | null): boolean {
  if (!user) return false;
  if (user.role === "admin") {
    const email = (user.email || "").trim().toLowerCase();
    const name = (user.name || "").trim().toLowerCase();
    return email === ADMIN_EMAIL.toLowerCase() || name === ADMIN_NAME;
  }
  const email = (user.email || "").trim().toLowerCase();
  const name = (user.name || "").trim().toLowerCase();
  return email === ADMIN_EMAIL.toLowerCase() || name === ADMIN_NAME;
}

export function isCustomerAllowedRoute(pathname: string): boolean {
  return CUSTOMER_ALLOWED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}