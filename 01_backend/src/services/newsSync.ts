import { fetchPage, toSafeUrl, ACTVN_BASE, KTDBCL_BASE } from "./newsFetcher";
import {
  parseActvnList,
  parseActvnDetail,
  parseVnDateTime,
  parseKtdbclHome,
  parseKtdbclLichThi,
  parseKtdbclArticle,
} from "./newsParsers";
import { upsertNews } from "../queries/newsQueries";

const MAX_ITEMS_PER_SOURCE = 10; // chỉ lấy một trang danh sách, tối đa 10 tin
const DELAY_MS = 1000; // nghỉ 1 giây giữa các lần tải để không làm phiền máy chủ trường

// Hàm nghỉ: đợi ms mili giây rồi mới chạy tiếp (dùng với await)
function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Lấy ngày hợp lệ đầu tiên trong danh sách (ưu tiên theo thứ tự truyền vào)
function firstValidDate(...dates: (Date | null)[]): Date | null {
  for (const date of dates) {
    if (date && !Number.isNaN(date.getTime())) return date;
  }
  return null; // không có ngày nào dùng được
}

export interface SyncCounts {
  inserted: number; // số tin mới thêm
  updated: number; // số tin đã có và được cập nhật
  skipped: number; // số tin bị bỏ qua (lỗi tải, thiếu ngày, địa chỉ lạ)
}

export interface SyncResult extends SyncCounts {
  failed: { source: string; reason: string }[]; // nguồn bị lỗi cả trang danh sách
}

// Đồng bộ một chuyên mục của actvn: danh sách -> từng bài chi tiết -> lưu DB
export async function syncActvnCategory(
  sourceName: string,
  listPath: string,
  category: string,
): Promise<SyncCounts> {
  const counts: SyncCounts = { inserted: 0, updated: 0, skipped: 0 };
  const listHtml = await fetchPage(listPath, ACTVN_BASE); // lỗi ở đây -> cả nguồn hỏng
  const items = parseActvnList(listHtml).slice(0, MAX_ITEMS_PER_SOURCE);

  for (const item of items) {
    await sleep(DELAY_MS);
    try {
      const sourceUrl = toSafeUrl(item.url, ACTVN_BASE);
      if (!sourceUrl) {
        counts.skipped++;
        continue;
      }
      const detail = parseActvnDetail(await fetchPage(sourceUrl, ACTVN_BASE));
      const publishedAt = firstValidDate(
        parseVnDateTime(detail.publishedAtText),
        parseVnDateTime(item.publishedAtText),
      );
      if (!publishedAt) {
        counts.skipped++;
        continue;
      }
      const isNew = await upsertNews({
        title: item.title,
        summary: item.summary || null,
        content: detail.content || item.summary || item.title, // cột content không được rỗng
        category,
        publishedAt,
        sourceName,
        sourceUrl,
        attachmentUrl: null,
      });
      if (isNew === null) counts.skipped++; // admin đã sửa/xóa tin này: giữ nguyên
      else if (isNew) counts.inserted++;
      else counts.updated++;
    } catch {
      counts.skipped++; // một tin lỗi không làm dừng các tin khác
    }
  }
  return counts;
}

// Một dòng tin trên trang danh sách của ktdbcl (trang chủ hoặc bảng lịch thi)
interface KtdbclListItem {
  title: string;
  url: string;
  summary?: string;
  publishedAt: Date | null;
}

// Đồng bộ một trang danh sách của ktdbcl: danh sách -> từng bài -> lưu DB
export async function syncKtdbclList(
  sourceName: string,
  listPath: string,
  category: string,
  parseList: (html: string) => KtdbclListItem[],
): Promise<SyncCounts> {
  const counts: SyncCounts = { inserted: 0, updated: 0, skipped: 0 };
  const listHtml = await fetchPage(listPath, KTDBCL_BASE);
  const items = parseList(listHtml).slice(0, MAX_ITEMS_PER_SOURCE);

  for (const item of items) {
    await sleep(DELAY_MS);
    try {
      const sourceUrl = toSafeUrl(item.url, KTDBCL_BASE);
      if (!sourceUrl) {
        counts.skipped++;
        continue;
      }
      const article = parseKtdbclArticle(await fetchPage(sourceUrl, KTDBCL_BASE));
      const publishedAt = firstValidDate(article.publishedAt, item.publishedAt);
      if (!publishedAt) {
        counts.skipped++;
        continue;
      }
      const summary = item.summary || null;
      const isNew = await upsertNews({
        title: item.title,
        summary,
        content: article.content || summary || item.title,
        category,
        publishedAt,
        sourceName,
        sourceUrl,
        // tệp PDF đính kèm cũng phải qua toSafeUrl (chỉ nhận trang của trường)
        attachmentUrl: article.attachmentPath
          ? toSafeUrl(article.attachmentPath, KTDBCL_BASE)
          : null,
      });
      if (isNew === null) counts.skipped++; // admin đã sửa/xóa tin này: giữ nguyên
      else if (isNew) counts.inserted++;
      else counts.updated++;
    } catch {
      counts.skipped++;
    }
  }
  return counts;
}

// 4 nguồn tin cố định; client KHÔNG được gửi địa chỉ lên (tránh bị lợi dụng tải trang lạ)
const SOURCES: { name: string; run: () => Promise<SyncCounts> }[] = [
  {
    name: "Thông báo khảo thí",
    run: () => syncKtdbclList("Thông báo khảo thí", "/", "hoc-vu", parseKtdbclHome),
  },
  {
    name: "Lịch thi",
    run: () =>
      syncKtdbclList(
        "Lịch thi",
        "/khao-thi/to-chuc-thi/lich-thi.html",
        "hoc-vu",
        parseKtdbclLichThi,
      ),
  },
  {
    name: "Tin ACT",
    run: () =>
      syncActvnCategory("Tin ACT", "/News/ArticleByCategory?idCategory=103", "su-kien"),
  },
  {
    name: "Tuyển dụng",
    run: () =>
      syncActvnCategory("Tuyển dụng", "/News/ArticleByCategory?idCategory=180", "thong-bao"),
  },
];

// Cờ chống chạy trùng: chỉ một lần đồng bộ được chạy tại một thời điểm
let isSyncing = false;

export function isSyncRunning(): boolean {
  return isSyncing;
}

// Đồng bộ lần lượt cả 4 nguồn; nguồn nào sập thì ghi vào failed rồi chạy tiếp nguồn sau
export async function syncNews(): Promise<SyncResult> {
  if (isSyncing) throw new Error("Đang có một lần đồng bộ khác chạy");
  isSyncing = true; // đặt ngay đầu hàm, trước mọi await
  const result: SyncResult = { inserted: 0, updated: 0, skipped: 0, failed: [] };
  try {
    for (const source of SOURCES) {
      try {
        const counts = await source.run();
        result.inserted += counts.inserted;
        result.updated += counts.updated;
        result.skipped += counts.skipped;
      } catch (err) {
        // chỉ ghi lý do ngắn, không ghi nội dung HTML
        const reason = err instanceof Error ? err.message : "Lỗi không rõ";
        result.failed.push({ source: source.name, reason });
      }
      await sleep(DELAY_MS);
    }
    return result;
  } finally {
    isSyncing = false; // luôn hạ cờ, kể cả khi có lỗi bất ngờ
  }
}
