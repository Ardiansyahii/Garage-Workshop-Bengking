"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import { motion, AnimatePresence } from "framer-motion";
import { fetchWithAuth } from "@/utils/api";
import { readStoredUser } from "@/utils/session";
import CustomerBottomNav from "../../components/CustomerBottomNav";
import {
  Wrench,
  Car,
  Calendar,
  Clock,
  MapPin,
  Store,
  ChevronRight,
  Briefcase,
  CheckCircle2,
} from "lucide-react";

const getStoredUser = () => readStoredUser();

const activateOnKeyboard = (event, action) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    action();
  }
};

export default function BookingPage() {
  const router = useRouter();
  const [user] = useState(getStoredUser);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const bengkelRequestRef = useRef(0);
  const slotRequestRef = useRef(0);

  // State Data Master
  const [bengkels, setBengkels] = useState([]);
  const [services, setServices] = useState([]);
  const [servicesLoadError, setServicesLoadError] = useState(false);
  const [availableSlots, setAvailableSlots] = useState([]);

  // State Pemilihan (Kiri)
  const [selectedBengkel, setSelectedBengkel] = useState(null);

  // State Form (Kanan)
  const [formData, setFormData] = useState({
    vehicle_name: "",
    license_plate: "",
    service_id: "",
    service_name: "", // Untuk display
    booking_date: "",
    booking_time: "",
  });

  // 1. Cek Sesi & Ambil Daftar Bengkel
  useEffect(() => {
    if (!user) {
      Swal.fire({
        icon: "warning",
        title: "Akses Dibatasi",
        text: "Silakan masuk atau daftar terlebih dahulu untuk melakukan booking.",
        background: "#FFFFFF",
        color: "#111111",
        confirmButtonColor: "#111111",
      }).then(() => {
        router.replace("/login");
      });
      return;
    }
    fetchWithAuth(`/api/bengkels`)
      .then((data) => {
        if (data === null) return;
        if (data?.success) setBengkels(data.data || []);
        else throw new Error(data?.message || "Gagal memuat daftar bengkel.");
        setIsLoading(false);
      })
      .catch((error) => {
        setIsLoading(false);
        Swal.fire({
          icon: "error",
          title: "Gagal Memuat Bengkel",
          text: error.message || "Silakan coba lagi.",
        });
      });
  }, [user, router]);

  // 2. Handler Saat Bengkel Dipilih
  const handleSelectBengkel = async (bengkel) => {
    const requestId = ++bengkelRequestRef.current;
    setSelectedBengkel(bengkel);
    setAvailableSlots([]);
    setServices([]);
    setServicesLoadError(false);
    setFormData({
      ...formData,
      service_id: "",
      service_name: "",
      booking_date: "",
      booking_time: "",
    }); // Reset form terkait

    // Fetch Layanan dari Bengkel ini
    try {
      const data = await fetchWithAuth(
        `/api/services?bengkel_id=${bengkel.id}&limit=100`,
      );
      if (requestId !== bengkelRequestRef.current) return;
      if (data === null) return;
      if (!data?.success) {
        throw new Error(data?.message || "Gagal memuat layanan bengkel.");
      }
      setServices(data.data || []);
    } catch (error) {
      if (requestId !== bengkelRequestRef.current) return;
      setServicesLoadError(true);
      Swal.fire({
        icon: "error",
        title: "Gagal Memuat Layanan",
        text: error.message || "Silakan coba lagi.",
      });
    }

  };

  // 3. Handler Saat Kembali ke Daftar Bengkel
  const handleBackToBengkels = () => {
    setSelectedBengkel(null);
    setServices([]);
    setServicesLoadError(false);
    setAvailableSlots([]);
    setFormData({
      ...formData,
      service_id: "",
      service_name: "",
      booking_date: "",
      booking_time: "",
    });
  };

  // 4. Ambil slot yang masih tersedia pada tanggal pilihan.
  const handleDateChange = async (e) => {
    const selectedDate = e.target.value;
    const requestId = ++slotRequestRef.current;
    setAvailableSlots([]);
    setFormData((previous) => ({
      ...previous,
      booking_date: selectedDate,
      booking_time: "",
    }));
    if (!selectedDate || !selectedBengkel) return;

    try {
      const data = await fetchWithAuth(
        `/api/bookings/availability?bengkel_id=${selectedBengkel.id}&date=${selectedDate}`,
      );
      if (requestId !== slotRequestRef.current) return;
      if (data === null) return;
      if (!data?.success) {
        throw new Error(data?.message || "Gagal memuat slot tersedia.");
      }
      setAvailableSlots(data.data || []);
      if (data.data?.length === 0) {
        Swal.fire({
          icon: "info",
          title: "Tidak Ada Slot Tersedia",
          text: "Bengkel tutup atau belum memiliki slot booking pada tanggal tersebut.",
          background: "#FFFFFF",
          color: "#111111",
        });
      }
    } catch (error) {
      if (requestId !== slotRequestRef.current) return;
      Swal.fire({
        icon: "error",
        title: "Gagal Memuat Slot",
        text: error.message || "Silakan coba lagi.",
        background: "#FFFFFF",
        color: "#111111",
      });
    }
  };

  // 6. Submit Data ke Backend
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (!selectedBengkel || !formData.service_id) {
      Swal.fire({
        icon: "warning",
        title: "Data Belum Lengkap",
        text: "Pastikan Anda sudah memilih bengkel dan layanan di sisi kiri.",
        background: "#FFFFFF",
        color: "#111111",
      });
      return;
    }

    // Konstruksi Payload sesuai field standar
    const payload = {
      bengkel_id: selectedBengkel.id,
      service_id: formData.service_id,
      vehicle_name: formData.vehicle_name,
      license_plate: formData.license_plate,
      booking_date: formData.booking_date,
      booking_time: formData.booking_time,
    };
    

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const data = await fetchWithAuth(`/api/bookings`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (data === null) return;

      if (data?.success) {
        const code = data.booking_code ? ` Kode booking: ${data.booking_code}.` : "";
        Swal.fire({
          icon: "success",
          title: "Booking Berhasil!",
          text: `Pesanan Anda sudah masuk antrean bengkel.${code}`,
          background: "#FFFFFF",
          color: "#111111",
          confirmButtonColor: "#111111",
        }).then(() => {
          router.push("/dashboard");
        });
      } else {
        Swal.fire({
          icon: "error",
          title: "Gagal Booking",
          text: data?.message || "Silakan coba lagi.",
          background: "#FFFFFF",
          color: "#111111",
        });
      }
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Gagal Booking",
        text: error.message || "Gagal terhubung ke server.",
        background: "#FFFFFF",
        color: "#111111",
      });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const today = new Date();
  const minimumBookingDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  if (isLoading || !user) {
    return (
      <div className="min-h-screen bg-[#F7F7F7] flex flex-col items-center justify-center gap-4 text-[#111111]">
        <Wrench className="w-8 h-8 text-[#111111] animate-spin" />
        <p className="font-bold text-[#6B7280] text-sm animate-pulse">
          Menyiapkan Ruang Reservasi...
        </p>
      </div>
    );
  }

  return (
    <main className="relative min-h-screen text-[#111111] font-sans antialiased selection:bg-[#111111] selection:text-white pb-24">
      {/* BACKGROUND GAMBAR */}
      <div className="absolute inset-0 z-0 fixed pointer-events-none">
        <Image
          src="/workshop-bg.png"
          alt=""
          aria-hidden="true"
          fill
          sizes="100vw"
          className="object-cover object-center filter grayscale brightness-[0.9] contrast-125"
        />
        <div className="absolute inset-0 bg-[#F7F7F7]/90 backdrop-blur-md" />
      </div>

      <CustomerBottomNav user={user} activePage="booking" />

      <div className="relative z-10 flex min-h-[calc(100vh-80px)] flex-col md:flex-row">

      {/* SISI KIRI: DINAMIS (DAFTAR BENGKEL -> DAFTAR LAYANAN) */}
      <section className="relative z-10 w-full md:w-5/12 bg-white/80 backdrop-blur-xl border-r border-[#E5E5E5] flex flex-col p-6 md:p-10 md:h-[calc(100vh-80px)] md:overflow-y-auto custom-scrollbar">
        <AnimatePresence mode="wait">
          {/* TAMPILAN 1: PILIH BENGKEL */}
          {!selectedBengkel ? (
            <motion.div
              key="bengkel-list"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
            >
              <h2 className="text-3xl font-black tracking-tight mb-2">
                Pilih Bengkel.
              </h2>
              <p className="text-[#6B7280] text-xs md:text-sm mb-6 leading-relaxed">
                Pilih lokasi bengkel mitra terdekat untuk perawatan kendaraan
                Anda.
              </p>

              <div className="space-y-4">
                {bengkels.map((bengkel) => (
                  <div
                    key={bengkel.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Pilih bengkel ${bengkel.name}`}
                    onClick={() => handleSelectBengkel(bengkel)}
                    onKeyDown={(event) =>
                      activateOnKeyboard(event, () => handleSelectBengkel(bengkel))
                    }
                    className="bg-white hover:bg-[#F1F1F1] border border-[#E5E5E5] p-5 rounded-2xl cursor-pointer transition group focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                  >
                    <h3 className="font-bold text-[#111111] group-hover:text-[#333333] transition mb-2">
                      {bengkel.name}
                    </h3>
                    <p className="text-xs text-[#6B7280] flex items-start gap-1.5 mb-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />{" "}
                      {bengkel.address}
                    </p>
                    <div className="flex justify-between items-center mt-4 pt-4 border-t border-[#E5E5E5]">
                      <span className="text-[10px] bg-[#111111]/10 text-[#111111] px-2 py-1 rounded font-bold uppercase tracking-wider">
                        Mitra Aktif
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#9CA3AF] group-hover:text-[#111111] group-hover:translate-x-1 transition" />
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          ) : (
            /* TAMPILAN 2: PILIH LAYANAN DARI BENGKEL YANG DIPILIH */
            <motion.div
              key="service-list"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
            >
              <button
                onClick={handleBackToBengkels}
                className="mb-6 flex items-center gap-2 text-xs font-bold text-[#111111] hover:text-[#333333] transition bg-[#111111]/5 px-3 py-1.5 rounded-lg border border-[#E5E5E5]"
              >
                <Store className="w-3.5 h-3.5" /> Ganti Bengkel
              </button>

              <h2 className="text-3xl font-black tracking-tight mb-2 text-[#111111]">
                {selectedBengkel.name}
              </h2>
              <p className="text-[#6B7280] text-xs md:text-sm mb-6 leading-relaxed flex items-start gap-1.5">
                <MapPin className="w-4 h-4 shrink-0 text-[#9CA3AF]" />{" "}
                {selectedBengkel.address}
              </p>

              <h3 className="text-sm font-bold text-[#111111] mb-4 border-b border-[#E5E5E5] pb-2">
                Pilih Layanan Servis
              </h3>

              {servicesLoadError ? (
                <div className="text-center p-6 border border-dashed border-[#E5E5E5] rounded-2xl text-[#6B7280] text-xs">
                  Layanan gagal dimuat. Pilih bengkel kembali untuk mencoba lagi.
                </div>
              ) : services.length === 0 ? (
                <div className="text-center p-6 border border-dashed border-[#E5E5E5] rounded-2xl text-[#6B7280] text-xs">
                  Bengkel ini belum mendaftarkan layanannya.
                </div>
              ) : (
                <div className="space-y-3">
                  {services.map((service) => (
                    <div
                      key={service.id}
                      role="button"
                      tabIndex={0}
                      aria-pressed={formData.service_id === service.id}
                      aria-label={`Pilih layanan ${service.service_name}`}
                      onClick={() =>
                        setFormData({
                          ...formData,
                          service_id: service.id,
                          service_name: service.service_name,
                        })
                      }
                      onKeyDown={(event) =>
                        activateOnKeyboard(event, () =>
                          setFormData({
                            ...formData,
                            service_id: service.id,
                            service_name: service.service_name,
                          }),
                        )
                      }
                      className={`p-4 rounded-2xl border cursor-pointer transition flex items-center justify-between focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${formData.service_id === service.id ? "bg-[#111111]/5 border-[#111111] shadow-[0_0_15px_rgba(17,17,17,0.15)]" : "bg-white border-[#E5E5E5] hover:border-[#9CA3AF]"}`}
                    >
                      <div>
                        <div className="font-bold text-sm text-[#111111] flex items-center gap-2">
                          {formData.service_id === service.id && (
                            <CheckCircle2 className="w-4 h-4 text-[#111111]" />
                          )}{" "}
                          {service.service_name}
                        </div>
                        <p className="text-xs text-[#6B7280] mt-1">
                          {service.description || "Perawatan standar"}
                        </p>
                      </div>
                      <div className="font-mono font-bold text-[#111111]">
                        {service.price}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* SISI KANAN: FORM BOOKING */}
      <section className="relative z-10 w-full md:w-7/12 flex items-center justify-center p-6 md:p-12 md:h-[calc(100vh-80px)] md:overflow-y-auto">
        <div className="w-full max-w-lg bg-white/90 backdrop-blur-2xl p-8 md:p-10 rounded-3xl border border-[#E5E5E5] shadow-2xl my-auto relative overflow-hidden">
          {/* Visual Efek */}
          <div className="absolute -top-32 -right-32 w-64 h-64 bg-[#111111]/5 rounded-full blur-[80px] pointer-events-none" />

          <div className="mb-8 relative z-10">
            <h3 className="text-2xl font-black tracking-tight text-[#111111] mb-1">
              Form Reservasi
            </h3>
            <p className="text-[#6B7280] text-xs">
              Atur kendaraan dan jadwal pengerjaan.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 relative z-10">
            {/* Indikator Bengkel & Layanan Terpilih */}
            <div className="bg-[#F7F7F7] border border-[#E5E5E5] p-4 rounded-2xl mb-2 space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[#6B7280] font-semibold flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5" /> Bengkel
                </span>
                <span className="font-bold text-[#111111] text-right">
                  {selectedBengkel ? (
                    selectedBengkel.name
                  ) : (
                    <span className="text-[#4B5563] animate-pulse">
                      Pilih di sisi kiri...
                    </span>
                  )}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs border-t border-[#E5E5E5] pt-3">
                <span className="text-[#6B7280] font-semibold flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5" /> Layanan
                </span>
                <span className="font-bold text-[#111111] text-right">
                  {formData.service_name ? (
                    formData.service_name
                  ) : (
                    <span className="text-[#4B5563] animate-pulse">
                      Pilih di sisi kiri...
                    </span>
                  )}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#6B7280] mb-1.5">
                  Nama Kendaraan
                </label>
                <div className="relative">
                  <Car className="absolute left-3 top-3.5 w-4 h-4 text-[#9CA3AF]" />
                  <input
                    type="text"
                    name="vehicle_name"
                    required
                    value={formData.vehicle_name}
                    onChange={(e) =>
                      setFormData({ ...formData, vehicle_name: e.target.value })
                    }
                    className="w-full bg-[#F1F1F1] border border-[#E5E5E5] pl-10 pr-4 py-3 rounded-xl text-xs text-[#111111] outline-none focus:border-[#111111] transition"
                    placeholder="Cth: Honda NMAX"
                    disabled={!selectedBengkel || !formData.service_id}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6B7280] mb-1.5">
                  Plat Nomor
                </label>
                <input
                  type="text"
                  name="license_plate"
                  required
                  value={formData.license_plate}
                  onChange={(e) =>
                    setFormData({ ...formData, license_plate: e.target.value })
                  }
                  className="w-full bg-[#F1F1F1] border border-[#E5E5E5] px-4 py-3 rounded-xl text-xs text-[#111111] outline-none focus:border-[#111111] transition font-mono uppercase"
                  placeholder="B 1234 XYZ"
                  disabled={!selectedBengkel || !formData.service_id}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#6B7280] mb-1.5">
                  Tanggal Servis
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-3.5 w-4 h-4 text-[#9CA3AF]" />
                  <input
                    type="date"
                    required
                    min={minimumBookingDate}
                    value={formData.booking_date}
                    onChange={handleDateChange}
                    className="w-full bg-[#F1F1F1] border border-[#E5E5E5] pl-10 pr-4 py-3 rounded-xl text-xs text-[#111111] outline-none focus:border-[#111111] transition cursor-pointer"
                    disabled={!selectedBengkel || !formData.service_id}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6B7280] mb-1.5">
                  Jam Servis
                </label>
                <div className="relative">
                  <Clock className="absolute left-3 top-3.5 w-4 h-4 text-[#9CA3AF]" />
                  <select
                    required
                    value={formData.booking_time}
                    onChange={(e) =>
                      setFormData({ ...formData, booking_time: e.target.value })
                    }
                    className="w-full bg-[#F1F1F1] border border-[#E5E5E5] pl-10 pr-4 py-3 rounded-xl text-xs text-[#111111] outline-none focus:border-[#111111] transition cursor-pointer"
                    disabled={!formData.booking_date}
                  >
                    <option value="">
                      {availableSlots.some((slot) => slot.available > 0)
                        ? "Pilih slot"
                        : "Semua slot penuh"}
                    </option>
                    {availableSlots
                      .filter((slot) => slot.available > 0)
                      .map((slot) => (
                        <option key={slot.time} value={slot.time}>
                          {slot.time} · sisa {slot.available} slot
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={
                !selectedBengkel ||
                !formData.service_id ||
                !formData.booking_time ||
                isSubmitting
              }
              className="w-full bg-[#111111] hover:bg-[#333333] disabled:bg-[#E5E5E5] disabled:text-[#9CA3AF] text-white font-bold py-4 rounded-xl shadow-lg transition mt-6 text-xs flex justify-center items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" /> Konfirmasi Reservasi
            </button>
          </form>
        </div>
      </section>
      </div>
    </main>
  );
}
