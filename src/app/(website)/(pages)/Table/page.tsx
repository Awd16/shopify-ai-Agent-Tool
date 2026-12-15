"use client";

import React, { useCallback, useEffect, useState } from "react";

type TableKey = "products" | "inventory" | "orders" | "promotions";

interface TableRowItem {
  id: string;
  f1: string;
  f2: string;
  f3: string;
  f4: string;
}

interface EditingRowState {
  table: TableKey;
  id: string;
  f1: string;
  f2: string;
  f3: string;
  f4: string;
}

interface DraftFields {
  f1: string;
  f2: string;
  f3: string;
  f4: string;
}

const EMPTY_DRAFT: DraftFields = { f1: "", f2: "", f3: "", f4: "" };

const EMPTY_TABLES: Record<TableKey, TableRowItem[]> = {
  products: [],
  inventory: [],
  orders: [],
  promotions: [],
};

export default function TableDirectoryPage() {
  const [rowsByTable, setRowsByTable] =
    useState<Record<TableKey, TableRowItem[]>>(EMPTY_TABLES);
  const [drafts, setDrafts] = useState<Record<TableKey, DraftFields>>({
    products: { ...EMPTY_DRAFT },
    inventory: { ...EMPTY_DRAFT },
    orders: { ...EMPTY_DRAFT },
    promotions: { ...EMPTY_DRAFT },
  });
  const [editing, setEditing] = useState<EditingRowState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/table-records", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not load records");
      }
      setRowsByTable({
        products: Array.isArray(data?.records?.products)
          ? data.records.products
          : [],
        inventory: Array.isArray(data?.records?.inventory)
          ? data.records.inventory
          : [],
        orders: Array.isArray(data?.records?.orders) ? data.records.orders : [],
        promotions: Array.isArray(data?.records?.promotions)
          ? data.records.promotions
          : [],
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to connect to MongoDB API"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  function updateDraftField(
    table: TableKey,
    field: keyof DraftFields,
    value: string
  ) {
    setDrafts((prev) => ({
      ...prev,
      [table]: {
        ...prev[table],
        [field]: value,
      },
    }));
  }

  async function handleAddRecord(e: React.FormEvent, table: TableKey) {
    e.preventDefault();
    const draft = drafts[table];
    const f1 = draft.f1.trim();
    const f2 = draft.f2.trim();
    const f3 = draft.f3.trim();
    const f4 = draft.f4.trim();

    if (!f1 || !f2 || !f3 || !f4) return;

    setBusyKey(`add-${table}`);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const res = await fetch("/api/table-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table, f1, f2, f3, f4 }),
      });
      const data = await res.json();
      if (!res.ok || !data?.record) {
        throw new Error(data?.error || "Failed to save record");
      }

      setRowsByTable((prev) => ({
        ...prev,
        [table]: [...prev[table], data.record],
      }));
      setDrafts((prev) => ({
        ...prev,
        [table]: { ...EMPTY_DRAFT },
      }));
      setStatusMsg(`Saved new record to ${table} in MongoDB Atlas.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Error adding record"
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleConfirmUpdate() {
    if (!editing) return;
    const f1 = editing.f1.trim();
    const f2 = editing.f2.trim();
    const f3 = editing.f3.trim();
    const f4 = editing.f4.trim();

    if (!f1 || !f2 || !f3 || !f4) return;

    setBusyKey(`save-${editing.id}`);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const res = await fetch("/api/table-records", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          table: editing.table,
          f1,
          f2,
          f3,
          f4,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.record) {
        throw new Error(data?.error || "Failed to update record");
      }

      setRowsByTable((prev) => ({
        ...prev,
        [editing.table]: prev[editing.table].map((item) =>
          item.id === editing.id ? data.record : item
        ),
      }));
      setEditing(null);
      setStatusMsg(`Updated record in ${editing.table} in MongoDB Atlas.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Error updating record"
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDelete(table: TableKey, id: string) {
    setBusyKey(`del-${id}`);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const res = await fetch(
        `/api/table-records?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to delete record");
      }

      setRowsByTable((prev) => ({
        ...prev,
        [table]: prev[table].filter((item) => item.id !== id),
      }));
      if (editing?.table === table && editing?.id === id) {
        setEditing(null);
      }
      setStatusMsg(`Deleted record from ${table} in MongoDB Atlas.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Error deleting record"
      );
    } finally {
      setBusyKey(null);
    }
  }

  function renderTableCard(
    title: string,
    addButtonLabel: string,
    table: TableKey,
    headers: [string, string, string, string]
  ) {
    const draft = drafts[table];
    const rows = rowsByTable[table];
    const isAdding = busyKey === `add-${table}`;

    return (
      <section className="rounded-2xl border border-zinc-800 bg-[#0c1210] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <span className="text-xs text-zinc-400">
            Total Records: {rows.length}
          </span>
        </div>

        <form
          onSubmit={(e) => handleAddRecord(e, table)}
          className="rounded-xl border border-zinc-800/90 bg-[#080d0b] p-3.5 space-y-3"
        >
          <p className="text-xs font-semibold text-emerald-300">
            {addButtonLabel}
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <input
              type="text"
              required
              placeholder={headers[0]}
              value={draft.f1}
              onChange={(e) => updateDraftField(table, "f1", e.target.value)}
              className="rounded-lg border border-zinc-800 bg-[#0c1210] px-3 py-2 text-xs text-white placeholder:text-zinc-500"
            />
            <input
              type="text"
              required
              placeholder={headers[1]}
              value={draft.f2}
              onChange={(e) => updateDraftField(table, "f2", e.target.value)}
              className="rounded-lg border border-zinc-800 bg-[#0c1210] px-3 py-2 text-xs text-white placeholder:text-zinc-500"
            />
            <input
              type="text"
              required
              placeholder={headers[2]}
              value={draft.f3}
              onChange={(e) => updateDraftField(table, "f3", e.target.value)}
              className="rounded-lg border border-zinc-800 bg-[#0c1210] px-3 py-2 text-xs text-white placeholder:text-zinc-500"
            />
            <input
              type="text"
              required
              placeholder={headers[3]}
              value={draft.f4}
              onChange={(e) => updateDraftField(table, "f4", e.target.value)}
              className="rounded-lg border border-zinc-800 bg-[#0c1210] px-3 py-2 text-xs text-white placeholder:text-zinc-500"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isAdding}
              className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
            >
              {isAdding ? "Saving..." : addButtonLabel}
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400">
                <th className="py-2.5 px-3">{headers[0]}</th>
                <th className="py-2.5 px-3">{headers[1]}</th>
                <th className="py-2.5 px-3">{headers[2]}</th>
                <th className="py-2.5 px-3">{headers[3]}</th>
                <th className="py-2.5 px-3 text-right">Update</th>
                <th className="py-2.5 px-3 text-right">Delete</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-4 px-3 text-center text-zinc-400"
                  >
                    Loading records from MongoDB Atlas...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-4 px-3 text-center text-zinc-500"
                  >
                    No records in {title}. Add a new record above.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const isEditingThisRow =
                    editing?.table === table && editing?.id === r.id;
                  const isSaving = busyKey === `save-${r.id}`;
                  const isDeleting = busyKey === `del-${r.id}`;

                  return (
                    <tr
                      key={r.id}
                      className="border-b border-zinc-800/60 hover:bg-zinc-900/50"
                    >
                      {isEditingThisRow && editing ? (
                        <>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={editing.f1}
                              onChange={(e) =>
                                setEditing({ ...editing, f1: e.target.value })
                              }
                              className="w-full rounded border border-emerald-500/50 bg-[#080d0b] px-2 py-1 text-xs text-white"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={editing.f2}
                              onChange={(e) =>
                                setEditing({ ...editing, f2: e.target.value })
                              }
                              className="w-full rounded border border-emerald-500/50 bg-[#080d0b] px-2 py-1 text-xs text-white"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={editing.f3}
                              onChange={(e) =>
                                setEditing({ ...editing, f3: e.target.value })
                              }
                              className="w-full rounded border border-emerald-500/50 bg-[#080d0b] px-2 py-1 text-xs text-white"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              value={editing.f4}
                              onChange={(e) =>
                                setEditing({ ...editing, f4: e.target.value })
                              }
                              className="w-full rounded border border-emerald-500/50 bg-[#080d0b] px-2 py-1 text-xs text-white"
                            />
                          </td>
                          <td className="py-2 px-2 text-right">
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={handleConfirmUpdate}
                              className="rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
                            >
                              {isSaving ? "Saving..." : "Save"}
                            </button>
                          </td>
                          <td className="py-2 px-2 text-right">
                            <button
                              type="button"
                              onClick={() => setEditing(null)}
                              className="rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-700 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="py-2.5 px-3 font-mono text-zinc-300">
                            {r.f1}
                          </td>
                          <td className="py-2.5 px-3 text-white font-medium">
                            {r.f2}
                          </td>
                          <td className="py-2.5 px-3 text-zinc-300">{r.f3}</td>
                          <td className="py-2.5 px-3 text-emerald-300">
                            {r.f4}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setEditing({
                                  table,
                                  id: r.id,
                                  f1: r.f1,
                                  f2: r.f2,
                                  f3: r.f3,
                                  f4: r.f4,
                                })
                              }
                              className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                            >
                              Update
                            </button>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => handleDelete(table, r.id)}
                              className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-2.5 py-1 text-xs font-medium text-rose-300 hover:bg-rose-950/50 disabled:opacity-60 cursor-pointer"
                            >
                              {isDeleting ? "Deleting..." : "Delete"}
                            </button>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6 text-zinc-100">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-white">
          Store &amp; Product Management Directory
        </h1>
        
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-4 py-2.5 text-xs text-emerald-300">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 px-4 py-2.5 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {renderTableCard(
        "1. Products",
        "Add Product",
        "products",
        ["ProductID", "ProductName", "Category", "Price"]
      )}

      {renderTableCard(
        "2. Inventory",
        "Add Stock Entry",
        "inventory",
        ["StockID", "ProductSKU", "Location", "Quantity"]
      )}

      {renderTableCard(
        "3. Orders",
        "Add Order",
        "orders",
        ["OrderID", "CustomerName", "TotalAmount", "Status"]
      )}

      {renderTableCard(
        "4. Discounts & Suppliers",
        "Add Promo / Supplier",
        "promotions",
        ["RecordID", "TitleOrPartner", "TypeOrCode", "ValueOrStatus"]
      )}
    </main>
  );
}