"use client";

import React from "react";

interface PaginationBarProps {
  total: number;
  page: number;
  pageSize: number;
  isCoach?: boolean;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
}

export function paginateList<T>(list: T[], page: number, pageSize: number) {
  const total = list.length;
  const safeSize = Math.max(5, Number(pageSize || 5));
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const safePage = Math.max(1, Math.min(Number(page || 1), totalPages));
  const startIdx = (safePage - 1) * safeSize;
  const slice = list.slice(startIdx, startIdx + safeSize);
  return { slice, page: safePage, pageSize: safeSize, total, totalPages, startIdx };
}

export default function PaginationBar({
  total,
  page,
  pageSize,
  isCoach = true,
  onPageChange,
  onPageSizeChange,
}: PaginationBarProps) {
  if (total === 0) return null;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.max(1, Math.min(page, totalPages));
  const startIdx = (safePage - 1) * pageSize;
  const fromNum = startIdx + 1;
  const toNum = Math.min(startIdx + pageSize, total);
  const sizes = isCoach ? [5, 10, 15, 20, 25, 50] : [10, 15, 25, 50];
  if (!sizes.includes(pageSize)) sizes.push(pageSize);
  sizes.sort((a, b) => a - b);

  return (
    <div className="pagination-bar">
      <div className="pagination-info">
        Menampilkan <b>{fromNum}-{toNum}</b> dari <b>{total}</b> data &bull; Hal.{" "}
        <b>
          {safePage}/{totalPages}
        </b>
      </div>
      <div className="pagination-controls">
        <label
          style={{
            fontSize: "0.76rem",
            color: "var(--slate-600)",
            fontWeight: 700,
          }}
        >
          Baris:{" "}
          <select
            className="pagination-size-select"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
          >
            {sizes.map((sz) => (
              <option key={sz} value={sz}>
                {sz}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="pg-btn"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          <i className="ri-arrow-left-s-line" /> Prev
        </button>
        <button type="button" className="pg-btn active" disabled>
          {safePage}
        </button>
        <button
          type="button"
          className="pg-btn"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          Next <i className="ri-arrow-right-s-line" />
        </button>
      </div>
    </div>
  );
}
