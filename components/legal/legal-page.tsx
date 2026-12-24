import type { ReactNode } from "react";
import Link from "next/link";

export type LegalSection = { id: string; title: string; body: ReactNode };

/** Shared layout for NodeBN's legal pages: logo bar, title, contents, sections. */
export function LegalPage({
  title,
  intro,
  updated,
  sections,
  current,
}: {
  title: string;
  intro: ReactNode;
  updated: string;
  sections: LegalSection[];
  current: "terms" | "privacy" | "refunds";
}) {
  const others = [
    { key: "terms", href: "/legal/terms-of-service", label: "Terms of Service" },
    { key: "privacy", href: "/legal/privacy-policy", label: "Privacy Policy" },
    { key: "refunds", href: "/legal/refund-policy", label: "Refund Policy" },
  ].filter((o) => o.key !== current);

  const toc = (
    <ol className="space-y-1 text-sm">
      {sections.map((s, i) => (
        <li key={s.id}>
          <a href={`#${s.id}`} className="flex gap-2 rounded-lg px-2 py-1.5 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950">
            <span className="w-5 shrink-0 tabular-nums text-zinc-400">{i + 1}.</span>
            <span>{s.title}</span>
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-zinc-900">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#07080d]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5">
          <Link href="/?home=1" aria-label="NodeBN home" className="inline-flex">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/home/logo-white.png" alt="NodeBN" width={432} height={115} className="h-6 w-auto" />
          </Link>
          <Link href="/seller-register" className="rounded-xl bg-[#25D366] px-3.5 py-2 text-sm font-extrabold text-[#04140a]">
            Start free
          </Link>
        </div>
      </header>

      <div className="relative overflow-hidden bg-[#07080d] text-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(480px_300px_at_85%_0%,rgba(37,211,102,.22),transparent_65%)]" />
        <div className="relative mx-auto max-w-5xl px-5 pb-10 pt-8 sm:pb-12 sm:pt-12">
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#4ade80]">Legal</p>
          <h1 className="mt-2 text-[32px] font-black leading-tight tracking-tight sm:text-5xl">{title}</h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-white/70 sm:text-base">{intro}</p>
          <p className="mt-4 text-sm text-white/50">Last updated {updated}</p>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-5 py-8 lg:grid lg:grid-cols-[220px_1fr] lg:gap-10 lg:py-12">
        {/* Phones: tap to open. Laptops: list stays beside the text. */}
        <details className="group mb-5 rounded-2xl bg-white shadow-[0_1px_0_rgba(15,23,42,.06),0_8px_24px_rgba(15,23,42,.06)] lg:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3.5 text-sm font-bold [&::-webkit-details-marker]:hidden">
            Contents · {sections.length} sections
            <span className="text-zinc-400 transition group-open:rotate-180" aria-hidden>▾</span>
          </summary>
          <div className="border-t border-zinc-100 px-2 pb-3 pt-2">{toc}</div>
        </details>
        <nav aria-label="Contents" className="hidden lg:block">
          <div className="sticky top-20 rounded-2xl bg-white p-4 shadow-[0_1px_0_rgba(15,23,42,.06),0_8px_24px_rgba(15,23,42,.06)]">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-500">Contents</p>
            {toc}
          </div>
        </nav>

        <main className="min-w-0 space-y-4">
          {sections.map((s, i) => (
            <section
              key={s.id}
              id={s.id}
              className="scroll-mt-20 rounded-2xl bg-white p-5 shadow-[0_1px_0_rgba(15,23,42,.06),0_8px_24px_rgba(15,23,42,.06)] sm:p-7"
            >
              <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                <span className="mr-2 text-[#16a34a]">{i + 1}.</span>
                {s.title}
              </h2>
              <div className="legal-body mt-3 space-y-3 text-[15px] leading-relaxed text-zinc-700 [&_b]:text-zinc-900 [&_h3]:mt-5 [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-zinc-900 [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_a]:font-semibold [&_a]:text-[#15803d] [&_a]:underline-offset-2 hover:[&_a]:underline">
                {s.body}
              </div>
            </section>
          ))}

          <footer className="pt-6 text-center text-sm text-zinc-500">
            <p>
              {others.map((o, i) => (
                <span key={o.key}>
                  {i ? " · " : ""}
                  <Link href={o.href} className="font-semibold text-zinc-700 hover:underline">{o.label}</Link>
                </span>
              ))}
              {" · "}
              <Link href="/?home=1" className="font-semibold text-zinc-700 hover:underline">Home</Link>
            </p>
            <p className="mt-2">© {new Date().getFullYear()} NodeBN</p>
          </footer>
        </main>
      </div>
    </div>
  );
}
