import { lazy, Suspense } from "react";
import {
  ShoppingCart,
  Users,
  Package,
  IndianRupee,
} from "lucide-react";

import DashboardLayout from "../../components/layout/DashboardLayout";
import KPIcard from "../../components/dashboard/KPIcard";
import { useDashboard } from "../../hooks/useDashboard";

// Load heavy dashboard sections only after the main dashboard is visible
const RevenueChart = lazy(
  () => import("../../components/dashboard/RevenueChart")
);

const RecentOrders = lazy(
  () => import("../../components/dashboard/RecentOrders")
);

const LowStock = lazy(
  () => import("../../components/dashboard/LowStock")
);

const AIInsight = lazy(
  () => import("../../components/dashboard/AIInsight")
);

const QuickActions = lazy(
  () => import("../../components/dashboard/QuickActions")
);

function SectionLoader() {
  return (
    <div className="flex min-h-[180px] items-center justify-center rounded-2xl border border-border bg-surface">
      <div className="text-sm text-text-secondary">
        Loading section...
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const {
    data,
    isLoading,
    isError,
  } = useDashboard();

  /*
   * IMPORTANT:
   * We do NOT block the entire dashboard anymore.
   * The layout and KPI cards appear immediately.
   */

  return (
    <DashboardLayout>
      <div className="space-y-8">

        {/* HEADER */}
        <div>
          <h1 className="text-4xl font-bold text-text-primary">
            Dashboard
          </h1>

          <p className="mt-2 text-text-secondary">
            Welcome back 👋
          </p>
        </div>

        {/* KPI CARDS */}
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">

          <KPIcard
            title="Revenue"
            value={
              isLoading
                ? "..."
                : `₹${Number(
                    data?.revenue ?? 0
                  ).toLocaleString("en-IN")}`
            }
            change="+12.5%"
            icon={IndianRupee}
          />

          <KPIcard
            title="Orders"
            value={
              isLoading
                ? "..."
                : String(data?.orders ?? 0)
            }
            change="+8.1%"
            icon={ShoppingCart}
          />

          <KPIcard
            title="Customers"
            value={
              isLoading
                ? "..."
                : String(data?.customers ?? 0)
            }
            change="+5.7%"
            icon={Users}
          />

          <KPIcard
            title="Products"
            value={
              isLoading
                ? "..."
                : String(data?.products ?? 0)
            }
            change="+3.2%"
            icon={Package}
          />

        </div>

        {/* ERROR MESSAGE */}
        {isError && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-500">
            Dashboard data is temporarily unavailable.
            Please check your backend connection.
          </div>
        )}

        {/* HEAVY SECTIONS LOAD AFTER MAIN UI */}
        <Suspense fallback={<SectionLoader />}>
          <div className="grid gap-6 xl:grid-cols-3">

            <div className="xl:col-span-2">
              <RevenueChart />
            </div>

            <LowStock />

          </div>
        </Suspense>

        <Suspense fallback={<SectionLoader />}>
          <div className="grid gap-6 xl:grid-cols-3">

            <div className="xl:col-span-2">
              <RecentOrders />
            </div>

            <AIInsight />

          </div>
        </Suspense>

        <Suspense fallback={<SectionLoader />}>
          <QuickActions />
        </Suspense>

      </div>
    </DashboardLayout>
  );
}