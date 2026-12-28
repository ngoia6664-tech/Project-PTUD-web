/**
 * Dữ liệu giả (mock data) cho khu vực Quản trị (/admin).
 * Cấu trúc dữ liệu mô phỏng response API thật (AdminApiResponse<T>)
 * để sau này thay thế bằng fetch() mà không phải sửa giao diện.
 */

import { weekDateISO, type NewsCategory } from "./dashboard";

interface AdminApiResponse<T> {
  success: boolean;
  data: T;
  fetchedAt: string;
  meta?: {
    total: number;
    page?: number;
    limit?: number;
  };
}

// Thông tin tài khoản quản trị đang thao tác
export interface AdminProfile {
  id: string;
  fullName: string;
  email: string;
  roleLabel: string;
  avatarInitials: string;
}

// Chỉ số tổng quan trên trang /admin
export interface AdminOverviewStats {
  totalUsers: number;
  usersGrowthPercent: number;
  newUsersThisMonth: number;
  fetchedNewsCount: number;
  lastCrawlAt: string;
  totalDocuments: number;
  pendingDocumentsCount: number;
}

// Điểm dữ liệu cho biểu đồ tăng trưởng người dùng theo tháng
export interface MonthlyGrowthPoint {
  month: string;
  totalUsers: number;
  newUsers: number;
}

// Điểm dữ liệu cho biểu đồ phân bổ tài liệu theo chuyên ngành / nhóm môn
export interface CategoryDistributionPoint {
  label: string;
  count: number;
  color: string;
}

// Bản ghi tin tức trong trang quản trị /admin/news (title/summary/content/category/imageUrl khớp bảng news)
interface AdminNewsItem {
  id: string;
  title: string;
  summary: string;
  content: string;
  imageUrl: string;
  sourceName: string;
  sourceUrl: string;
  fetchedAt: string;
  category: NewsCategory;
  isVisible: boolean;
  isPinned: boolean;
}

// Thông báo nghỉ / dạy bù / đổi phòng
interface AdminMakeupNotice {
  id: string;
  classCode: string;
  courseName: string;
  noticeType: "nghi-hoc" | "day-bu" | "doi-phong";
  effectiveDate: string;
  content: string;
  createdAt: string;
}

// Tài khoản người dùng trong hệ thống (/admin/users), khớp ràng buộc bảng users
type UserRole = "student" | "admin";
type UserMajor = "CNTT" | "ATTT" | "DTVT";

interface AdminUserAccount {
  id: string;
  code: string;
  fullName: string;
  email: string;
  role: UserRole;
  major: UserMajor;
  className: string;
  status: "active" | "locked";
  createdAt: string;
}

// Tài liệu trong trang kiểm duyệt thư viện (/admin/library)
interface AdminDocumentItem {
  id: string;
  title: string;
  courseCode: string;
  courseName: string;
  fileType: "PDF" | "SLIDE" | "DOC" | "DE-THI";
  fileSize: string;
  uploadedBy: string;
  uploadedAt: string;
  status: "pending" | "approved" | "rejected";
  rejectReason?: string;
}

/* ============================================================================
   DỮ LIỆU GIẢ DẠNG API RESPONSE CHO KHU VỰC /ADMIN
   ============================================================================ */

const MOCK_ADMIN_NEWS_RESPONSE: AdminApiResponse<AdminNewsItem[]> = {
  success: true,
  fetchedAt: "2026-11-22T07:50:00+07:00",
  meta: { total: 6 },
  data: [
    {
      id: "anews_01",
      title: "Lễ khai giảng năm học 2026 – 2027 & Phát động thi đua học tập tại KMA",
      summary: "Học viện tổ chức lễ khai giảng và phát động phong trào thi đua học tập năm học mới.",
      content: "Sáng 05/9, Học viện Kỹ thuật Mật mã tổ chức lễ khai giảng năm học 2026 – 2027 tại hội trường A. Sinh viên năm nhất có mặt lúc 7h00.",
      imageUrl: "",
      sourceName: "Cổng thông tin ACTVN",
      sourceUrl: "https://actvn.edu.vn/su-kien/le-khai-giang-2026",
      fetchedAt: "2026-11-22T07:30:00+07:00",
      category: "su-kien",
      isVisible: true,
      isPinned: true,
    },
    {
      id: "anews_02",
      title: "Thông báo mở đơn đăng ký Học bổng Khuyến khích học tập kỳ I/2026",
      summary: "Sinh viên đủ điều kiện nộp đơn học bổng KKHT trước ngày 30/11.",
      content: "Phòng CTSV thông báo nhận hồ sơ học bổng Khuyến khích học tập kỳ I/2026. Điều kiện: điểm trung bình từ 3.2 và rèn luyện loại Tốt.",
      imageUrl: "",
      sourceName: "Phòng CTSV",
      sourceUrl: "https://actvn.edu.vn/ctsv/hoc-bong-kkht-2026",
      fetchedAt: "2026-11-22T07:30:00+07:00",
      category: "hoc-bong",
      isVisible: true,
      isPinned: true,
    },
    {
      id: "anews_03",
      title: "Hướng dẫn đăng ký học phần học kỳ II năm học 2026 – 2027",
      summary: "Các bước đăng ký học phần trên cổng đào tạo và lịch mở đăng ký theo khóa.",
      content: "Đăng ký học phần học kỳ II mở từ 01/12 theo lịch từng khóa. Sinh viên kiểm tra học phần tiên quyết trước khi đăng ký.",
      imageUrl: "",
      sourceName: "Phòng Đào tạo",
      sourceUrl: "https://actvn.edu.vn/dao-tao/dang-ky-hoc-phan-hk2",
      fetchedAt: "2026-11-22T06:00:00+07:00",
      category: "hoc-vu",
      isVisible: true,
      isPinned: false,
    },
    {
      id: "anews_04",
      title: "Lịch thi kết thúc học phần đợt 1 các môn cơ sở ngành",
      summary: "Lịch thi đợt 1 các môn cơ sở ngành, sinh viên xem phòng thi theo số báo danh.",
      content: "Phòng Khảo thí công bố lịch thi đợt 1 từ 15/12 đến 22/12. Sinh viên mang thẻ sinh viên khi vào phòng thi.",
      imageUrl: "",
      sourceName: "Phòng Khảo thí",
      sourceUrl: "https://actvn.edu.vn/khao-thi/lich-thi-dot-1",
      fetchedAt: "2026-11-21T18:00:00+07:00",
      category: "hoc-vu",
      isVisible: true,
      isPinned: false,
    },
    {
      id: "anews_05",
      title: "Thông báo bảo trì hệ thống Wi-Fi khu giảng đường TA1 & TA2",
      summary: "Wi-Fi giảng đường TA1, TA2 tạm ngưng để bảo trì cuối tuần.",
      content: "Trung tâm CNTT bảo trì Wi-Fi khu TA1 và TA2 từ 8h00 đến 17h00 thứ Bảy. Sinh viên dùng mạng khu thư viện trong thời gian này.",
      imageUrl: "",
      sourceName: "Trung tâm CNTT",
      sourceUrl: "https://actvn.edu.vn/thong-bao/bao-tri-wifi",
      fetchedAt: "2026-11-21T12:00:00+07:00",
      category: "thong-bao",
      isVisible: false,
      isPinned: false,
    },
    {
      id: "anews_06",
      title: "Ngày hội CLB – Đội – Nhóm KMA 2026 & Giải KMA CTF mở rộng",
      summary: "Ngày hội giới thiệu câu lạc bộ và vòng loại giải KMA CTF mở rộng.",
      content: "Đoàn Thanh niên tổ chức Ngày hội CLB – Đội – Nhóm tại sân trung tâm. Vòng loại KMA CTF mở đăng ký theo đội 3 người.",
      imageUrl: "",
      sourceName: "Đoàn Thanh niên KMA",
      sourceUrl: "https://actvn.edu.vn/su-kien/ngay-hoi-clb-2026",
      fetchedAt: "2026-11-20T18:00:00+07:00",
      category: "su-kien",
      isVisible: true,
      isPinned: false,
    },
  ],
};

export const MOCK_ADMIN_NOTICES_RESPONSE: AdminApiResponse<AdminMakeupNotice[]> = {
  success: true,
  fetchedAt: "2026-11-22T07:50:00+07:00",
  meta: { total: 2 },
  data: [
    {
      id: "ntc_01",
      classCode: "AT18C",
      courseName: "Mật mã học ứng dụng",
      noticeType: "doi-phong",
      effectiveDate: weekDateISO(2),
      content: "Chuyển phòng học từ TA2-304 sang Lab-B205 để thực hành chứng chỉ số.",
      createdAt: "2026-11-21T16:20:00+07:00",
    },
    {
      id: "ntc_02",
      classCode: "CT06B",
      courseName: "Cơ sở dữ liệu nâng cao",
      noticeType: "day-bu",
      effectiveDate: weekDateISO(4),
      content: "Dạy bù ca 4 (15:00 – 16:50) tại phòng A201 do giảng viên đi công tác.",
      createdAt: "2026-11-20T09:15:00+07:00",
    },
  ],
};

export const MOCK_ADMIN_USERS_RESPONSE: AdminApiResponse<AdminUserAccount[]> = {
  success: true,
  fetchedAt: "2026-11-22T07:50:00+07:00",
  meta: { total: 8 },
  data: [
    { id: "u_01", code: "AT180324", fullName: "Nguyễn Minh Khôi", email: "at180324@actvn.edu.vn", role: "student", major: "ATTT", className: "AT18C", status: "active", createdAt: "2026-08-25" },
    { id: "u_02", code: "CT060118", fullName: "Trần Thảo Vy", email: "ct060118@actvn.edu.vn", role: "student", major: "CNTT", className: "CT06B", status: "active", createdAt: "2026-09-08" },
    { id: "u_03", code: "AT190205", fullName: "Lê Hoàng Phúc", email: "at190205@actvn.edu.vn", role: "student", major: "ATTT", className: "AT19A", status: "locked", createdAt: "2026-09-21" },
    { id: "u_04", code: "DT050089", fullName: "Phạm Gia Huy", email: "dt050089@actvn.edu.vn", role: "student", major: "DTVT", className: "DT05A", status: "active", createdAt: "2026-11-03" },
    { id: "u_05", code: "AT180411", fullName: "Đỗ Thu Hà", email: "at180411@actvn.edu.vn", role: "student", major: "ATTT", className: "AT18C", status: "active", createdAt: "2026-11-18" },
    { id: "u_06", code: "CT050207", fullName: "Vũ Đức Minh", email: "ct050207@actvn.edu.vn", role: "student", major: "CNTT", className: "CT05A", status: "active", createdAt: "2026-10-12" },
    { id: "u_07", code: "ADM-001", fullName: "ThS. Đặng Quốc Bảo", email: "admin.portal@actvn.edu.vn", role: "admin", major: "CNTT", className: "CT01A", status: "active", createdAt: "2026-06-02" },
    { id: "u_08", code: "AT170150", fullName: "Ngô Thanh Tùng", email: "at170150@actvn.edu.vn", role: "admin", major: "ATTT", className: "AT17B", status: "active", createdAt: "2026-07-14" },
  ],
};

const MOCK_ADMIN_LIBRARY_RESPONSE: AdminApiResponse<AdminDocumentItem[]> = {
  success: true,
  fetchedAt: "2026-11-22T07:50:00+07:00",
  meta: { total: 6 },
  data: [
    {
      id: "adoc_01",
      title: "Bộ đề ôn tập Mật mã học ứng dụng HK1 2026",
      courseCode: "AT1804",
      courseName: "Mật mã học ứng dụng",
      fileType: "DE-THI",
      fileSize: "2,4 MB",
      uploadedBy: "Nguyễn Minh Khôi (AT18C)",
      uploadedAt: "2026-11-22",
      status: "pending",
    },
    {
      id: "adoc_02",
      title: "Tổng hợp Lab Pentest OWASP Top 10 (có lời giải)",
      courseCode: "AT1819",
      courseName: "Kiểm thử xâm nhập Web",
      fileType: "PDF",
      fileSize: "5,8 MB",
      uploadedBy: "CLB Học thuật ATTT",
      uploadedAt: "2026-11-21",
      status: "pending",
    },
    {
      id: "adoc_03",
      title: "Bài giảng An toàn thông tin (Bản chính thức)",
      courseCode: "AT1811",
      courseName: "An ninh mạng máy tính",
      fileType: "PDF",
      fileSize: "15,4 MB",
      uploadedBy: "Khoa ATTT",
      uploadedAt: "2026-10-12",
      status: "approved",
    },
    {
      id: "adoc_04",
      title: "Slide Mạng máy tính (Chương 1–7)",
      courseCode: "CT305",
      courseName: "Mạng máy tính",
      fileType: "SLIDE",
      fileSize: "8,7 MB",
      uploadedBy: "ThS. Nguyễn Văn Nam",
      uploadedAt: "2026-11-02",
      status: "approved",
    },
    {
      id: "adoc_05",
      title: "Mẫu báo cáo thực hành Hệ điều hành Linux",
      courseCode: "CT301",
      courseName: "Hệ điều hành",
      fileType: "DOC",
      fileSize: "0,9 MB",
      uploadedBy: "Bộ môn Công nghệ PM",
      uploadedAt: "2026-11-05",
      status: "approved",
    },
    {
      id: "adoc_06",
      title: "Tóm tắt công thức Xử lý tín hiệu số",
      courseCode: "DT402",
      courseName: "Xử lý tín hiệu số",
      fileType: "PDF",
      fileSize: "1,7 MB",
      uploadedBy: "Phạm Gia Huy (DT05A)",
      uploadedAt: "2026-11-20",
      status: "pending",
    },
    {
      id: "adoc_07",
      title: "Đáp án đề thi Giải tích 1 (ảnh chụp)",
      courseCode: "CB101",
      courseName: "Giải tích 1",
      fileType: "DE-THI",
      fileSize: "3,1 MB",
      uploadedBy: "Trần Thảo Vy (CT06B)",
      uploadedAt: "2026-11-18",
      status: "rejected",
      rejectReason: "Ảnh mờ, thiếu trang 3–4. Gửi lại bản quét rõ hơn.",
    },
  ],
};

/* Số liệu thống kê tính từ chính các danh sách mẫu ở trên để mọi trang khớp nhau
   (biểu đồ, Tổng quan, ticker, sidebar). */

const GROWTH_MONTHS = [6, 7, 8, 9, 10, 11];

const MOCK_MONTHLY_GROWTH_RESPONSE: AdminApiResponse<MonthlyGrowthPoint[]> = {
  success: true,
  fetchedAt: "2026-11-22T07:50:00+07:00",
  data: GROWTH_MONTHS.map((m) => {
    const createdMonth = (u: AdminUserAccount) => Number(u.createdAt.slice(5, 7));
    const users = MOCK_ADMIN_USERS_RESPONSE.data;
    return {
      month: `T${m}`,
      totalUsers: users.filter((u) => createdMonth(u) <= m).length,
      newUsers: users.filter((u) => createdMonth(u) === m).length,
    };
  }),
};

const DOC_GROUPS = [
  { prefix: "AT", label: "An toàn thông tin", color: "#8b1218" },
  { prefix: "CT", label: "Công nghệ thông tin", color: "#b8893a" },
  { prefix: "DT", label: "Điện tử – Viễn thông", color: "#156843" },
  { prefix: "", label: "Đại cương & Kỹ năng", color: "#2563eb" },
];

// Nhóm theo tiền tố mã học phần; mã không thuộc AT/CT/DT tính vào Đại cương
const MOCK_CONTENT_DISTRIBUTION_RESPONSE: AdminApiResponse<CategoryDistributionPoint[]> = {
  success: true,
  fetchedAt: "2026-11-22T07:50:00+07:00",
  data: DOC_GROUPS.map(({ prefix, label, color }) => ({
    label,
    color,
    count: MOCK_ADMIN_LIBRARY_RESPONSE.data.filter((d) => {
      const group = DOC_GROUPS.find((g) => g.prefix && d.courseCode.startsWith(g.prefix));
      return prefix ? group?.prefix === prefix : !group;
    }).length,
  })),
};

export const MOCK_ADMIN_OVERVIEW_RESPONSE: AdminApiResponse<AdminOverviewStats> = {
  success: true,
  fetchedAt: "2026-11-22T07:50:00+07:00",
  data: {
    totalUsers: MOCK_MONTHLY_GROWTH_RESPONSE.data.at(-1)?.totalUsers ?? 0,
    usersGrowthPercent: (() => {
      const [prev, last] = MOCK_MONTHLY_GROWTH_RESPONSE.data.slice(-2);
      return prev?.totalUsers ? Math.round(((last.totalUsers - prev.totalUsers) / prev.totalUsers) * 1000) / 10 : 0;
    })(),
    newUsersThisMonth: MOCK_MONTHLY_GROWTH_RESPONSE.data.at(-1)?.newUsers ?? 0,
    fetchedNewsCount: MOCK_ADMIN_NEWS_RESPONSE.data.length,
    lastCrawlAt: "2026-11-22T07:30:00+07:00",
    totalDocuments: MOCK_CONTENT_DISTRIBUTION_RESPONSE.data.reduce((sum, d) => sum + d.count, 0),
    pendingDocumentsCount: MOCK_ADMIN_LIBRARY_RESPONSE.data.filter((d) => d.status === "pending").length,
  },
};
