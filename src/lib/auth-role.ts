export const ADMIN_EMAIL = "azibbutt94@gmail.com";
export const ADMIN_NAME = "azib butt";

// Pages customers are allowed to visit
export const CUSTOMER_ALLOWED_ROUTES = [
  "/about",
  "/contact",
  "/pricing",
  "/ai-chatbot",
  "/login",
  "/register",
  "/signup",
];

export function isAzibAdmin(
  user?: { name?: string | null; email?: string | null } | null
): boolean {
  if (!user) return false;
  const email = (user.email || "").trim().toLowerCase();
  const name = (user.name || "").trim().toLowerCase();
  return email === ADMIN_EMAIL.toLowerCase() || name === ADMIN_NAME;
}

export function isCustomerAllowedRoute(pathname: string): boolean {
  return CUSTOMER_ALLOWED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}