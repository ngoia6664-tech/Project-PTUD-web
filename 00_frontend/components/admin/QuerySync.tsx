"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";

type Apply = (params: URLSearchParams) => void;

function Watch({ apply }: { apply: Apply }) {
  const params = useSearchParams();
  useEffect(() => apply(params), [params, apply]);
  return null;
}

/** Đưa query (?status=, ?tab=) vào state mỗi khi URL đổi, kể cả khi vẫn ở cùng trang. `apply` phải ổn định (useCallback). */
export default function QuerySync({ apply }: { apply: Apply }) {
  return (
    <Suspense fallback={null}>
      <Watch apply={apply} />
    </Suspense>
  );
}
