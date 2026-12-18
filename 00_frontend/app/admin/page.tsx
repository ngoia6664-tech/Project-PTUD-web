"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FileClock,
  LayoutDashboard,
  UserCheck,
} from "lucide-react";
import AdminPageHead from "@/components/admin/AdminPageHead";
import AdminOverviewStats from "@/components/admin/AdminOverviewStats";
import AdminCharts from "@/components/admin/AdminCharts";
import {
  DataSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/DataStates";
import { useDemoState } from "@/components/ui/useDemoState";
import { ApiError } from "@/lib/api";
import {
  getAdminDocuments,
  getAdminNews,
  getAdminUsers,
  type AdminNews,
  type AdminDocument,
  type AdminDocumentCategory,
  type AdminUser,
} from "@/lib/adminApi";
import type {
  CategoryDistributionPoint,
  MonthlyGrowthPoint,
} from "@/lib/mock/admin";

/**
 * Trang Tổng quan (/admin):
 * - Gọi song song GET /api/admin/users và GET /api/admin/documents rồi tính toàn bộ số liệu ở client.
 * - Khối "Chờ xử lý" (nằm dưới thẻ KPI và biểu đồ): gom gọn tài khoản chờ duyệt và tối đa 3 tài liệu chờ duyệt mới nhất.
 * - 4 thẻ KPI (Tài khoản, Đang bị khóa, Tài khoản chờ duyệt, Tài liệu đã duyệt) và 2 biểu đồ: 100% dữ liệu thật.
 * - Khối "Tin mới nhất" tải riêng để lỗi tin tức không làm mất số liệu tổng quan.
 * - Hỗ trợ ?demo=loading|empty|error.
 */

const VN_TIME_ZONE = "Asia/Ho_Chi_Minh";
const MAX_QUEUE_DOCS = 3;

const VN_YEAR_MONTH_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: VN_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
});

const DOC_CATEGORY_LABEL: Record<AdminDocumentCategory, string> = {
  security: "An toàn thông tin",
  it: "Công nghệ thông tin",
  electronics: "Điện tử – Viễn thông",
  general: "Đại cương",
  other: "Khác",
};

interface OverviewFetchState {
  tick: number | null;
  users: AdminUser[];
  documents: AdminDocument[];
  loadedAt: Date | null;
  error: string | null;
}

function getVnYearMonth(
  input: Date | string,
): { year: number; month: number } | null {
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return null;
  const parts = VN_YEAR_MONTH_FORMATTER.formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return null;
  return { year, month };
}

function toMonthIndex(ym: { year: number; month: number }): number {
  return ym.year * 12 + (ym.month - 1);
}

function formatVnDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("vi-VN", { timeZone: VN_TIME_ZONE });
}

function buildLastSixMonthsGrowth(
  users: AdminUser[],
  referenceDate: Date,
): MonthlyGrowthPoint[] {
  const currentYm = getVnYearMonth(referenceDate);
  if (!currentYm) return [];
  const currentIdx = toMonthIndex(currentYm);

  const userMonthIndices = users
    .map((u) => getVnYearMonth(u.created_at))
    .filter((ym): ym is { year: number; month: number } => ym !== null)
    .map(toMonthIndex);

  const points: MonthlyGrowthPoint[] = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const bucketIdx = currentIdx - offset;
    const month = (((bucketIdx % 12) + 12) % 12) + 1;
    let newUsers = 0;
    let totalUsers = 0;
    for (const uIdx of userMonthIndices) {
      if (uIdx === bucketIdx) newUsers += 1;
      if (uIdx <= bucketIdx) totalUsers += 1;
    }
    points.push({
      month: `T${month}`,
      totalUsers,
      newUsers,
    });
  }
  return points;
}

function buildApprovedDocDistribution(
  documents: AdminDocument[],
): CategoryDistributionPoint[] {
  let securityCount = 0;
  let itCount = 0;
  let electronicsCount = 0;
  let generalOtherCount = 0;

  for (const doc of documents) {
    if (doc.status !== "approved") continue;
    if (doc.category === "security") {
      securityCount += 1;
    } else if (doc.category === "it") {
      itCount += 1;
    } else if (doc.category === "electronics") {
      electronicsCount += 1;
    } else {
      generalOtherCount += 1;
    }
  }

  return [
    { label: "An toàn thông tin", count: securityCount, color: "var(--text-main)" },
    { label: "Công nghệ thông tin", count: itCount, color: "var(--gold)" },
    { label: "Điện tử – Viễn thông", count: electronicsCount, color: "var(--text-sub)" },
    { label: "Đại cương & Kỹ năng", count: generalOtherCount, color: "var(--border-strong)" },
  ];
}

function LatestAdminNews() {
  const [reloadTick, setReloadTick] = useState(0);
  const [state, setState] = useState<{ tick: number | null; items: AdminNews[]; error: string | null }>({
    tick: null, items: [], error: null,
  });

  useEffect(() => {
    const controller = new AbortController();
    getAdminNews(5, controller.signal).then((items) => {
      if (controller.signal.aborted) return;
      setState({ tick: reloadTick, items, error: null });
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      setState({ tick: reloadTick, items: [], error: error instanceof Error ? error.message : "Chưa tải được tin." });
    });
    return () => controller.abort();
  }, [reloadTick]);

  return (
    <section className="admin-card" aria-labelledby="admin-latest-news-title">
      <div className="admin-card-head">
        <h2 id="admin-latest-news-title" className="admin-card-title">Tin mới nhất</h2>
        <Link className="admin-btn admin-btn--sm admin-btn--tall" style={{ boxShadow: "none" }} href="/admin/news">Quản lý tin <ArrowRight size={14} aria-hidden="true" /></Link>
      </div>
      {state.tick !== reloadTick ? <DataSkeleton variant="list" count={5} /> : state.error ? (
        <ErrorState title="Chưa tải được tin" message={state.error} onRetry={() => setReloadTick((value) => value + 1)} />
      ) : state.items.length === 0 ? (
        <EmptyState title="Chưa có tin tức" description="Tin tức sẽ xuất hiện sau khi đồng bộ từ nguồn của trường." />
      ) : (
        <ul className="admin-queue-list">
          {state.items.slice(0, 5).map((item) => (
            <li className="admin-queue-item" key={item.id}>
              <span className="admin-queue-text">
                <strong className="admin-queue-title" title={item.title}>{item.title}</strong>
                <span className="admin-subtext">{item.source_name || "Chưa có nguồn"} · {item.published_at ? formatVnDate(item.published_at) : "Chưa có ngày"}</span>
              </span>
              {item.is_edited && <span className="admin-badge admin-badge--gold" style={{ borderWidth: 2 }}>Đã sửa</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function AdminOverviewPage() {
  const { demoMode, retryDemo } = useDemoState();
  const [reloadTick, setReloadTick] = useState(0);
  const [fetchState, setFetchState] = useState<OverviewFetchState>({
    tick: null,
    users: [],
    documents: [],
    loadedAt: null,
    error: null,
  });

  const isLoading = fetchState.tick !== reloadTick;
  const loadError = fetchState.tick === reloadTick ? fetchState.error : null;

  useEffect(() => {
    if (demoMode !== "normal") return;

    let active = true;
    const controller = new AbortController();

    Promise.all([
      getAdminUsers(undefined, controller.signal),
      getAdminDocuments(undefined, controller.signal),
    ])
      .then(([users, documents]) => {
        if (!active || controller.signal.aborted) return;
        setFetchState({
          tick: reloadTick,
          users,
          documents,
          loadedAt: new Date(),
          error: null,
        });
      })
      .catch((err: unknown) => {
        if (!active || controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) {
          // apiFetch đã xóa token và chuyển hướng về /login
          return;
        }
        const message =
          err instanceof Error && err.message
            ? err.message
            : "Đã có lỗi khi tải số liệu quản trị. Vui lòng thử lại.";
        setFetchState({
          tick: reloadTick,
          users: [],
          documents: [],
          loadedAt: null,
          error: message,
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [demoMode, reloadTick]);

  const computed = useMemo(() => {
    const { users, documents, loadedAt } = fetchState;
    const referenceDate = loadedAt ?? new Date(0);
    const currentYm = loadedAt ? getVnYearMonth(referenceDate) : null;

    let newUsersThisMonth = 0;
    let lockedUsers = 0;
    let pendingUsersCount = 0;
    const userNameById = new Map<number, string>();

    for (const user of users) {
      userNameById.set(user.id, user.full_name);
      if (user.status === "locked") lockedUsers += 1;
      if (user.status === "pending") pendingUsersCount += 1;
      if (currentYm) {
        const createdYm = getVnYearMonth(user.created_at);
        if (
          createdYm &&
          createdYm.year === currentYm.year &&
          createdYm.month === currentYm.month
        ) {
          newUsersThisMonth += 1;
        }
      }
    }

    let approvedDocsCount = 0;
    const pendingDocsRaw: AdminDocument[] = [];
    for (const doc of documents) {
      if (doc.status === "approved") {
        approvedDocsCount += 1;
      } else if (doc.status === "pending") {
        pendingDocsRaw.push(doc);
      }
    }

    const pendingDocs = [...pendingDocsRaw].sort((a, b) => {
      const timeA = Date.parse(a.created_at);
      const timeB = Date.parse(b.created_at);
      const validA = Number.isFinite(timeA);
      const validB = Number.isFinite(timeB);
      if (validA && validB && timeA !== timeB) return timeB - timeA;
      if (validA !== validB) return validB ? 1 : -1;
      return b.id - a.id;
    });

    const growth = loadedAt
      ? buildLastSixMonthsGrowth(users, referenceDate)
      : [];
    const distribution = buildApprovedDocDistribution(documents);

    return {
      totalUsers: users.length,
      newUsersThisMonth,
      lockedUsers,
      pendingUsersCount,
      approvedDocsCount,
      totalDocsCount: documents.length,
      pendingDocs,
      userNameById,
      growth,
      distribution,
    };
  }, [fetchState]);

  function reloadOverview() {
    setReloadTick((t) => t + 1);
  }

  const totalPendingCount =
    computed.pendingUsersCount + computed.pendingDocs.length;
  const visiblePendingDocs = computed.pendingDocs.slice(0, MAX_QUEUE_DOCS);

  return (
    <div className="admin-stack">
      <AdminPageHead
        icon={LayoutDashboard}
        title="Tổng quan"
        desc="Số liệu ở trên, việc đang chờ duyệt ở dưới."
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
          description="Hệ thống chưa có tài khoản hay tài liệu nào để thống kê."
          actionLabel="Tải lại số liệu"
          onAction={retryDemo}
        />
      ) : isLoading ? (
        <DataSkeleton variant="cards" count={4} />
      ) : loadError ? (
        <ErrorState
          title="Không thể tải số liệu tổng quan"
          message={loadError}
          onRetry={reloadOverview}
        />
      ) : (
        <>
          <AdminOverviewStats
            stats={{
              totalUsers: computed.totalUsers,
              newUsersThisMonth: computed.newUsersThisMonth,
              lockedUsers: computed.lockedUsers,
              pendingUsers: computed.pendingUsersCount,
              approvedDocs: computed.approvedDocsCount,
              totalDocs: computed.totalDocsCount,
            }}
          />

          <AdminCharts
            growth={computed.growth}
            distribution={computed.distribution}
          />

          <section className="admin-card" aria-labelledby="admin-queue-title">
            <div className="admin-card-head">
              <h2 id="admin-queue-title" className="admin-card-title">
                Chờ xử lý
                <span className="admin-badge admin-badge--gold admin-num">
                  {totalPendingCount}
                </span>
              </h2>
              {totalPendingCount > 0 && (
                <span className="admin-subtext admin-num">
                  {[
                    computed.pendingUsersCount > 0
                      ? `${computed.pendingUsersCount} tài khoản`
                      : "",
                    computed.pendingDocs.length > 0
                      ? `${computed.pendingDocs.length} tài liệu`
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              )}
            </div>

            {totalPendingCount === 0 ? (
              <p className="admin-subtext">
                Hiện không có tài khoản hay tài liệu nào đang chờ duyệt.
              </p>
            ) : (
              <>
                <ul className="admin-queue-list">
                  {computed.pendingUsersCount > 0 && (
                    <li className="admin-queue-item admin-queue-item--summary">
                      <UserCheck
                        size={18}
                        className="admin-queue-icon"
                        aria-hidden="true"
                      />
                      <span className="admin-queue-text">
                        <strong className="admin-queue-title">
                          {computed.pendingUsersCount} tài khoản chờ duyệt
                        </strong>
                        <span className="admin-subtext">
                          Sinh viên mới đăng ký đang chờ phê duyệt tài khoản
                        </span>
                      </span>
                      <Link
                        href="/admin/users?status=pending"
                        className="admin-btn admin-btn--gold admin-btn--sm admin-queue-action"
                      >
                        Duyệt tài khoản
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    </li>
                  )}

                  {visiblePendingDocs.map((doc) => {
                    const uploaderName =
                      computed.userNameById.get(doc.user_id) ??
                      `User #${doc.user_id}`;
                    const categoryLabel =
                      DOC_CATEGORY_LABEL[doc.category] ?? "Khác";
                    return (
                      <li key={doc.id} className="admin-queue-item">
                        <FileClock
                          size={18}
                          className="admin-queue-icon"
                          aria-hidden="true"
                        />
                        <span className="admin-queue-text">
                          <strong
                            className="admin-queue-title"
                            title={doc.title}
                          >
                            {doc.title}
                          </strong>
                          <span className="admin-subtext">
                            Tài liệu chờ duyệt · {categoryLabel} ·{" "}
                            {uploaderName} ·{" "}
                            <span className="admin-num">
                              {formatVnDate(doc.created_at)}
                            </span>
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>

                {computed.pendingDocs.length > 0 && (
                  <div className="admin-queue-footer">
                    <Link
                      href="/admin/library?status=pending"
                      className="admin-queue-more"
                    >
                      Xem tất cả {computed.pendingDocs.length} tài liệu
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </>
            )}
          </section>

          <LatestAdminNews />
        </>
      )}
    </div>
  );
}
