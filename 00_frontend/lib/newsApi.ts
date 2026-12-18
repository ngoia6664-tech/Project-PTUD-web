import { apiFetch } from "@/lib/api";
import type { NewsCategory, NewsPost } from "@/lib/mock/dashboard";

const VALID_CATEGORIES = new Set<NewsCategory>([
  "hoc-vu",
  "hoc-bong",
  "su-kien",
  "thong-bao",
]);

const COVER_THEME_BY_CATEGORY: Record<NewsCategory, NewsPost["coverTheme"]> = {
  "hoc-vu": "academic",
  "hoc-bong": "scholarship",
  "su-kien": "event",
  "thong-bao": "notice",
};

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface ApiNewsItem {
  id: number;
  title: string;
  summary: string | null;
  category: string;
  image_url: string | null;
  published_at: string;
  source_name?: string | null;
  source_url?: string | null;
  attachment_url?: string | null;
}

export interface ApiNewsDetail {
  id?: number;
  title: string;
  summary: string | null;
  content: string;
  category: string;
  image_url: string | null;
  published_at: string;
  source_name?: string | null;
  source_url?: string | null;
  attachment_url?: string | null;
}

export interface NewsDetail {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: NewsCategory;
  imageUrl: string | null;
  publishedAt: string;
  sourceName: string;
  sourceUrl: string | null;
  attachmentUrl: string | null;
  isNew: boolean;
  coverTheme: NewsPost["coverTheme"];
}

export type NewsStateProperty = "saved" | "marked";

export interface NewsStateItem {
  news_id: number;
  saved: boolean;
  marked: boolean;
}

interface NewsApiResponse {
  ok: boolean;
  message?: string;
  listNews?: ApiNewsItem[];
}

interface NewsDetailApiResponse {
  ok: boolean;
  message?: string;
  news?: ApiNewsDetail;
}

interface NewsStateApiResponse {
  ok: boolean;
  message?: string;
  newsState?: NewsStateItem[];
}

interface UpdateNewsStateApiResponse {
  ok: boolean;
  message?: string;
  news?: NewsStateItem;
}

export interface FetchNewsParams {
  category?: NewsCategory;
  limit?: number;
}

function normalizeCategory(raw: string): NewsCategory {
  if (VALID_CATEGORIES.has(raw as NewsCategory)) {
    return raw as NewsCategory;
  }
  return "thong-bao";
}

// Chỉ nhận link https (backend đã lọc host của trường; đây là lớp chặn thứ hai, vd chặn "javascript:")
function toHttpsUrl(raw?: string | null): string | null {
  return typeof raw === "string" && raw.startsWith("https://") ? raw : null;
}

function isWithinLast7Days(isoDate: string): boolean {
  const publishedMs = new Date(isoDate).getTime();
  if (!Number.isFinite(publishedMs)) return false;
  const diff = Date.now() - publishedMs;
  return diff >= 0 && diff <= SEVEN_DAYS_MS;
}

export function mapApiNewsToPost(item: ApiNewsItem): NewsPost {
  const category = normalizeCategory(item.category);
  return {
    id: String(item.id),
    title: item.title,
    summary: item.summary ?? "",
    category,
    sourceName: item.source_name || "KMA",
    sourceUrl: toHttpsUrl(item.source_url) ?? "#",
    publishedAt: item.published_at,
    isPinned: false,
    isNew: isWithinLast7Days(item.published_at),
    isRead: false,
    isSaved: false,
    coverTheme: COVER_THEME_BY_CATEGORY[category],
  };
}

export async function fetchNews(
  params: FetchNewsParams = {},
): Promise<NewsPost[]> {
  const search = new URLSearchParams();
  if (params.category) {
    search.set("category", params.category);
  }
  if (typeof params.limit === "number") {
    search.set("limit", String(params.limit));
  }

  const queryString = search.toString();
  const path = queryString
    ? `/news/GetListNews?${queryString}`
    : "/news/GetListNews";

  const response = await apiFetch<NewsApiResponse>(path, {
    method: "GET",
    skipAuth: true,
    redirectOn401: false,
  });

  if (!response || response.ok === false || !Array.isArray(response.listNews)) {
    throw new Error(
      response?.message || "Không thể tải danh sách tin tức từ máy chủ.",
    );
  }

  return response.listNews.map(mapApiNewsToPost);
}

export async function fetchNewsDetail(
  id: string | number,
): Promise<NewsDetail> {
  const cleanId = String(id).trim();
  const response = await apiFetch<NewsDetailApiResponse>(
    `/news/layBaiviet?id=${encodeURIComponent(cleanId)}`,
    {
      method: "GET",
      skipAuth: true,
      redirectOn401: false,
    },
  );

  if (!response || response.ok === false || !response.news) {
    throw new Error(
      response?.message || "Không thể tải nội dung chi tiết bài viết.",
    );
  }

  const raw = response.news;
  const category = normalizeCategory(raw.category);
  const imageUrl =
    typeof raw.image_url === "string" && raw.image_url.trim() !== ""
      ? raw.image_url.trim()
      : null;

  return {
    id: raw.id !== undefined ? String(raw.id) : cleanId,
    title: raw.title,
    summary: raw.summary ?? "",
    content: raw.content ?? "",
    category,
    imageUrl,
    publishedAt: raw.published_at,
    sourceName: raw.source_name || "KMA",
    sourceUrl: toHttpsUrl(raw.source_url),
    attachmentUrl: toHttpsUrl(raw.attachment_url),
    isNew: isWithinLast7Days(raw.published_at),
    coverTheme: COVER_THEME_BY_CATEGORY[category],
  };
}

export async function fetchNewsState(): Promise<NewsStateItem[]> {
  const response = await apiFetch<NewsStateApiResponse>("/news/getNewsState", {
    method: "GET",
    redirectOn401: true,
  });

  if (
    !response ||
    response.ok === false ||
    !Array.isArray(response.newsState)
  ) {
    throw new Error(
      response?.message || "Không thể tải trạng thái tin tức từ máy chủ.",
    );
  }

  return response.newsState;
}

export async function updateNewsState(
  newsId: string | number,
  property: NewsStateProperty,
  value: boolean,
): Promise<NewsStateItem> {
  const numericId = Number(newsId);
  if (!Number.isInteger(numericId)) {
    throw new Error("Mã bài viết không hợp lệ.");
  }

  const response = await apiFetch<UpdateNewsStateApiResponse>(
    "/news/savedMarkedNews",
    {
      method: "PUT",
      body: {
        news_id: numericId,
        property,
        value,
      },
      redirectOn401: true,
    },
  );

  if (!response || response.ok === false || !response.news) {
    throw new Error(
      response?.message || "Không thể cập nhật trạng thái bài viết.",
    );
  }

  return response.news;
}
