"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import { motion, AnimatePresence } from "framer-motion";
import { readStoredUser } from "@/utils/session";
import {
  Wrench,
  ArrowRight,
  Menu,
  X,
  ChevronDown,
  CheckCircle2,
  Car,
  Monitor,
  Smartphone,
  Search,
  Calendar,
  Activity,
  AlertTriangle,
  MapPin,
  BadgeDollarSign,
} from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "@studio-freight/lenis";
import Image from "next/image";

gsap.registerPlugin(ScrollTrigger);

// --- Konfigurasi Framer Motion ---
const fadeUp = {
  hidden: { opacity: 0, y: 40 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] },
  },
};
const staggerChildren = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.15 } },
};

export default function LandingPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [openFaq, setOpenFaq] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Refs untuk GSAP
  const containerRef = useRef(null);
  const heroRef = useRef(null);
  const scrollTextRef = useRef(null);
  const mockupRef = useRef(null);

  // --- 1. Inisialisasi Lenis & Sistem ---
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      direction: "vertical",
      smooth: true,
    });

    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0, 0);

    // Simulasi loading sistem awal (jika kamu masih pakai API, fetch di sini)
    setTimeout(() => setIsLoading(false), 800);

    return () => {
      lenis.destroy();
      gsap.ticker.remove(lenis.raf);
    };
  }, []);

  // --- 2. Arsitektur GSAP ---
  useEffect(() => {
    if (isLoading) return;

    let ctx = gsap.context(() => {
      // A. Overlapping Hero (Fade out saat di-scroll)
      gsap.to(heroRef.current, {
        opacity: 0,
        scale: 0.9,
        filter: "blur(10px)",
        ease: "none",
        scrollTrigger: {
          trigger: heroRef.current,
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });

      // B. Velocity Scroll pada Separator
      let direction = 1;
      ScrollTrigger.create({
        trigger: document.body,
        start: 0,
        end: "max",
        onUpdate: (self) => {
          direction = self.direction;
          let velocity = Math.abs(self.getVelocity() / 100);
          let skew = Math.max(0, Math.min(velocity, 15));
          gsap.to(scrollTextRef.current, {
            skewX: skew * direction,
            x: "-=" + direction * (velocity * 2),
            overwrite: "auto",
            duration: 0.5,
            ease: "power2.out",
          });
        },
      });

      // C. Parallax Mockup Dashboard
      gsap.fromTo(
        ".mockup-mobile",
        { y: 100 },
        {
          y: -50,
          ease: "none",
          scrollTrigger: {
            trigger: mockupRef.current,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        },
      );
    }, containerRef);

    return () => ctx.revert();
  }, [isLoading]);

  const handleCtaClick = (e) => {
    e.preventDefault();
    const session = readStoredUser();
    if (session) {
      if (session.role === "superadmin") router.push("/superadmin");
      else if (session.role === "admin_bengkel") router.push("/admin");
      else router.push("/booking");
    } else {
      Swal.fire({
        icon: "warning",
        title: "Akses Diperlukan",
        text: "Silakan masuk untuk menggunakan fitur reservasi.",
        confirmButtonText: "Masuk / Daftar",
        confirmButtonColor: "#171717",
        background: "#ffffff",
        color: "#171717",
      }).then((result) => {
        if (result.isConfirmed) router.push("/login");
      });
    }
  };

  if (isLoading) {
    return (
      <div className="h-screen w-full bg-[#FAFAFA] flex items-center justify-center text-zinc-900">
        <Wrench className="w-8 h-8 animate-spin text-zinc-900" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="bg-[#FAFAFA] text-zinc-900 font-sans selection:bg-black selection:text-white"
    >
      {/* 1. NAVBAR */}
      <nav className="fixed top-0 w-full z-50 px-6 py-4 flex justify-between items-center bg-white/70 backdrop-blur-md border-b border-black/[0.06]">
        <div className="text-xl font-black tracking-tighter flex items-center gap-2">
          <Wrench className="w-5 h-5 text-zinc-900" />Bengkel<span className="text-zinc-500">Ku</span>
        </div>
        <div className="hidden md:flex gap-8 text-sm font-semibold">
          <Link
            href="/register-mitra"
            className="text-zinc-500 hover:text-zinc-900 transition-colors"
          >
            Jadi Mitra
          </Link>
          <Link
            href="/login"
            className="text-zinc-500 hover:text-zinc-900 transition-colors"
          >
            Masuk
          </Link>
          <Link
            href="/register"
            className="text-zinc-900 hover:text-zinc-600 transition-colors"
          >
            Daftar
          </Link>
        </div>
        <button
          type="button"
          className="md:hidden p-2 text-zinc-900"
          aria-label={isMobileMenuOpen ? "Tutup menu" : "Buka menu"}
          aria-expanded={isMobileMenuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setIsMobileMenuOpen((isOpen) => !isOpen)}
        >
          {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
        {isMobileMenuOpen && (
          <div
            id="mobile-navigation"
            className="absolute left-0 right-0 top-full flex flex-col gap-4 border-b border-zinc-200 bg-white px-6 py-5 text-sm font-semibold shadow-lg md:hidden"
          >
            <Link href="/register-mitra" onClick={() => setIsMobileMenuOpen(false)}>
              Jadi Mitra
            </Link>
            <Link href="/login" onClick={() => setIsMobileMenuOpen(false)}>
              Masuk
            </Link>
            <Link href="/register" onClick={() => setIsMobileMenuOpen(false)}>
              Daftar
            </Link>
          </div>
        )}
      </nav>

     {/* 2. HERO BESAR (Sticky/Pinned untuk Overlapping efek) */}
      <section
        ref={heroRef}
        className="min-h-screen lg:h-screen w-full flex flex-col justify-center px-6 md:px-20 relative z-0 bg-[#FAFAFA] border-b border-zinc-200 overflow-hidden"
      >
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-zinc-300/30 blur-[120px] rounded-full pointer-events-none"></div>

        {/* Cahaya lembut di belakang visual kendaraan (sisi kanan) */}
        <div className="hidden lg:block absolute top-1/2 right-[-5%] -translate-y-1/2 w-[55%] h-[70%] bg-white blur-[100px] rounded-full pointer-events-none"></div>

        {/* Layout dua kolom: teks (kiri) + visual (kanan).
            Mobile/tablet: teks -> gambar -> statistik, tersusun rapi ke bawah. */}
        <div className="relative z-10 max-w-7xl mx-auto w-full pt-24 md:pt-28 lg:h-full grid grid-cols-1 lg:grid-cols-2 lg:grid-rows-[1fr_auto] gap-x-4">
          {/* Kolom kiri: teks */}
          <motion.div
            initial="hidden"
            animate="visible"
            variants={staggerChildren}
            className="max-w-5xl lg:self-center"
          >
            {/* Tagline / Badge */}
            <motion.div
              variants={fadeUp}
              className="font-mono text-zinc-500 text-sm mb-6 tracking-widest uppercase flex items-center gap-2"
            ></motion.div>

            {/* Judul */}
            <motion.h1
              variants={fadeUp}
              className="text-5xl md:text-7xl lg:text-6xl xl:text-7xl 2xl:text-8xl font-black tracking-tighter leading-[0.9] mb-8 uppercase"
            >
              Booking{" "}
              <span className="text-zinc-400 text-transparent bg-clip-text bg-gradient-to-b from-zinc-400 to-zinc-600">
                Servis.
              </span>
              <br />
              Jadwal Lebih
              <br />
              Teratur.
            </motion.h1>

            {/* Subjudul */}
            <motion.p
              variants={fadeUp}
              className="text-zinc-600 max-w-xl text-lg md:text-xl leading-relaxed mb-10"
            >
              Pilih bengkel dan slot yang tersedia, lihat layanan serta harga
              yang terdaftar, lalu cek status booking dari akun Anda.
            </motion.p>

            {/* Primary CTA */}
            <motion.button
              variants={fadeUp}
              onClick={handleCtaClick}
              className="group relative px-8 py-5 bg-black text-white font-bold text-sm tracking-wide uppercase flex items-center gap-3 overflow-hidden w-fit"
            >
              <span className="absolute inset-0 bg-zinc-700 -translate-x-full group-hover:translate-x-0 transition-transform duration-300 ease-out"></span>
              <span className="relative z-10 flex items-center gap-3">
                Mulai Reservasi{" "}
                <ArrowRight className="w-5 h-5 group-hover:translate-x-2 transition-transform" />
              </span>
            </motion.button>
          </motion.div>

          {/* Kolom kanan: visual kendaraan */}
          <motion.div
            initial={{ opacity: 0, x: 40, scale: 0.97 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            transition={{ duration: 0.9, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="relative mt-12 lg:mt-0 lg:col-start-2 lg:row-start-1 lg:row-span-2 flex items-center justify-center"
          >
            <div className="relative w-full aspect-[16/10] lg:aspect-[16/9] lg:w-[145%] lg:-ml-[8%] pointer-events-none">
              {/* Bayangan lantai halus agar kendaraan terasa menapak */}
              <div className="absolute bottom-[22%] left-1/2 -translate-x-1/2 w-[80%] h-[10%] bg-zinc-400/25 blur-3xl rounded-full pointer-events-none"></div>

              <Image
                src="/assets/hero-vehicle.png"
                alt="Mobil dan sepeda motor yang dapat diservis melalui BengkelKu"
                fill
                priority
                quality={75}
                sizes="(min-width: 1024px) 70vw, 100vw"
                className="object-cover object-[50%_65%] scale-[1.28] mix-blend-multiply"
                style={{
                  // Feather semua sisi gambar sampai benar-benar transparan,
                  // supaya tidak ada tepi kotak yang terlihat.
                  WebkitMaskImage:
                    "linear-gradient(to right, transparent 0%, black 22%, black 78%, transparent 100%), linear-gradient(to bottom, transparent 0%, black 25%, black 75%, transparent 100%)",
                  maskImage:
                    "linear-gradient(to right, transparent 0%, black 22%, black 78%, transparent 100%), linear-gradient(to bottom, transparent 0%, black 25%, black 75%, transparent 100%)",
                  WebkitMaskComposite: "source-in",
                  maskComposite: "intersect",
                }}
              />
            </div>
          </motion.div>

          {/* Ringkasan fitur */}
          <motion.div
            initial="hidden"
            animate="visible"
            variants={staggerChildren}
            className="grid grid-cols-2 md:grid-cols-3 gap-8 mt-10 lg:mt-0 pb-10 border-t border-zinc-200 pt-8 w-full max-w-4xl lg:col-start-1 lg:row-start-2"
          >
            <motion.div variants={fadeUp} className="space-y-1">
              <h3 className="text-xl md:text-2xl font-black text-zinc-900">
                Booking Online
              </h3>
              <p className="font-mono text-xs text-zinc-500 uppercase tracking-widest">
                Pilih layanan dan slot tersedia
              </p>
            </motion.div>
            <motion.div
              variants={fadeUp}
              className="space-y-1 col-span-2 md:col-span-1"
            >
              <h3 className="text-xl md:text-2xl font-black text-zinc-900">
                Status Booking
              </h3>
              <p className="font-mono text-xs text-zinc-500 uppercase tracking-widest">
                Lihat pembaruan status dari akun
              </p>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* 3. FITUR UTAMA */}
      <section className="relative z-10 bg-[#FAFAFA] pt-20 pb-10 border-t border-zinc-200">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={staggerChildren}
          className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-3 gap-6 text-center divide-y md:divide-y-0 md:divide-x divide-zinc-200"
        >
          <motion.div variants={fadeUp} className="py-8">
            <h3 className="text-2xl font-black text-zinc-900 mb-2">Pilih Bengkel</h3>
            <p className="font-mono text-zinc-500 uppercase tracking-widest text-sm">
              Lihat bengkel yang tersedia
            </p>
          </motion.div>
          <motion.div variants={fadeUp} className="py-8">
            <h3 className="text-2xl font-black text-zinc-900 mb-2">Pilih Jadwal</h3>
            <p className="font-mono text-zinc-500 uppercase tracking-widest text-sm">
              Gunakan slot sesuai kapasitas
            </p>
          </motion.div>
          <motion.div variants={fadeUp} className="py-8">
            <h3 className="text-2xl font-black text-zinc-900 mb-2">Kelola Booking</h3>
            <p className="font-mono text-zinc-500 uppercase tracking-widest text-sm">
              Cek status dan riwayat
            </p>
          </motion.div>
        </motion.div>
      </section>

      {/* 4. MASALAH (Sticky Background) */}
      <section className="sticky top-20 z-0 bg-zinc-100 min-h-[80vh] py-32 px-6 flex flex-col items-center">
        <div className="max-w-5xl w-full text-center mb-16">
          <p className="text-zinc-500 font-mono text-sm tracking-widest mb-4 uppercase">
            Realita Saat Ini
          </p>
          <h2 className="text-4xl md:text-6xl font-black tracking-tighter">
            Servis Mobil Harusnya
            <br />
            Tidak Sesulit Ini.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl w-full">
          {[
            {
              icon: AlertTriangle,
              title: "Antre Berjam-jam",
              desc: "Datang pagi buta hanya untuk mengambil nomor antrean fisik.",
            },
            {
              icon: BadgeDollarSign,
              title: "Harga Gelap",
              desc: "Tagihan tiba-tiba membengkak di akhir tanpa konfirmasi awal.",
            },
            {
              icon: MapPin,
              title: "Sulit Cari Bengkel",
              desc: "Tidak tahu mana bengkel spesialis yang terpercaya di sekitar Anda.",
            },
          ].map((item, i) => (
            <div
              key={i}
              className="bg-white border border-zinc-200 p-8 rounded-3xl text-center flex flex-col items-center"
            >
              <div className="w-16 h-16 rounded-2xl bg-zinc-100 text-zinc-900 flex items-center justify-center mb-6">
                <item.icon className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold mb-3">{item.title}</h3>
              <p className="text-zinc-600 text-sm">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. SOLUSI (Menimpa Masalah secara elegan) */}
      <section className="relative z-20 bg-white py-32 px-6 border-t border-zinc-200 rounded-t-[3rem] shadow-[0_-20px_50px_rgba(0,0,0,0.08)]">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-zinc-500 font-mono text-sm tracking-widest mb-4 uppercase">
              Inovasi BengkelKu
            </p>
            <h2 className="text-4xl md:text-6xl font-black tracking-tighter">
              Kendali Penuh di
              <br />
              Tangan Anda.
            </h2>
          </div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={staggerChildren}
            className="grid grid-cols-1 md:grid-cols-3 gap-8"
          >
            {[
              {
                icon: Smartphone,
                title: "Booking Online",
                desc: "Pilih bengkel, layanan, tanggal, dan slot yang masih tersedia.",
              },
              {
                icon: Activity,
                title: "Status Booking",
                desc: "Lihat status Menunggu, Diproses, Selesai, atau Batal dari akun.",
              },
              {
                icon: CheckCircle2,
                title: "Info Layanan",
                desc: "Periksa layanan dan harga yang dicatat bengkel sebelum booking.",
              },
            ].map((item, i) => (
              <motion.div
                key={i}
                variants={fadeUp}
                className="bg-[#FAFAFA] border border-zinc-200 hover:border-zinc-400 transition-colors p-8 rounded-3xl text-center flex flex-col items-center group"
              >
                <div className="w-16 h-16 rounded-2xl bg-zinc-100 group-hover:bg-zinc-900 text-zinc-500 group-hover:text-white transition-colors flex items-center justify-center mb-6">
                  <item.icon className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold mb-3">{item.title}</h3>
                <p className="text-zinc-600 text-sm">{item.desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* VELOCITY SCROLL TEXT (Pemisah Dinamis) */}
      <section className="py-8 bg-black overflow-hidden relative z-20 border-y border-zinc-800">
        <div ref={scrollTextRef} className="flex whitespace-nowrap">
          {[...Array(6)].map((_, i) => (
            <h2
              key={i}
              className="text-6xl md:text-8xl font-black text-white leading-none mr-8 tracking-tighter uppercase"
            >
              BengkelKu - WORKFLOW -
            </h2>
          ))}
        </div>
      </section>

      {/* 6. CARA KERJA (How It Works) */}
      <section className="py-32 px-6 bg-[#FAFAFA] relative z-20">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl md:text-5xl font-black tracking-tighter mb-20 text-center">
            Bagaimana Cara Kerjanya?
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 relative">
            {/* Garis penghubung (Desktop) */}
            <div className="hidden md:block absolute top-1/2 left-0 w-full h-px bg-zinc-300 -translate-y-1/2 z-0"></div>

            {[
              {
                step: "01",
                icon: Search,
                title: "Cari",
                desc: "Lihat bengkel yang tersedia",
              },
              {
                step: "02",
                icon: Calendar,
                title: "Booking",
                desc: "Pilih tanggal dan slot tersedia",
              },
              {
                step: "03",
                icon: Car,
                title: "Datang",
                desc: "Datang sesuai jadwal booking",
              },
              {
                step: "04",
                icon: Activity,
                title: "Pantau",
                desc: "Lihat status booking dari akun",
              },
            ].map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.15 }}
                className="relative z-10 flex flex-col items-center text-center bg-[#FAFAFA] pt-4"
              >
                <div className="w-16 h-16 rounded-full bg-zinc-900 border-2 border-[#FAFAFA] flex items-center justify-center text-white font-black text-xl mb-6 shadow-xl">
                  {item.icon === Car ? (
                    <item.icon className="w-6 h-6 text-white" />
                  ) : (
                    item.step
                  )}
                </div>
                <h3 className="text-xl font-bold mb-2">{item.title}</h3>
                <p className="text-zinc-500 text-sm">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. PREVIEW DASHBOARD (Desktop & Mobile Parallax) */}
      <section
        ref={mockupRef}
        className="py-32 px-6 bg-white relative z-20 border-t border-zinc-200 overflow-hidden"
      >
        <div className="max-w-6xl mx-auto text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-black tracking-tighter mb-4">
            Satu Akun, Semua Perangkat.
          </h2>
          <p className="text-zinc-600">
            Akses via Desktop untuk analitik lengkap, atau via Mobile untuk
            pantauan saat bepergian.
          </p>
        </div>

        <div className="relative max-w-5xl mx-auto h-[400px] md:h-[600px] flex justify-center items-end">
          {/* Desktop Mockup */}
          <div className="absolute bottom-0 w-full md:w-[80%] aspect-video bg-[#FAFAFA] border-t border-x border-zinc-300 rounded-t-3xl p-6 shadow-2xl flex flex-col">
            <div className="flex gap-2 border-b border-zinc-200 pb-4 mb-4">
              <Monitor className="w-5 h-5 text-zinc-500" />
              <span className="text-xs font-mono text-zinc-500">
                app.bengkelku.id/dashboard
              </span>
            </div>
            <div className="flex-1 flex gap-6">
              <div className="w-1/4 h-full bg-zinc-100 rounded-xl hidden md:block border border-zinc-200"></div>
              <div className="flex-1 h-full flex flex-col gap-4">
                <div className="w-full h-1/3 bg-zinc-100 rounded-xl border border-zinc-200"></div>
                <div className="w-full h-2/3 bg-zinc-100 rounded-xl border border-zinc-200"></div>
              </div>
            </div>
          </div>

          {/* Mobile Mockup (Parallax) */}
          <div className="mockup-mobile absolute -bottom-10 right-0 md:right-10 w-[200px] md:w-[280px] aspect-[9/16] bg-white border-4 border-zinc-900 rounded-[2rem] shadow-2xl p-4 flex flex-col z-20">
            <div className="flex justify-between items-center mb-6 mt-2 px-2">
              <Smartphone className="w-4 h-4 text-zinc-500" />
              <div className="w-12 h-4 bg-zinc-900 rounded-full"></div>
            </div>
            <div className="w-full h-24 bg-zinc-100 border border-zinc-200 rounded-xl mb-4 p-3 flex flex-col justify-between">
              <span className="text-[10px] text-zinc-500 font-mono">
                SERVIS AKTIF
              </span>
              <div className="h-2 w-3/4 bg-zinc-900 rounded-full"></div>
            </div>
            <div className="flex-1 bg-zinc-100 rounded-xl border border-zinc-200"></div>
          </div>
        </div>
      </section>

      {/* 8. ALUR BOOKING */}
      <section className="py-32 px-6 bg-[#FAFAFA] relative z-20 border-t border-zinc-200">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-end mb-16 gap-6">
            <h2 className="text-4xl md:text-5xl font-black tracking-tighter">
              Alur Booking
              <br />
              yang Tercatat.
            </h2>
          </div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={staggerChildren}
            className="grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            {[
              {
                title: "Pilih layanan dan kendaraan",
                msg: "Pilih bengkel, layanan, dan kendaraan yang akan diservis.",
              },
              {
                title: "Tentukan jadwal",
                msg: "Pilih tanggal dan slot yang tersedia, lalu kirim booking.",
              },
              {
                title: "Pantau status booking",
                msg: "Periksa status dan riwayat booking dari akun pelanggan.",
              },
            ].map((item, i) => (
              <motion.div
                key={i}
                variants={fadeUp}
                className="bg-white border border-zinc-200 p-8 rounded-3xl flex flex-col justify-between"
              >
                <Wrench className="w-8 h-8 text-zinc-300 mb-6" />
                <p className="text-zinc-700 text-sm leading-relaxed mb-8">
                  {item.msg}
                </p>
                <div className="border-t border-zinc-200 pt-4 mt-auto">
                  <p className="font-bold text-zinc-900">{item.title}</p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* 9. FAQ */}
      <section className="py-32 px-6 bg-white relative z-20 border-t border-zinc-200">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-4xl font-black tracking-tighter mb-12 text-center">
            Pertanyaan Umum
          </h2>
          <div className="space-y-4">
            {[
              {
                q: "Apakah booking langsung terkonfirmasi?",
                a: "Booking tersimpan dengan status Menunggu. Statusnya dapat dilihat dari akun setelah bengkel memperbarui prosesnya.",
              },
              {
                q: "Bagaimana informasi biaya servis?",
                a: "Aplikasi menampilkan harga layanan yang dicatat bengkel. Konfirmasi biaya akhir atau pekerjaan tambahan dilakukan langsung dengan bengkel.",
              },
              {
                q: "Apakah saya bisa membatalkan jadwal?",
                a: "Bisa selama status booking masih Menunggu. Pembatalan dan perubahan jadwal langsung berlaku, dan Anda perlu mengisi alasan.",
              },
            ].map((faq, idx) => (
              <div
                key={idx}
                className="border border-zinc-200 bg-[#FAFAFA] rounded-xl overflow-hidden"
              >
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full flex justify-between items-center p-6 text-left font-bold text-zinc-900"
                >
                  {faq.q}
                  <motion.div
                    animate={{ rotate: openFaq === idx ? 180 : 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    <ChevronDown className="w-5 h-5 text-zinc-900" />
                  </motion.div>
                </button>
                <AnimatePresence>
                  {openFaq === idx && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <p className="px-6 pb-6 text-zinc-600 text-sm leading-relaxed">
                        {faq.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. CTA GABUNG MITRA */}
      <section className="bg-zinc-900 relative z-20 overflow-hidden">
        <div className="absolute inset-0 flex items-center justify-center opacity-[0.05] pointer-events-none">
          <h2 className="text-[20vw] font-black leading-none text-white">
            MITRA
          </h2>
        </div>
        <div className="py-32 px-6 max-w-5xl mx-auto relative z-10 flex flex-col md:flex-row items-center justify-between gap-10 text-center md:text-left">
          <div>
            <h2 className="text-5xl md:text-7xl font-black text-white tracking-tighter mb-4 leading-none">
              PUNYA
              <br />
              BENGKEL?
            </h2>
            <p className="text-zinc-300 font-bold max-w-sm text-lg">
              Kelola layanan, jadwal, dan booking bengkel melalui satu
              dashboard.
            </p>
          </div>
          <Link
            href="/register-mitra"
            className="shrink-0 bg-white text-zinc-900 px-10 py-6 text-lg font-bold hover:bg-zinc-200 transition-colors flex items-center gap-3"
          >
            Gabung Jadi Mitra <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      {/* 11. FOOTER */}
      <footer className="bg-white py-12 px-6 border-t border-zinc-200 relative z-20">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <Wrench className="w-5 h-5 text-zinc-900" />
            <span className="text-lg font-black tracking-tighter text-zinc-900">
              BENGKEL<span className="text-zinc-500">KU</span>
            </span>
          </div>
          <div className="flex gap-8 text-xs font-mono text-zinc-500 font-bold">
            <Link href="/login" className="hover:text-zinc-900 transition-colors">
              MASUK
            </Link>
            <Link
              href="/register"
              className="hover:text-zinc-900 transition-colors"
            >
              DAFTAR
            </Link>
            <Link
              href="/register-mitra"
              className="hover:text-zinc-900 transition-colors"
            >
              KEMITRAAN
            </Link>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-8 pt-8 border-t border-zinc-200 text-center text-xs font-mono text-zinc-500">
          &copy; {new Date().getFullYear()} BengkelKu. HAK CIPTA DILINDUNGI.
        </div>
      </footer>
    </div>
  );
}