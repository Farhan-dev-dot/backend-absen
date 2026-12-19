import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

export function auth(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ message: "Token tidak ada" });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as {
      id: number;
      role: string;
    };
    res.locals.userId = payload.id;
    res.locals.role = payload.role;
    next();
  } catch {
    res.status(401).json({ message: "Token tidak valid" });
  }
}

export function adminOnly(req: Request, res: Response, next: NextFunction) {
  if (res.locals.role !== "admin")
    return res.status(403).json({ message: "Hanya admin yang boleh akses" });
  next();
}
