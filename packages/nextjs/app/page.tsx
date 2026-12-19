"use client";

import NextLink from "next/link";
import type { NextPage } from "next";

const steps = [
  { emoji: "🥐", title: "Fırın listeler", text: "Akşam kalan pasta ve ekmeği başlangıç ve taban fiyatıyla listeler." },
  {
    emoji: "⏬",
    title: "Fiyat her blokta düşer",
    text: "Fiyat Monad'da blok numarasından hesaplanır, saniyede ~3 kez düşer.",
  },
  {
    emoji: "🤖",
    title: "Ajanın senin yerine kapar",
    text: "Limitini kontrata yazarsın, ajan hedef fiyata gelince alır.",
  },
];

const links = [
  { href: "/showcase", label: "🛒 Vitrin", text: "Ürünleri gör, kapış" },
  { href: "/my-agent", label: "🤖 Ajanım", text: "Bütçe ve limit ver" },
  { href: "/bakery", label: "🥖 Fırın", text: "Artan ürünü listele" },
  { href: "/stage", label: "📺 Canlı pano", text: "Ajanların yarışını izle" },
];

const Home: NextPage = () => {
  return (
    <div className="flex flex-col items-center px-6 py-12 gap-12">
      <div className="text-center max-w-3xl">
        <div className="text-sm uppercase tracking-widest opacity-60 mb-4">Monad Blitz Kayseri v2</div>
        <h1 className="text-6xl font-black mb-4">🍰 Freefall</h1>
        <p className="text-2xl opacity-80">
          Akşam kalan ürünler çöpe gitmesin. Fiyat <span className="text-warning font-bold">her blokta</span> düşer,
          yapay zekâ ajanın senin yerine doğru anda kapar.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3 max-w-5xl w-full">
        {steps.map(s => (
          <div key={s.title} className="card bg-base-100 shadow-xl">
            <div className="card-body">
              <div className="text-5xl">{s.emoji}</div>
              <h2 className="card-title text-xl">{s.title}</h2>
              <p className="opacity-80">{s.text}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 max-w-5xl w-full">
        {links.map(l => (
          <NextLink key={l.href} href={l.href} className="btn btn-lg h-auto py-4 flex-col gap-1 btn-primary">
            <span className="text-xl">{l.label}</span>
            <span className="text-xs font-normal opacity-80">{l.text}</span>
          </NextLink>
        ))}
      </div>

      <p className="text-sm opacity-60 text-center max-w-2xl">
        Fiyat, sıralama ve ajan harcama limitleri tamamen Monad üzerindeki akıllı kontratta. Geç kalan denemeler bile
        zincire “kaçırdı” olarak yazılır.
      </p>
    </div>
  );
};

export default Home;
