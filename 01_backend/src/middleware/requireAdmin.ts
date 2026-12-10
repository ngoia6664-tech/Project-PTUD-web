import { Response, Request, NextFunction } from "express";
export async function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const role = res.locals.user.role;
  if (role !== "admin") {
    res.status(403).json({ message: "Tài khoản không phải admin", ok: false });
    return;
  }
  next();
}
