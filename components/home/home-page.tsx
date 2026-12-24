"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import "./home.css";

type Lang = "en" | "bm";

/** A real store shown on the homepage (from the Discover list). */
export type HomeStore = {
  name: string;
  slug: string;
  logoUrl: string;
  category: string | null;
  productCount: number;
  verified: boolean;
  accent: string | null;
  photos: string[];
};

const CATEGORY: Record<string, [string, string]> = {
  food: ["Food & kuih", "Makanan & kuih"],
  drinks: ["Drinks & desserts", "Minuman & pencuci mulut"],
  fashion: ["Fashion", "Fesyen"],
  beauty: ["Beauty", "Kecantikan"],
  topup: ["Top-up & digital", "Top-up & digital"],
  thrift: ["Thrift & preloved", "Barang terpakai"],
  home: ["Home & living", "Rumah & gaya hidup"],
  gifts: ["Gifts & flowers", "Hadiah & bunga"],
  services: ["Services", "Perkhidmatan"],
  other: ["Other", "Lain-lain"],
};

const T = {
  en: {
    signIn: "Sign in",
    pill: "🇧🇳 Made for Brunei sellers",
    h1a: "Your online shop,",
    h1b: "ready in 5 minutes.",
    lead: ["Customers order in one tap. Orders land in your ", "WhatsApp", " and payments go straight to your bank."],
    cta: "Start selling free →",
    seeStore: "See a store ›",
    trust: ["Free to start", "14-day Pro trial", "No app needed"],
    n1: ["New order · BND 25.00", "Valorant 1000 VP · just now"],
    n2: ["Order sent to WhatsApp", "items, total & bank"],
    paidTo: "Get paid to",
    cash: "Cash",
    why: "Why NodeBN",
    baH: ["Stop answering", '"how much?" all day'],
    baS: "Same order. Before and after NodeBN.",
    before: "Before",
    after: "With NodeBN",
    chat: [["in", "Kuih lapis ada lagi?"], ["out", "Ada 😊"], ["in", "Berapa 1 box?"], ["out", "BND 8"], ["in", "Boleh delivery Gadong?"], ["out", "Boleh, +BND 2"], ["in", "Sabtu pukul 2 boleh?"], ["in", "Transfer mana ah?"], ["out", "BIBD 0001-xxxx"], ["in", "Dah transfer 2 box"], ["out", "Siapa ni ah? 😅"]],
    beforeMeta: "11 messages · 40 min",
    afterMeta: ["1 message · 30 seconds", "Name, date, total & bank all in ✓"],
    howE: "How it works",
    howH: "From sign-up to your first order",
    vid: "Set up a store in under a minute",
    steps: [
      ["Create your store", "Your store name, WhatsApp and email. A short guide helps you add your bank, delivery and first product."],
      ["Share your link", "Post nodebn.vercel.app/yourshop on Instagram, TikTok and WhatsApp Status."],
      ["Get orders on WhatsApp", "Every order arrives neat, with items and total. Customers pay your bank."],
    ],
    storesE: "Real stores",
    storesH: "Brunei sellers already on NodeBN",
    storesS: "Tap a store to see what your shop could look like.",
    products: (n: number) => `${n} product${n === 1 ? "" : "s"}`,
    store: "Store",
    moreStores: "Discover more stores →",
    featE: "Features",
    featH: "Everything a small seller needs",
    feats: [
      ["link", "Your own link", "Your logo, colour and cover photo."],
      ["bell", "Order alerts", "A phone alert for every new order."],
      ["box", "Stock that adds up", "Never sell what you don't have."],
      ["bank", "Paid your way", "BIBD, Baiduri, TAIB, SCB or cash."],
      ["cal", "Order dates", "Customers pick your open days."],
      ["badge", "Verified tick", "Stand out on Discover with Pro."],
    ],
    priceE: "Pricing",
    priceH: "Simple prices",
    priceS: "Start free. Upgrade when you grow.",
    month: "/month",
    trialTag: "14-DAY FREE TRIAL",
    plans: [
      ["Free", "BND 0", ["25 products", "Orders on WhatsApp", "1 payment method"]],
      ["Pro", "BND 15", ["200 products, all payment methods", "New-order alerts & sales summary", "Verified tick, no NodeBN branding"]],
      ["Business", "BND 45", ["Unlimited everything", "Priority support"]],
    ],
    faqE: "FAQ",
    faqH: "Questions",
    faq: [
      ["Do my customers need an app?", "No. They open your store link in any browser and order in one tap."],
      ["How do I get paid?", "Customers transfer straight to your own bank account (BIBD, Baiduri, TAIB, Standard Chartered or BIBD VCard) or pay cash. NodeBN never holds your money."],
      ["Can I use it with Instagram and TikTok?", "Yes. Put your store link in your bio, stories and posts. Customers tap it and order."],
      ["Can I cancel any time?", "Yes. If you don't renew a paid plan, your store moves to Free and keeps taking orders."],
    ],
    finalH: "Start selling today",
    finalS: "Free to start · Set up in 5 minutes",
    finalB: "Create my store →",
    footer: ["Terms", "Privacy", "Refunds", "Discover stores"],
    stickyA: "Start your store free",
    stickyB: "14-day Pro trial included",
    stickyC: "Start free →",
  },
  bm: {
    signIn: "Log masuk",
    pill: "🇧🇳 Dibuat untuk peniaga Brunei",
    h1a: "Kedai online kamu,",
    h1b: "siap dalam 5 minit.",
    lead: ["Pelanggan order dengan satu tekan. Order terus masuk ", "WhatsApp", " kamu dan bayaran terus ke bank kamu."],
    cta: "Mula berniaga percuma →",
    seeStore: "Tengok kedai ›",
    trust: ["Percuma untuk mula", "Percubaan Pro 14 hari", "Tiada app diperlukan"],
    n1: ["Order baru · BND 25.00", "Valorant 1000 VP · baru tadi"],
    n2: ["Order dihantar ke WhatsApp", "barang, jumlah & bank"],
    paidTo: "Terima bayaran ke",
    cash: "Tunai",
    why: "Kenapa NodeBN",
    baH: ["Tak payah jawab", '"berapa?" sepanjang hari'],
    baS: "Order yang sama. Sebelum dan selepas NodeBN.",
    before: "Sebelum",
    after: "Dengan NodeBN",
    chat: [["in", "Kuih lapis ada lagi?"], ["out", "Ada 😊"], ["in", "Berapa 1 box?"], ["out", "BND 8"], ["in", "Boleh delivery Gadong?"], ["out", "Boleh, +BND 2"], ["in", "Sabtu pukul 2 boleh?"], ["in", "Transfer mana ah?"], ["out", "BIBD 0001-xxxx"], ["in", "Dah transfer 2 box"], ["out", "Siapa ni ah? 😅"]],
    beforeMeta: "11 mesej · 40 minit",
    afterMeta: ["1 mesej · 30 saat", "Nama, tarikh, jumlah & bank semua ada ✓"],
    howE: "Cara ia berfungsi",
    howH: "Dari daftar hingga order pertama",
    vid: "Buka kedai dalam masa kurang seminit",
    steps: [
      ["Buka kedai kamu", "Nama kedai, WhatsApp dan emel. Panduan ringkas bantu kamu tambah bank, penghantaran dan produk pertama."],
      ["Kongsi link kamu", "Letak nodebn.vercel.app/kedaikamu di Instagram, TikTok dan Status WhatsApp."],
      ["Terima order di WhatsApp", "Setiap order sampai dengan kemas: barang dan jumlah. Pelanggan bayar terus ke bank kamu."],
    ],
    storesE: "Kedai sebenar",
    storesH: "Peniaga Brunei yang sudah guna NodeBN",
    storesS: "Tekan kedai untuk tengok rupa kedai kamu nanti.",
    products: (n: number) => `${n} produk`,
    store: "Kedai",
    moreStores: "Tengok lebih banyak kedai →",
    featE: "Ciri-ciri",
    featH: "Semua yang peniaga kecil perlukan",
    feats: [
      ["link", "Link kedai sendiri", "Logo, warna dan gambar kulit kamu."],
      ["bell", "Makluman order", "Makluman di telefon untuk setiap order."],
      ["box", "Stok sentiasa tepat", "Tak terjual barang yang habis."],
      ["bank", "Bayaran ikut cara kamu", "BIBD, Baiduri, TAIB, SCB atau tunai."],
      ["cal", "Tarikh order", "Pelanggan pilih hari kamu buka."],
      ["badge", "Tanda disahkan", "Lebih menonjol di Discover dengan Pro."],
    ],
    priceE: "Harga",
    priceH: "Harga mudah",
    priceS: "Mula percuma. Naik taraf bila bisnes berkembang.",
    month: "/bulan",
    trialTag: "PERCUBAAN PERCUMA 14 HARI",
    plans: [
      ["Free", "BND 0", ["25 produk", "Order di WhatsApp", "1 cara bayaran"]],
      ["Pro", "BND 15", ["200 produk, semua cara bayaran", "Makluman order & ringkasan jualan", "Tanda disahkan, tiada jenama NodeBN"]],
      ["Business", "BND 45", ["Semua tanpa had", "Sokongan keutamaan"]],
    ],
    faqE: "Soalan lazim",
    faqH: "Soalan",
    faq: [
      ["Pelanggan saya perlu muat turun app?", "Tidak. Mereka buka link kedai kamu di mana-mana browser dan order dengan satu tekan."],
      ["Macam mana saya terima bayaran?", "Pelanggan transfer terus ke akaun bank kamu sendiri (BIBD, Baiduri, TAIB, Standard Chartered atau BIBD VCard) atau bayar tunai. NodeBN tidak pegang duit kamu."],
      ["Boleh guna dengan Instagram dan TikTok?", "Boleh. Letak link kedai di bio, story dan post kamu. Pelanggan tekan dan terus order."],
      ["Boleh berhenti bila-bila masa?", "Boleh. Kalau kamu tak sambung pelan berbayar, kedai kamu tukar ke Free dan masih terima order."],
    ],
    finalH: "Mula berniaga hari ini",
    finalS: "Percuma untuk mula · Siap dalam 5 minit",
    finalB: "Buka kedai saya →",
    footer: ["Terma", "Privasi", "Bayaran balik", "Tengok kedai lain"],
    stickyA: "Buka kedai percuma",
    stickyB: "Termasuk percubaan Pro 14 hari",
    stickyC: "Mula percuma →",
  },
} as const;

const ICONS: Record<string, string> = {
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  bank: '<path d="M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2 10l10-6 10 6"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  badge: '<path d="M12 2l2.4 1.8 3-.2 1 2.8 2.6 1.6-.6 2.9 1.2 2.7-2.1 2.1-.2 3-2.9.7-1.6 2.5-2.8-1-2.8 1-1.6-2.5-2.9-.7-.2-3L1.4 13l1.2-2.7L2 7.5l2.6-1.6 1-2.8 3 .2z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
};

const BANKS: [string, string][] = [
  ["/images/banks/bibd.jpg", "BIBD"],
  ["/images/banks/baiduri.svg", "Baiduri"],
  ["/images/banks/taib.png", "TAIB"],
  ["/images/banks/scb.png", "Standard Chartered"],
];

function Check() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="ck" aria-hidden>
      <path d="m5 12 5 5 9-10" />
    </svg>
  );
}

export function HomePage({ stores = [] }: { stores?: HomeStore[] }) {
  const [lang, setLang] = useState<Lang>("en");
  const [playing, setPlaying] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const t = T[lang];

  useEffect(() => {
    // Password-reset and invite links land here with tokens in the address.
    const hash = window.location.hash;
    if (hash.includes("access_token")) {
      if (hash.includes("type=recovery")) {
        window.location.href = window.location.href.replace(window.location.pathname, "/reset-password");
        return;
      }
      if (hash.includes("type=invite")) {
        window.location.href = window.location.href.replace(window.location.pathname, "/complete-invitation");
        return;
      }
    }
    try {
      const saved = localStorage.getItem("nodebn:lang");
      if (saved === "bm" || saved === "en") setLang(saved);
    } catch {
      /* storage unavailable */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === "bm" ? "ms" : "en";
  }, [lang]);

  const choose = (l: Lang) => {
    setLang(l);
    try {
      localStorage.setItem("nodebn:lang", l);
    } catch {
      /* storage unavailable */
    }
  };

  const play = () => {
    setPlaying(true);
    requestAnimationFrame(() => void video.current?.play().catch(() => {}));
  };

  return (
    <div className="nbh">
      <nav>
        <div className="wrap">
          <Link href="/?home=1" className="logo" aria-label="NodeBN home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/home/logo-white.png" alt="NodeBN" width={432} height={115} />
          </Link>
          <div className="nb">
            <div className="lang" role="group" aria-label="Language">
              <button type="button" className={lang === "en" ? "on" : ""} aria-pressed={lang === "en"} onClick={() => choose("en")}>EN</button>
              <button type="button" className={lang === "bm" ? "on" : ""} aria-pressed={lang === "bm"} onClick={() => choose("bm")}>BM</button>
            </div>
            <Link href="/login" className="ghost">{t.signIn}</Link>
          </div>
        </div>
      </nav>

      <header className="hero dark">
        <div className="glow" aria-hidden />
        <div className="grid-bg" aria-hidden />
        <div className="wrap top">
          <div>
            <span className="pill">{t.pill}</span>
            <h1>
              {t.h1a}
              <br />
              <em>{t.h1b}</em>
            </h1>
            <p className="lead">
              {t.lead[0]}
              <b>{t.lead[1]}</b>
              {t.lead[2]}
            </p>
            <div className="btns">
              <Link href="/seller-register" className="cta">{t.cta}</Link>
              <Link href="/es-pisang-ijo" className="link2">{t.seeStore}</Link>
            </div>
            <ul className="trust">
              {t.trust.map((x) => <li key={x}>{x}</li>)}
            </ul>
          </div>
          <div className="stage" aria-hidden>
            <div className="phone">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/home/store.webp" alt="" width={640} height={1385} fetchPriority="high" />
            </div>
            <div className="note n1"><div className="nic" style={{ background: "#dcfce7" }}>💰</div><div><b>{t.n1[0]}</b><small>{t.n1[1]}</small></div></div>
            <div className="note n2"><div className="nic" style={{ background: "#25D366", color: "#fff", fontWeight: 900 }}>✓</div><div><b>{t.n2[0]}</b><small>{t.n2[1]}</small></div></div>
          </div>
        </div>
        <div className="banks">
          <div className="wrap">
            <p>{t.paidTo}</p>
            <div className="bl">
              {BANKS.map(([src, name]) => (
                <span className="bk" key={name}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" width={22} height={22} loading="lazy" />
                  {name}
                </span>
              ))}
              <span className="bk">💵 {t.cash}</span>
            </div>
          </div>
        </div>
      </header>

      <main>
        <section className="dark ba-sec">
          <div className="wrap">
            <div className="eyebrow">{t.why}</div>
            <h2 className="h2">{t.baH[0]}<br />{t.baH[1]}</h2>
            <p className="sub2">{t.baS}</p>
            <div className="ba">
              <div className="col bad">
                <h4>😩 {t.before}</h4>
                {t.chat.map(([k, m], i) => <div key={i} className={`bub ${k}`}>{m}</div>)}
                <div className="meta">{t.beforeMeta}</div>
              </div>
              <div className="col good">
                <h4>✅ {t.after}</h4>
                <div className="order">
                  <b>*NEW ORDER*</b><br /><b>Store:</b> Kuih Mama<br /><br /><b>Customer:</b> Siti<br /><b>Delivery:</b> Delivery (Gadong)<br /><b>Fulfilment:</b> Sat 28 Dec at 2:00 PM<br /><br /><b>Items:</b><br />1. Kuih Lapis (1 box) x2 · BND 16.00<br /><br /><b>Total:</b> BND 18.00<br /><b>Payment:</b> BIBD
                </div>
                <div className="done">{t.afterMeta[0]}<br />{t.afterMeta[1]}</div>
              </div>
            </div>
          </div>
        </section>

        <section className="light">
          <div className="wrap">
            <div className="eyebrow">{t.howE}</div>
            <h2 className="h2">{t.howH}</h2>
            <div className="how">
              <div className="vid">
                {playing ? (
                  <video ref={video} src="/home/signup.mp4" poster="/home/signup-poster.webp" controls playsInline preload="auto" />
                ) : (
                  <button type="button" className="vid-btn" onClick={play} aria-label={t.vid}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/home/signup-poster.webp" alt="" loading="lazy" />
                    <span className="play" aria-hidden>
                      <svg viewBox="0 0 24 24" width="26" height="26"><path d="M8 5v14l11-7z" fill="#04140a" /></svg>
                    </span>
                    <span className="vl">▶ {t.vid}</span>
                  </button>
                )}
              </div>
              <ol className="steps">
                {t.steps.map(([a, b], i) => (
                  <li className="step" key={a}><div className="n">{i + 1}</div><div><b>{a}</b><p>{b}</p></div></li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {stores.length ? (
          <section className="light stores-sec">
            <div className="wrap">
              <div className="eyebrow">{t.storesE}</div>
              <h2 className="h2">{t.storesH}</h2>
              <p className="sub2">{t.storesS}</p>
              <div className="stores">
                {stores.map((st) => (
                  <Link href={`/${st.slug}`} className="scard" key={st.slug}>
                    <div className={`collage n${Math.min(st.photos.length, 3)}`}>
                      {st.photos.map((src, i) => (
                        <Image key={src + i} src={src} alt="" width={i === 0 ? 320 : 160} height={i === 0 ? 320 : 160} sizes={i === 0 ? "(min-width: 900px) 240px, 180px" : "100px"} />
                      ))}
                    </div>
                    <div className="sbody">
                      <Image className="slogo" src={st.logoUrl} alt="" width={96} height={96} sizes="48px" />
                      <b className="sname">
                        <span>{st.name}</span>
                        {st.verified ? (
                          <svg viewBox="0 0 24 24" width="18" height="18" aria-label="Verified" role="img" style={{ flex: "none" }}>
                            <path fill={st.accent ?? "#16a34a"} d="M12 1.5l2.4 1.8 3-.2 1 2.8 2.6 1.6-.6 2.9 1.2 2.7-2.1 2.1-.2 3-2.9.7-1.6 2.5-2.8-1-2.8 1-1.6-2.5-2.9-.7-.2-3L1.4 13l1.2-2.7L2 7.5l2.6-1.6 1-2.8 3 .2z" />
                            <path d="M7.5 12.3l3 3 6-6.3" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        ) : null}
                      </b>
                      <span className="smeta">
                        {(st.category && CATEGORY[st.category]?.[lang === "bm" ? 1 : 0]) || t.store} · {t.products(st.productCount)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
              <Link href="/discover" className="more">{t.moreStores}</Link>
            </div>
          </section>
        ) : null}

        <section className="light feat-sec">
          <div className="wrap">
            <div className="eyebrow">{t.featE}</div>
            <h2 className="h2">{t.featH}</h2>
            <div className="feats">
              {t.feats.map(([ic, a, b]) => (
                <div className="feat" key={a}>
                  <div className="fi"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden dangerouslySetInnerHTML={{ __html: ICONS[ic] }} /></div>
                  <b>{a}</b>
                  <p>{b}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="dark" id="pricing">
          <div className="wrap">
            <div className="eyebrow">{t.priceE}</div>
            <h2 className="h2">{t.priceH}</h2>
            <p className="sub2">{t.priceS}</p>
            <div className="plans">
              {t.plans.map(([name, price, items], i) => (
                <div className={`plan${i === 1 ? " pop" : ""}`} key={name}>
                  {i === 1 ? <span className="tag">{t.trialTag}</span> : null}
                  <div className="t"><b>{name}</b><span className="price">{price}{i > 0 ? <small>{t.month}</small> : null}</span></div>
                  <ul>{items.map((x) => <li key={x}><Check />{x}</li>)}</ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="light">
          <div className="wrap">
            <div className="eyebrow">{t.faqE}</div>
            <h2 className="h2">{t.faqH}</h2>
            <div className="faq">
              {t.faq.map(([q, a], i) => (
                <details className="q" key={q} open={i === 0}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <div className="light">
          <div className="wrap">
            <div className="final">
              <h2 className="h2">{t.finalH}</h2>
              <p>{t.finalS}</p>
              <Link href="/seller-register" className="cta">{t.finalB}</Link>
            </div>
            <footer>
              © {new Date().getFullYear()} NodeBN · <Link href="/legal/terms-of-service">{t.footer[0]}</Link> · <Link href="/legal/privacy-policy">{t.footer[1]}</Link> · <Link href="/legal/refund-policy">{t.footer[2]}</Link> · <Link href="/discover">{t.footer[3]}</Link>
            </footer>
          </div>
        </div>
      </main>

      <div className="sticky">
        <div className="st"><b>{t.stickyA}</b>{t.stickyB}</div>
        <Link href="/seller-register" className="cta">{t.stickyC}</Link>
      </div>
    </div>
  );
}
