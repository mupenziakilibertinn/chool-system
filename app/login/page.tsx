"use client";
import { useState } from "react";
import { auth, db } from "../../lib/firebase";
import { signInWithEmailAndPassword } from "firebase/auth";
import { collection, getDocs, query, where } from "firebase/firestore";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const cleanEmail = email.trim().toLowerCase();

      const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, password);

      if (userCredential.user) {
        if (cleanEmail === "mupenziakilibertinn@gmail.com") {
          router.push("/admin");
        } else {
          const teacherSnap = await getDocs(
            query(collection(db, "teachers"), where("email", "==", cleanEmail))
          );
          if (!teacherSnap.empty) {
            const data = teacherSnap.docs[0].data();
            if (data.role === "owner") {
              router.push("/admin");
            } else {
              router.push("/marks");
            }
          } else {
            router.push("/marks");
          }
        }
      }
    } catch (err: any) {
      setError(err.message || "Invalid email configuration or password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#0B1F4A] via-[#132E6B] to-[#091736] flex flex-col justify-center items-center font-sans px-4 py-10">
      {/* Subtle decorative glow accents */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-amber-400/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-sky-400/15 blur-3xl" />

      <div className="relative z-10 w-full max-w-md rounded-3xl bg-white/95 backdrop-blur-md border border-amber-300/60 shadow-[0_24px_60px_-15px_rgba(4,12,32,0.65)] overflow-hidden">
        {/* Top gold & royal navy accent bar */}
        <div className="h-2 w-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500" />

        <div className="p-7 sm:p-8">
          {/* Crest / Badge */}
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1E3A8A] to-[#0F172A] text-amber-300 shadow-md ring-2 ring-amber-400/50 font-black text-base tracking-tight">
            NGS
          </div>

          <h2 className="text-center text-xl font-black text-[#0F172A] uppercase tracking-wider">
            NGS SYSTEM PORTAL
          </h2>
          <p className="text-center text-[10px] text-[#1E3A8A] font-extrabold uppercase tracking-widest mt-1">
            NEW GENERATION SCHOOL MANAGEMENT HUB
          </p>

          {/* School Motto & Slogan */}
          <div className="mt-4 mb-6 rounded-2xl bg-gradient-to-r from-amber-50 via-[#EFF6FF] to-amber-50 border border-amber-200/90 px-4 py-3 text-center shadow-inner">
            <p className="text-[11px] font-black uppercase tracking-wide text-[#0F172A]">
              Preparation, Praying, Politeness and Performance
            </p>
            <p className="mt-1 text-[11px] font-extrabold italic tracking-wide text-amber-700">
              Forward Ever, Backward Never
            </p>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border-2 border-red-200 text-red-700 font-black rounded-xl text-center uppercase text-[10px] mb-4">
              ⚠️ {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-600 mb-1.5">
                Authorized ID Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50/80 focus:bg-white border-2 border-slate-900 focus:border-[#1E3A8A] focus:ring-4 focus:ring-blue-900/10 rounded-xl p-3.5 text-xs font-black text-slate-900 placeholder-slate-400 outline-none transition-all"
                placeholder="teacher@gmail.com"
              />
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-600 mb-1.5">
                Security Access Key
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-50/80 focus:bg-white border-2 border-slate-900 focus:border-[#1E3A8A] focus:ring-4 focus:ring-blue-900/10 rounded-xl p-3.5 pr-16 text-xs font-black text-slate-900 placeholder-slate-400 outline-none transition-all"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg bg-slate-200/80 hover:bg-amber-100 text-slate-800 hover:text-amber-900 px-2 py-1 text-[9px] font-black uppercase tracking-wider transition-colors"
                >
                  {showPassword ? "HIDE" : "SHOW"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#0F172A] hover:from-amber-500 hover:via-amber-600 hover:to-amber-700 text-white py-3.5 rounded-xl font-black uppercase tracking-wider text-xs transition-all duration-200 shadow-lg shadow-blue-950/25 disabled:opacity-60 mt-2 cursor-pointer"
            >
              {loading ? "VERIFYING MATRIX AUTH..." : "SECURE SYSTEM SIGN IN"}
            </button>
          </form>
        </div>

        <div className="bg-slate-50 border-t border-slate-200/80 px-6 py-3 text-center">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            NEW GENERATION SCHOOL MANAGEMENT HUB
          </p>
        </div>
      </div>
    </div>
  );
}