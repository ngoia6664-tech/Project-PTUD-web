"use client";

import Link from "next/link";
import { ArrowRight, FileClock, LayoutDashboard } from "lucide-react";
import AdminPageHead from "@/components/admin/AdminPageHead";
import AdminOverviewStats from "@/components/admin/AdminOverviewStats";
import AdminCharts from "@/components/admin/AdminCharts";
import { DataSkeleton, EmptyState, ErrorState } from "@/components/ui/DataStates";
import { useDemoState } from "@/components/ui/useDemoState";
import {
  MOCK_ADMIN_LIBRARY_RESPONSE,
  MOCK_ADMIN_NEWS_RESPONSE,
  MOCK_ADMIN_NOTICES_RESPONSE,
  MOCK_ADMIN_OVERVIEW_RESPONSE,
  MOCK_ADMIN_USERS_RESPONSE,
  MOCK_CONTENT_DISTRIBUTION_RESPONSE,
  MOCK_MONTHLY_GROWTH_RESPONSE,
} from "@/lib/mock/admin";

/**
 * Trang Tổng quan (/admin): hàng đợi "Chờ xử lý" ở đầu (chỉ việc thật sự chờ),
 * thẻ thống kê bấm vào mở đúng bộ lọc, hai biểu đồ ở dưới.
 * Mọi con số tính từ cùng bộ mock trong lib/mock/admin.ts. Hỗ trợ ?demo=loading|empty|error.
 */
export default function AdminOverviewPage() {
  const { demoMode, retryDemo } = useDemoState();
  const overview = MOCK_ADMIN_OVERVIEW_RESPONSE.data;
  const news = MOCK_ADMIN_NEWS_RESPONSE.data;
  const pendingDocs = MOCK_ADMIN_LIBRARY_RESPONSE.data.filter((d) => d.status === "pending");
  const latestNews = news.slice(0, 3);

  return (
    <div className="admin-stack">
      <AdminPageHead
        icon={LayoutDashboard}
        title="Tổng quan"
        desc={`Việc đang chờ ở trên, số liệu ở dưới. Lần kéo tin gần nhất: ${new Date(overview.lastCrawlAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}.`}
      />

      {demoMode === "loading" ? (
        <DataSkeleton variant="cards" count={4} />
      ) : demoMode === "error" ? (
        <ErrorState
          title="Không thể tải số liệu tổng quan"
          message="Đã có lỗi khi tải số liệu quản trị. Vui lòng thử lại."
          onRetry={retryDemo}
        />
      ) : demoMode === "empty" ? (
        <EmptyState
          title="Chưa có số liệu"
          description="Hệ thống chưa có tài khoản, tin hay tài liệu nào để thống kê."
          actionLabel="Tải lại số liệu mẫu"
          onAction={retryDemo}
        />
      ) : (
        <>
          <section className="admin-card" aria-labelledby="admin-queue-title">
            <div className="admin-card-head">
              <h2 id="admin-queue-title" className="admin-card-title">
                Chờ xử lý
                <span className="admin-badge admin-badge--gold admin-num">{pendingDocs.length}</span>
              </h2>
              {pendingDocs.length > 0 && (
                <Link href="/admin/library?status=pending" className="admin-btn admin-btn--primary admin-btn--sm">
                  Duyệt tài liệu
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              )}
            </div>

            {pendingDocs.length === 0 ? (
              <p className="admin-subtext">Không còn việc nào chờ xử lý.</p>
            ) : (
              <ul className="admin-queue-list">
                {pendingDocs.map((doc) => (
                  <li key={doc.id} className="admin-queue-item">
                    <FileClock size={18} className="admin-queue-icon" aria-hidden="true" />
                    <span className="admin-queue-text">
                      <strong className="admin-cell-title">{doc.title}</strong>
                      <span className="admin-subtext">
                        Tài liệu chờ duyệt · {doc.courseCode} · {doc.uploadedBy} ·{" "}
                        <span className="admin-num">{new Date(doc.uploadedAt).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</span>
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <AdminOverviewStats
            stats={{
              totalUsers: overview.totalUsers,
              newUsersThisMonth: overview.newUsersThisMonth,
              lockedUsers: MOCK_ADMIN_USERS_RESPONSE.data.filter((u) => u.status === "locked").length,
              hiddenNews: news.filter((n) => !n.isVisible).length,
              totalNews: news.length,
              notices: MOCK_ADMIN_NOTICES_RESPONSE.data.length,
            }}
          />

          <AdminCharts growth={MOCK_MONTHLY_GROWTH_RESPONSE.data} distribution={MOCK_CONTENT_DISTRIBUTION_RESPONSE.data} />

          <section className="admin-card">
            <div className="admin-card-head">
              <h2 className="admin-card-title">Tin mới nhất</h2>
              <Link href="/admin/news" className="admin-btn admin-btn--sm">
                Xem tất cả
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
            <div className="admin-feed-list">
              {latestNews.map((item) => (
                <div key={item.id} className="admin-feed-item">
                  <strong className="admin-feed-title">{item.title}</strong>
                  <span className="admin-subtext">
                    {item.sourceName} ·{" "}
                    <span className="admin-num">{new Date(item.fetchedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</span>
                  </span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
