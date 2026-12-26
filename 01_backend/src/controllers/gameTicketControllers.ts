import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { findUserById } from "../queries/userQueries";
export async function signGameTicket(req: Request, res: Response) {
  const userID = res.locals.user.id;
  try {
    const user = await findUserById(userID);
    if (!user) {
      return res
        .status(404)
        .json({ message: "Không tìm thấy người dùng", ok: false });
    }
    if (user.status === "locked") {
      return res
        .status(403)
        .json({ message: "Tài khoản đang bị khóa", ok: false });
    }
    const ticket = jwt.sign(
      { id: userID, fullname: user.full_name },
      process.env.GAME_TICKET_SECRET!,
      {
        expiresIn: "60s", // vé chỉ sống 60 giây
        audience: "game", // vé này chỉ dành cho game
      },
    );

    // Gửi vé về cho người gọi
    return res.status(200).json({ ok: true, ticket });
  } catch (error: any) {
    console.log(error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
