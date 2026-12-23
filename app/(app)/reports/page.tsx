import type { Metadata } from "next";
import { requireWarehouse } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { getStockReport } from "@/lib/queries";
import ReportView from "./report-view";

export const metadata: Metadata = { title: "Reports" };

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const warehouse = await requireWarehouse();
  const today = dayKey(new Date().toISOString());
  return (
    <div className="md:max-w-3xl">
      <h1 className="mb-4 text-[22px] font-semibold leading-tight tracking-tight md:text-[24px]">Reports</h1>
      <ReportView initial={await getStockReport(warehouse.key, "weekly", today)} />
    </div>
  );
}
