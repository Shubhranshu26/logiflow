import { get } from "../database.js";

export async function requireAuth(request, response, next) {
  if (!request.session.userId) {
    return response
      .status(401)
      .json({ message: "Please log in to access this resource." });
  }
  try {
    const user = await get(
      "SELECT id, role, is_active FROM users WHERE id = ?",
      [request.session.userId],
    );
    if (!user || !user.is_active) {
      request.session.destroy(() => {});
      return response
        .status(401)
        .json({
          message: "Your session is no longer active. Please sign in again.",
        });
    }
    request.account = user;
    request.session.userRole = user.role;
    next();
  } catch (error) {
    next(error);
  }
}

export function allowRoles(...allowedRoles) {
  return (request, response, next) => {
    if (!request.account)
      return response.status(401).json({ message: "Please log in." });
    if (!allowedRoles.includes(request.account.role))
      return response
        .status(403)
        .json({
          message: "You do not have permission to access this resource.",
        });
    next();
  };
}
