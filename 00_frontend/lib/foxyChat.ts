/* Bộ trả lời của Foxy. Hiện là luật từ khóa chạy tại trình duyệt (chưa có AI/backend).
   Muốn thay bằng AI thật: chỉ cần sửa hàm foxyReply (đổi thành gọi API), giao diện giữ nguyên. */

export interface FoxyLink {
  href: string;
  label: string;
}
export interface FoxyAnswer {
  text: string;
  links?: FoxyLink[];
}

const L = {
  schedule: { href: "/dashboard/schedule", label: "Lịch học tuần" },
  gpaCalc: { href: "/dashboard/study", label: "Tính GPA" },
  gpaTable: { href: "/dashboard/gpa", label: "Bảng điểm" },
  news: { href: "/dashboard/news", label: "Tin tức mới" },
  library: { href: "/dashboard/library", label: "Thư viện tài liệu" },
  curriculum: { href: "/dashboard/curriculum", label: "Chương trình học" },
  profile: { href: "/dashboard/profile", label: "Hồ sơ của bạn" },
  battle: { href: "/battleground", label: "Đấu trường" },
};

export const FOXY_GREETING: FoxyAnswer = {
  text: "Chào bạn, mình là Foxy, trợ lý của KMA Overall. Mình trả lời được các câu về lịch học, GPA, tin tức, tài liệu và chương trình học. Bạn muốn xem gì?",
  links: [L.schedule, L.gpaCalc, L.news, L.library],
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");

const has = (q: string, words: string[]) => words.some((w) => q.includes(w));
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

const FALLBACKS = [
  "Mình chưa hiểu rõ ý bạn. Bạn thử hỏi về lịch học, cách tính GPA, tin tức, tài liệu hoặc chương trình học nhé.",
  "Câu này hơi ngoài tầm của mình. Mình giỏi nhất các việc trong cổng sinh viên: lịch học, điểm, tin tức, thư viện.",
  "Mình chưa có câu trả lời cho việc đó. Bạn muốn xem lịch học, tính GPA hay tìm tài liệu không?",
];

export function foxyReply(input: string): FoxyAnswer {
  const q = norm(input).trim();
  if (!q) return { text: FALLBACKS[0] };

  if (has(q, ["cam on", "thanks", "thank"]))
    return { text: pick(["Không có gì, mình luôn ở đây!", "Rất vui được giúp bạn. Cần gì cứ hỏi mình nhé!"]) };

  if (has(q, ["tam biet", "bye", "hen gap lai"]))
    return { text: "Hẹn gặp lại bạn! Chúc bạn học tốt, đừng quên nghỉ ngơi nhé." };

  if (has(q, ["ban la ai", "foxy la ai", "ten ban", "gioi thieu"]))
    return {
      text: "Mình là Foxy, chú cáo thích gõ code của KMA Overall. Mình giúp bạn tìm nhanh lịch học, điểm, tin tức và tài liệu.",
      links: [L.schedule, L.library],
    };

  if (has(q, ["gio", "ngay may", "hom nay la", "may gio", "thu may"])) {
    const d = new Date();
    const thu = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"][d.getDay()];
    return {
      text: `Bây giờ là ${d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}, ${thu}, ngày ${d.toLocaleDateString("vi-VN")}.`,
      links: [L.schedule],
    };
  }

  if (has(q, ["gpa", "diem trung binh", "tin chi", "hoc bong", "xep loai", "bang diem", "diem"]))
    return {
      text: "GPA hệ 4 được tính bằng tổng (điểm hệ 4 × số tín chỉ) chia tổng số tín chỉ. Bạn có thể nhập điểm vào trang Tính GPA để thử mục tiêu, hoặc xem bảng điểm đã lưu.",
      links: [L.gpaCalc, L.gpaTable],
    };

  if (has(q, ["lich", "thoi khoa bieu", "tkb", "lop hoc", "buoi hoc", "tiet", "phong hoc", "thi "]))
    return {
      text: "Lịch học và lịch thi của bạn nằm ở trang Lịch học. Bạn có thể xem theo tuần hoặc theo ngày, và thêm sự kiện riêng.",
      links: [L.schedule],
    };

  if (has(q, ["tin tuc", "thong bao", "su kien", "moi nhat", "tin "]))
    return { text: "Tin tức và thông báo mới của học viện nằm ở trang Tin tức. Bạn có thể lọc theo chủ đề và lưu bài cần đọc lại.", links: [L.news] };

  if (has(q, ["tai lieu", "giao trinh", "de cuong", "slide", "bai giang", "thu vien", "sach", "tim "]))
    return { text: "Tài liệu theo ngành và học phần có trong Thư viện. Bạn tìm theo tên môn hoặc loại tài liệu là ra nhanh nhất.", links: [L.library] };

  if (has(q, ["chuong trinh", "lo trinh", "mon hoc", "hoc phan", "hoc ky", "tot nghiep", "dang ky mon"]))
    return { text: "Chương trình học và tiến độ từng học kỳ của bạn nằm ở trang Chương trình. Bạn thấy được môn nào đã xong, môn nào còn lại.", links: [L.curriculum] };

  if (has(q, ["ho so", "tai khoan", "mat khau", "doi ten", "thong tin ca nhan", "email"]))
    return { text: "Thông tin cá nhân và hồ sơ sinh viên bạn chỉnh trong trang Hồ sơ.", links: [L.profile] };

  if (has(q, ["dau truong", "battle", "thi dau", "xep hang", "thach dau"]))
    return { text: "Đấu trường là nơi bạn thi đấu kiến thức với các bạn khác. Vào thử một ván xem sao!", links: [L.battle] };

  if (has(q, ["ca phe", "cafe", "coffee", "buon ngu", "met", "doi"]))
    return { text: "Cà phê thì mình luôn sẵn sàng! Ở trang Tổng quan, bạn bấm vào cốc trên bàn để mời mình uống nhé." };

  if (has(q, ["giup", "lam duoc gi", "huong dan", "chuc nang", "co the"]))
    return {
      text: "Mình giúp bạn tìm đường tới lịch học, tính GPA, tin tức, thư viện tài liệu, chương trình học và hồ sơ. Bạn cứ hỏi tự nhiên, ví dụ \"cách tính GPA\" hay \"tài liệu giải tích\".",
      links: [L.schedule, L.gpaCalc, L.news, L.library],
    };

  if (has(q, ["xin chao", "chao", "hello", "hi ", "alo", "hey"]) || q === "hi")
    return { text: pick(["Chào bạn! Hôm nay bạn cần mình giúp gì?", "Chào bạn, mình nghe đây!"]) };

  return { text: pick(FALLBACKS), links: [L.schedule, L.gpaCalc, L.library] };
}

const A = {
  overview: { href: "/admin", label: "Tổng quan" },
  news: { href: "/admin/news", label: "Tin tức" },
  users: { href: "/admin/users", label: "Người dùng" },
  courses: { href: "/admin/courses", label: "Học vụ" },
  library: { href: "/admin/library?status=pending", label: "Tài liệu chờ duyệt" },
  schedule: { href: "/admin/schedule", label: "Lịch lớp" },
};

export const ADMIN_FOXY_GREETING: FoxyAnswer = {
  text: "Chào quản trị viên, mình là Foxy. Mình chỉ đường được tới việc duyệt tài liệu, tin tức, người dùng, học vụ và lịch lớp. Bạn cần làm gì?",
  links: [A.library, A.news, A.users, A.courses],
};

export function adminFoxyReply(input: string): FoxyAnswer {
  const q = norm(input).trim();
  if (has(q, ["cam on", "thank"])) return { text: "Không có gì, mình luôn ở đây!" };
  if (has(q, ["tai lieu", "duyet", "thu vien", "tu choi"]))
    return { text: "Vào Thư viện để duyệt hoặc từ chối tài liệu. Từ chối cần ghi lý do và khôi phục lại được.", links: [A.library] };
  if (has(q, ["tin", "bai viet", "thong bao", "ghim"]))
    return { text: "Trang Tin tức cho soạn, sửa, ẩn và ghim bài. Thông báo nghỉ hay dạy bù của lớp nằm ở Lịch lớp.", links: [A.news, A.schedule] };
  if (has(q, ["nguoi dung", "tai khoan", "khoa", "quyen", "vai tro", "sinh vien"]))
    return { text: "Trang Người dùng cho tìm, lọc, khóa hoặc mở tài khoản và đổi vai trò.", links: [A.users] };
  if (has(q, ["mon", "hoc phan", "thang diem", "gpa", "chuong trinh"]))
    return { text: "Học vụ gồm danh sách môn học và thang điểm. Thang điểm chỉ để xem vì đang đặt ở máy chủ.", links: [A.courses] };
  if (has(q, ["lich", "lop", "nghi hoc", "day bu", "phong"]))
    return { text: "Lịch lớp cho quản lý buổi học theo lớp và gửi thông báo nghỉ, dạy bù, đổi phòng.", links: [A.schedule] };
  return { text: "Mình chưa hiểu rõ. Bạn thử hỏi về duyệt tài liệu, tin tức, người dùng, môn học hoặc lịch lớp nhé.", links: [A.overview, A.library] };
}
