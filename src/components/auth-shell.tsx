import Link from "next/link";
import { IndianRupee } from "lucide-react";
import { Card } from "@/components/ui/primitives";

export function AuthShell({
  activeTab,
  title,
  subtitle,
  children,
}: {
  activeTab: "login" | "register";
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#f8f9fa] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-[400px] space-y-5">
        {/* Minimal Brand Header */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
              <IndianRupee className="h-4 w-4 stroke-[2.5]" />
            </div>
            <div>
              <span className="text-sm font-semibold tracking-tight text-slate-900 block leading-none">
                Family Ledger
              </span>
              <span className="text-[11px] text-slate-500 mt-0.5 block">
                Personal &amp; household tracker
              </span>
            </div>
          </div>

          <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
            INR ₹
          </span>
        </div>

        {/* Auth Card */}
        <Card className="p-6 sm:p-7 border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
          {/* Segmented Route Switch */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 mb-6">
            <Link
              href="/login"
              className={`flex h-9 items-center justify-center rounded-lg text-xs font-semibold transition-all ${
                activeTab === "login"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className={`flex h-9 items-center justify-center rounded-lg text-xs font-semibold transition-all ${
                activeTab === "register"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Create account
            </Link>
          </div>

          <div className="mb-5">
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">
              {title}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          </div>

          {children}
        </Card>
      </div>
    </div>
  );
}
