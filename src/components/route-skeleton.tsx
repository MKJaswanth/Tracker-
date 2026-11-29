import { Card } from "./ui/primitives";

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y divide-slate-100">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex items-center justify-between gap-3 py-3.5 px-4 animate-pulse"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="h-10 w-10 rounded-xl bg-slate-200/70 shrink-0" />
            <div className="space-y-2 flex-1 max-w-[200px]">
              <div className="h-3.5 w-3/4 rounded bg-slate-200/80" />
              <div className="h-2.5 w-1/2 rounded bg-slate-100" />
            </div>
          </div>
          <div className="space-y-1.5 flex flex-col items-end">
            <div className="h-3.5 w-16 rounded bg-slate-200/80" />
            <div className="h-2.5 w-8 rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function RouteSkeleton() {
  return (
    <div className="min-h-screen bg-[#f8f9fa] flex flex-col md:flex-row">
      {/* Top animated progress bar */}
      <div className="fixed top-0 inset-x-0 z-50 h-0.5 bg-teal-600/20 overflow-hidden">
        <div className="h-full w-1/2 bg-teal-700 animate-pulse" />
      </div>

      {/* Desktop Sidebar Placeholder */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200/90 bg-white p-5 space-y-6">
        <div className="h-8 w-36 rounded-lg bg-slate-100 animate-pulse" />
        <div className="h-10 w-full rounded-xl bg-teal-700/15 animate-pulse" />
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-10 w-full rounded-xl bg-slate-100 animate-pulse"
            />
          ))}
        </div>
      </aside>

      {/* Mobile Header Placeholder */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white px-4 h-14">
        <div className="h-6 w-32 rounded-lg bg-slate-100 animate-pulse" />
        <div className="h-6 w-20 rounded-full bg-slate-100 animate-pulse" />
      </header>

      {/* Main Content Skeleton */}
      <main className="flex-1 md:pl-60 pb-24 md:pb-10">
        <div className="mx-auto max-w-4xl px-4 py-5 sm:px-6 sm:py-7 space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <div className="h-6 w-36 rounded-lg bg-slate-200/80 animate-pulse" />
              <div className="h-3 w-48 rounded bg-slate-100 animate-pulse" />
            </div>
            <div className="h-9 w-28 rounded-xl bg-white border border-slate-200 animate-pulse" />
          </div>

          <Card className="p-5 space-y-4 animate-pulse">
            <div className="h-8 w-40 rounded-lg bg-slate-200/80" />
            <div className="h-2 w-full rounded-full bg-slate-100" />
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="h-10 rounded-lg bg-slate-100" />
              <div className="h-10 rounded-lg bg-slate-100" />
            </div>
          </Card>

          <Card className="overflow-hidden">
            <ListSkeleton rows={5} />
          </Card>
        </div>
      </main>
    </div>
  );
}
