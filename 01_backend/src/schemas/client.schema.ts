import z from "zod";
// lịch học
export const ScheduleSchema = z
  .object({
    //vòng 1 kiểm tra hết dữ liệu client gửi
    subject: z
      .string("Môn học sai kiểu dữ liệu")
      .trim()
      .min(1, "Môn học không được để chuỗi rỗng")
      .max(50, "Môn học có độ dài không quá 50 ký tự"),

    room: z
      .string("Phòng học phải là chuỗi")
      .trim()
      .max(50, "Phòng học có độ dài không quá 50 ký tự")
      .nullable() // có thể là null
      .optional()
      .transform((val) => (!val ? null : val)),
    // truyền tham số vào nếu !val sẽ đúng ở 3 trường hợp "" , null , undefind ,
    // gom hết rồi trả về null nếu không đúng thì giữ nguyên kiểu string

    start_period: z
      .number("Tiết bắt đầu phải là số")
      .int("Tiết bắt đầu phải là số nguyên")
      .min(1, "Tiết bắt đầu phải từ 1 đến 12")
      .max(12, "Tiết bắt đầu phải từ 1 đến 12"),

    end_period: z
      .number("Tiết kết thúc phải là số")
      .int("Tiết kết thúc phải là số nguyên")
      .min(1, "Tiết kết thúc phải từ 1 đến 12")
      .max(12, "Tiết kết thúc phải từ 1 đến 12"),

    day_of_week: z
      .number("Ngày trong tuần phải là số")
      .int("Ngày trong tuần phải là số nguyên")
      .min(2, "Ngày học phải từ thứ 2 đến thứ 6")
      .max(6, "Ngày học phải từ thứ 2 đến thứ 6"),

    valid_from: z.iso.date("Ngày bắt đầu phải có định dạng YYYY-MM-DD hợp lệ"),

    valid_to: z.iso.date("Ngày kết thúc phải có định dạng YYYY-MM-DD hợp lệ"),

    note: z.string("Ghi chú phải là chuỗi").trim().nullable().optional(), // nullable có thể cho là null
  })
  // vòng 2 kiểm tra dữ liệu đã sạch với điều kiện
  .refine((data) => data.end_period >= data.start_period, {
    // điều kiện kiểm tra , truyền data vào so sánh end với start
    message: "Tiết kết thúc phải lớn hơn hoặc bằng tiết bắt đầu", // báo lỗi
    path: ["end_period"], // gắn lỗi vào trường end
  })
  .refine((data) => data.end_period - data.start_period <= 5, {
    message: "Tiết kết thúc không lớn hơn tiết bắt đầu quá 5 tiết ",
    path: ["end_period"],
  })
  .refine((data) => data.valid_to >= data.valid_from, {
    message: "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu",
    path: ["valid_to"], // tương tự
  });

export type ScheduleInput = z.infer<typeof ScheduleSchema>;

// Tài liệu
export const DocumentSchema = z.object({
  title: z.string().trim().min(1).max(150),
  description: z
    .string()
    .trim()
    .min(1)
    .max(150)
    .transform((val) => (!val ? undefined : val))
    .optional(),
  url: z
    .string()
    .trim()
    .max(2048)
    .refine((val) => val.startsWith("http://") || val.startsWith("https://")),
  category: z.enum(["it", "security", "electronics", "general", "other"]),
});
export const DocumentCategoryQuerySchema = DocumentSchema.pick({
  category: true,
}).extend({
  category: DocumentSchema.shape.category.optional(),
});
export type DocumentInput = z.infer<typeof DocumentSchema>;
