export default function AboutPage() {
  const highlights = [
    {
      title: "AI-Guided Shopping",
      detail:
        "Helps customers discover products quickly, compare options, and place orders smoothly.",
    },
    {
      title: "Unified Store Operations",
      detail:
        "Keeps catalog management, orders, analytics, and automation under one dark, distraction-free workspace.",
    },
    {
      title: "Role-Based Access",
      detail:
        "Separates public customer pages and purchasing from restricted store administration.",
    },
  ];

  return (
    <main className="min-h-screen bg-[#070b0a] text-zinc-100">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-8">
        <section className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#0e1814] via-[#0c1210] to-[#080d0b] p-6 sm:p-10">
          <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            About Platform
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Built for Fast, Intelligent Commerce
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
            Our platform pairs conversational AI with connected storefront
            workflows so shoppers get immediate answers while store owners manage
            operations cleanly.
          </p>
        </section>

        <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {highlights.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-6 space-y-2.5"
            >
              <h2 className="text-base font-semibold text-white">
                {item.title}
              </h2>
              <p className="text-xs leading-relaxed text-zinc-400 sm:text-sm">
                {item.detail}
              </p>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}