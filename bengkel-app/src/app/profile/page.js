'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import CustomerBottomNav from '../../components/CustomerBottomNav';
import { fetchWithAuth } from '@/utils/api';
import { validatePasswordPolicy } from '@/utils/validation';
import { clearStoredUser, readStoredUser, storeUser } from '@/utils/session';
import { LogOut, User, Phone, Lock, Edit3, X, Eye, EyeOff, Check, ShieldCheck } from 'lucide-react';

const API_BASE_URL = '/api';
const OTP_LENGTH = 6;

const getInitials = (name) => {
  if (!name) return '?';
  const p = name.trim().split(' ');
  return (p.length > 1 ? p[0][0] + p[1][0] : p[0].slice(0, 2)).toUpperCase();
};

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// Class yang dipakai berulang
const cx = {
  badge: 'inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-100 px-3.5 py-[7px] text-xs font-semibold',
  label: 'mb-2 block text-[13px] font-semibold text-zinc-700',
  inputBase: 'flex min-h-[54px] items-center gap-2 rounded-2xl border-[1.5px] px-4',
  inputOk: 'border-transparent bg-zinc-100 text-zinc-400 focus-within:border-zinc-900 focus-within:bg-white focus-within:text-zinc-900',
  inputErr: 'border-red-600 bg-red-50 text-zinc-400',
  btn: 'flex h-[52px] items-center justify-center gap-2 rounded-full text-sm font-semibold transition disabled:cursor-not-allowed',
  spinner: 'h-[18px] w-[18px] animate-spin rounded-full border-2 border-white/40 border-t-white',
};

// ---------------------------------------------------------------
// Sub components
// ---------------------------------------------------------------
function Field({ label, icon, error, right, ...inputProps }) {
  return (
    <div className="mb-4">
      <label className={cx.label}>{label}</label>
      <div className={`${cx.inputBase} ${error ? cx.inputErr : cx.inputOk}`}>
        {icon}
        <input className="min-w-0 flex-1 bg-transparent py-3.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400" {...inputProps} />
        {right}
      </div>
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  );
}

function InfoField({ label, icon, value }) {
  return (
    <div className="mb-4">
      <span className={cx.label}>{label}</span>
      <div className={`${cx.inputBase} ${cx.inputOk} border-transparent`}>
        {icon}
        <span className="flex-1 text-sm font-semibold text-zinc-900">{value}</span>
      </div>
    </div>
  );
}

function EyeButton({ visible, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'} className="text-zinc-500">
      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  );
}

function Modal({ title, onClose, disabled, children }) {
  const titleId = useId();

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape' && !disabled) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled, onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-5" onClick={() => !disabled && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90vh] w-full max-w-[420px] overflow-y-auto rounded-[28px] bg-white p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id={titleId} className="text-[22px] font-extrabold">{title}</h2>
          <button onClick={onClose} disabled={disabled} aria-label="Tutup" className="text-zinc-500">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function OtpInput({ value, onChange, error, disabled }) {
  const refs = useRef([]);
  const digits = Array.from({ length: OTP_LENGTH }, (_, i) => value[i] || '');

  const handleChange = (i, text) => {
    const clean = text.replace(/\D/g, '');
    const next = [...digits];
    if (!clean) {
      next[i] = '';
      onChange(next.join(''));
      return;
    }
    clean.slice(0, OTP_LENGTH - i).split('').forEach((d, k) => (next[i + k] = d)); // juga menangani paste
    onChange(next.join(''));
    refs.current[Math.min(i + clean.length, OTP_LENGTH - 1)]?.focus();
  };

  const handleKeyDown = (e, i) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
  };

  return (
    <div className="flex justify-center gap-2">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          value={d}
          inputMode="numeric"
          autoFocus={i === 0}
          disabled={disabled}
          onFocus={(e) => e.target.select()}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(e, i)}
          className={`h-14 w-11 rounded-2xl border-[1.5px] text-center text-[22px] font-bold text-zinc-900 outline-none ${
            error ? 'border-red-600 bg-red-50' : 'border-transparent bg-zinc-100 focus:border-zinc-900 focus:bg-white'
          }`}
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------
// Page
// ---------------------------------------------------------------
export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [otpOpen, setOtpOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  const [pending, setPending] = useState({ name: false, password: false });
  const [form, setForm] = useState({ name: '', password: '', confirm: '', otp: '' });
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState({});

  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const verifyingRef = useRef(false);

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2500);
  };

  // Backend membatasi kirim ulang OTP selama 60 detik.
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  // Load user: localStorage dulu, lalu refresh dari API
  useEffect(() => {
    (async () => {
      try {
        const stored = readStoredUser();
        if (stored) setUser(stored);

        const data = await fetchWithAuth(`${API_BASE_URL}/users/profile`);
        if (data?.success && data?.user) {
          setUser(data.user);
          storeUser(data.user);
        }
      } catch (err) {
        console.warn('Gagal memuat profile dari API, menggunakan data lokal:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // ---------- Edit profile ----------
  const openEdit = () => {
    setForm({ name: user?.name || '', password: '', confirm: '', otp: '' });
    setErrors({});
    setEditOpen(true);
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Username wajib diisi';
    if (form.name.trim() === user?.name && !form.password) e.name = 'Masukkan username atau password baru';
    if (form.password) {
      const policyError = validatePasswordPolicy(form.password);
      if (policyError) e.password = policyError;
      if (form.password !== form.confirm) e.confirm = 'Konfirmasi password tidak sama';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const requestOtp = async () => {
    const data = await fetchWithAuth(`${API_BASE_URL}/users/profile/request-update-otp`, {
      method: 'POST',
      body: JSON.stringify({
        name: form.name.trim() !== user?.name ? form.name.trim() : undefined,
        password: form.password || undefined,
      }),
    });
    if (data === null) return;
    if (!data?.success) throw new Error(data?.message || 'Gagal mengirim OTP');
  };

  const handleSubmitEdit = async () => {
    if (!validate()) return;
    try {
      setSaving(true);
      setPending({ name: form.name.trim() !== user.name, password: !!form.password });
      await requestOtp();
      setForm((f) => ({ ...f, otp: '' }));
      setErrors({});
      setEditOpen(false);
      setOtpOpen(true);
      setResendIn(60);
      showToast('OTP sudah dikirim ke WhatsApp Anda');
    } catch (err) {
      showToast(err.message || 'Terjadi kesalahan, silakan coba lagi', 'error');
    } finally {
      setSaving(false);
    }
  };

  // ---------- Verifikasi OTP ----------
  const closeOtp = () => {
    setOtpOpen(false);
    setForm((f) => ({ ...f, otp: '' }));
    setErrors({});
  };

  const handleResend = async () => {
    try {
      setResending(true);
      await requestOtp();
      setForm((f) => ({ ...f, otp: '' }));
      setResendIn(60);
      showToast('OTP baru sudah dikirim');
    } catch (err) {
      showToast(err.message || 'Gagal mengirim ulang OTP', 'error');
    } finally {
      setResending(false);
    }
  };

  const handleVerify = async (otpValue = form.otp) => {
    if (verifyingRef.current) return;
    const otp = otpValue.trim();
    if (!/^[0-9]{6}$/.test(otp)) {
      setErrors({ otp: 'OTP harus terdiri dari 6 angka' });
      return;
    }
    verifyingRef.current = true;
    try {
      setVerifying(true);
      const data = await fetchWithAuth(`${API_BASE_URL}/users/profile`, {
        method: 'PUT',
        body: JSON.stringify({ otp }),
      });
      if (data === null) return;
      if (!data?.success) throw new Error(data?.message || 'Kode OTP tidak valid');

      setUser(data.user);
      storeUser(data.user);
      closeOtp();
      showToast('Profile berhasil diperbarui');
    } catch (err) {
      setErrors({ otp: err.message || 'Kode OTP tidak valid' });
      showToast(err.message || 'Terjadi kesalahan, silakan coba lagi', 'error');
    } finally {
      verifyingRef.current = false;
      setVerifying(false);
    }
  };

  // ---------- Logout ----------
  const handleLogout = async () => {
    if (!window.confirm('Apakah Anda yakin ingin keluar dari akun?')) return;
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
      });
      if (!response.ok) throw new Error('Server gagal mengakhiri sesi.');
      clearStoredUser();
      ['token', 'auth_token'].forEach((key) => localStorage.removeItem(key));
      router.replace('/');
    } catch (error) {
      showToast(error.message || 'Gagal keluar. Silakan coba lagi.', 'error');
    }
  };

  const pendingLabel =
    pending.name && pending.password ? 'Username & Password' : pending.name ? 'Username' : pending.password ? 'Password' : null;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F7F7]">
        <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-zinc-200 border-t-zinc-900" />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#F7F7F7] text-zinc-900">
      <CustomerBottomNav user={user} activePage="profile" />

      <div className="pointer-events-none fixed inset-0 z-0">
        <Image src="/workshop-bg.png" alt="" aria-hidden="true" fill sizes="100vw" className="object-cover object-center grayscale brightness-[0.7] contrast-[0.95] saturate-0" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#F7F7F7]/90 via-[#F7F7F7]/85 to-[#F7F7F7]/95 backdrop-blur-[6px]" />
      </div>

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 pb-24 pt-8">
        <div className="mb-7">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-zinc-500">Pengaturan Akun</p>
          <h1 className="text-3xl font-black tracking-tight md:text-4xl">Profil Saya</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600">Kelola informasi akun dan keamanan profil Anda di satu tempat.</p>
        </div>

        <div className="grid flex-1 items-stretch gap-6 md:grid-cols-[minmax(300px,0.85fr)_minmax(0,1.6fr)]">
          {/* Kartu kiri: avatar */}
          <section className="flex min-h-[420px] flex-col items-center rounded-3xl border border-zinc-200/80 bg-white/95 p-7 text-center shadow-[0_20px_50px_-24px_rgba(0,0,0,0.2)] backdrop-blur-md md:p-10">
            <div className="mb-5 grid h-32 w-32 place-items-center rounded-full border-4 border-white bg-zinc-900 text-4xl font-black text-white shadow-xl shadow-zinc-300">
              {getInitials(user?.name)}
            </div>
            <h2 className="mb-3 break-words text-2xl font-black text-zinc-900">{user?.name || '-'}</h2>
            <span className={cx.badge}>
              <ShieldCheck size={14} />
              {user?.role ? capitalize(user.role) : '-'} · BengkelKu
            </span>
            <p className="mt-6 max-w-xs text-sm leading-relaxed text-zinc-500">Profil Anda digunakan untuk mengelola reservasi dan informasi layanan.</p>
            <button onClick={handleLogout} className={`${cx.btn} mt-auto w-full border border-zinc-300 bg-white text-red-600 hover:bg-red-50`}>
              <LogOut size={16} /> Keluar
            </button>
          </section>

          {/* Kartu kanan: informasi akun */}
          <section className="flex min-h-[420px] flex-col rounded-3xl border border-zinc-200/80 bg-white/95 p-7 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.2)] backdrop-blur-md md:p-10">
            <div className="mb-8 border-b border-zinc-100 pb-6">
              <h3 className="text-xl font-extrabold">Informasi Akun</h3>
              <p className="mt-2 text-sm text-zinc-500">Data yang terhubung dengan akun BengkelKu Anda.</p>
            </div>
            <InfoField label="Nomor WhatsApp" icon={<Phone size={18} />} value={user?.whatsapp || '-'} />
            <InfoField label="Password" icon={<Lock size={18} />} value="••••••••" />
            <div className="mt-auto border-t border-zinc-100 pt-6">
              <p className="mb-4 text-xs leading-relaxed text-zinc-500">Perubahan username atau password akan diverifikasi melalui kode OTP WhatsApp.</p>
              <button onClick={openEdit} className={`${cx.btn} w-full bg-zinc-900 text-white hover:bg-zinc-700`}>
                <Edit3 size={16} /> Edit Profil
              </button>
            </div>
          </section>
        </div>

        <p className="mt-8 text-center text-[11px] text-zinc-400">© {new Date().getFullYear()} BengkelKu. System Access.</p>
      </main>

      {/* Modal 1: edit profil */}
      {editOpen && (
        <Modal title="Edit Profil" onClose={() => setEditOpen(false)} disabled={saving}>
          <Field
            label="Username"
            icon={<User size={18} />}
            value={form.name}
            onChange={setField('name')}
            placeholder="Nama lengkap"
            error={errors.name}
          />
          <Field
            label="Password Baru (opsional)"
            icon={<Lock size={18} />}
            type={showPw ? 'text' : 'password'}
            value={form.password}
            onChange={setField('password')}
            placeholder="Kosongkan jika tidak diubah"
            error={errors.password}
            right={<EyeButton visible={showPw} onClick={() => setShowPw((v) => !v)} />}
          />
          {form.password && (
            <Field
              label="Konfirmasi Password"
              icon={<Lock size={18} />}
              type={showConfirm ? 'text' : 'password'}
              value={form.confirm}
              onChange={setField('confirm')}
              placeholder="Ulangi password baru"
              error={errors.confirm}
              right={<EyeButton visible={showConfirm} onClick={() => setShowConfirm((v) => !v)} />}
            />
          )}
          <div className="mt-2 flex gap-2.5">
            <button onClick={() => setEditOpen(false)} disabled={saving} className={`${cx.btn} flex-1 border border-zinc-300 bg-white`}>
              Batal
            </button>
            <button onClick={handleSubmitEdit} disabled={saving} className={`${cx.btn} flex-1 bg-zinc-900 text-white enabled:hover:bg-zinc-700 disabled:bg-zinc-400`}>
              {saving ? <span className={cx.spinner} /> : <><Check size={16} /> Kirim OTP</>}
            </button>
          </div>
        </Modal>
      )}

      {/* Modal 2: verifikasi OTP */}
      {otpOpen && (
        <Modal title="Verifikasi OTP" onClose={closeOtp} disabled={verifying || resending}>
          {pendingLabel && (
            <span className={`${cx.badge} mb-3`}>
              <Edit3 size={13} /> Sedang mengganti {pendingLabel}
            </span>
          )}
          <p className="mb-[18px] text-[13px] leading-relaxed text-zinc-500">
            Masukkan 6 digit kode OTP yang sudah dikirim ke WhatsApp {user?.whatsapp || 'Anda'}.
          </p>
          <OtpInput
            value={form.otp}
            onChange={(value) => {
              setForm((current) => ({ ...current, otp: value }));
              if (value.length === OTP_LENGTH && !verifying && !resending) {
                handleVerify(value);
              }
            }}
            error={!!errors.otp}
            disabled={verifying}
          />
          {errors.otp && <p className="mt-1.5 text-center text-xs text-red-600">{errors.otp}</p>}

          <button onClick={handleResend} disabled={resending || verifying || resendIn > 0} className="mx-auto mb-2 mt-3.5 flex items-center text-[13px] text-zinc-500 disabled:cursor-default">
            {resending ? (
              <span className="h-[18px] w-[18px] animate-spin rounded-full border-2 border-zinc-200 border-t-zinc-900" />
            ) : resendIn > 0 ? (
              <>Kirim ulang dalam&nbsp;<b className="text-zinc-900">{resendIn} detik</b></>
            ) : (
              <>Tidak menerima kode?&nbsp;<b className="text-zinc-900 underline">Kirim Ulang</b></>
            )}
          </button>

          <div className="mt-2 flex gap-2.5">
            <button onClick={closeOtp} disabled={verifying || resending} className={`${cx.btn} flex-1 border border-zinc-300 bg-white`}>
              Batal
            </button>
            <button onClick={handleVerify} disabled={verifying || resending} className={`${cx.btn} flex-1 bg-zinc-900 text-white enabled:hover:bg-zinc-700 disabled:bg-zinc-400`}>
              {verifying ? <span className={cx.spinner} /> : <><Check size={16} /> Verifikasi</>}
            </button>
          </div>
        </Modal>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-8 left-1/2 z-[60] -translate-x-1/2 rounded-2xl border px-5 py-3.5 text-[13.5px] font-semibold shadow-lg ${
            toast.type === 'error' ? 'border-red-600 bg-red-50 text-red-600' : 'border-zinc-300 bg-white'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
