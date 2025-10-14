import Link from 'next/link'
import { AdminLoginForm } from '@/components/admin/login-form'

export const metadata = {
  title: 'Log masuk admin',
  description: 'Akses papan pemuka Bas.my untuk mengurus data bandar, laluan, hentian dan jadual.',
}

export default function AdminLoginPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-black text-white">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-6 py-20 sm:px-0">
        <Link href="/" className="text-sm text-white/50 hover:text-white/80">
          ← Kembali ke laman utama
        </Link>
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur">
          <div className="space-y-2 text-center">
            <h1 className="text-2xl font-semibold text-white">Panel admin Bas.my</h1>
            <p className="text-sm text-white/60">
              Log masuk untuk menguruskan bandar, laluan, hentian dan jadual bas komuniti.
            </p>
          </div>
          <div className="mt-6">
            <AdminLoginForm />
          </div>
          <p className="mt-6 text-center text-[11px] uppercase tracking-[0.3em] text-white/40">
            Akses terhad kepada penyelenggara sistem
          </p>
        </div>
      </div>
    </div>
  )
}
