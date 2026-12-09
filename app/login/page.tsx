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
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-indigo-950 via-blue-900 to-emerald-950 flex flex-col justify-center items-center font-sans px-4 py-10">
      {/* Vibrant glowing color orbs across the background */}
      <div className="pointer-events-none absolute -top-20 -left-20 h-80 w-80 rounded-full bg-gradient-to-tr from-pink-500 via-amber-400 to-yellow-300 opacity-35 blur-3xl" />
      <div className="pointer-events-none absolute top-1/3 -right-24 h-80 w-80 rounded-full bg-gradient-to-bl from-cyan-400 via-sky-500 to-indigo-600 opacity-35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-1/4 h-80 w-80 rounded-full bg-gradient-to-tr from-emerald-400 via-teal-400 to-lime-300 opacity-30 blur-3xl" />
      <div className="pointer-events-none absolute bottom-10 right-10 h-64 w-64 rounded-full bg-gradient-to-r from-fuchsia-500 to-purple-500 opacity-25 blur-3xl" />

      <div className="relative z-10 w-full max-w-md rounded-3xl bg-white shadow-[0_25px_70px_-15px_rgba(0,0,0,0.65)] ring-4 ring-amber-400/70 overflow-hidden">
        {/* Vibrant multi-color top banner */}
        <div className="h-3 w-full bg-gradient-to-r from-rose-500 via-amber-400 via-emerald-400 via-cyan-400 to-violet-600" />

        <div className="p-7 sm:p-8 bg-gradient-to-b from-sky-50/70 via-white to-amber-50/50">
          {/* Colorful Crest Badge */}
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-700 via-indigo-600 to-emerald-500 text-amber-200 shadow-lg shadow-indigo-500/30 ring-4 ring-amber-300 font-black text-lg tracking-wider">
            NGS
          </div>

          <h2 className="text-center text-xl font-black bg-gradient-to-r from-blue-900 via-indigo-700 to-emerald-700 bg-clip-text text-transparent uppercase tracking-wider">
            NGS SYSTEM PORTAL
          </h2>
          <p className="text-center text-[10px] text-amber-600 font-black uppercase tracking-widest mt-1">
            NEW GENERATION SCHOOL MANAGEMENT HUB
          </p>

          {/* Vibrant School Motto & Slogan Box */}
          <div className="mt-4 mb-6 rounded-2xl bg-gradient-to-r from-amber-100 via-sky-100 to-emerald-100 border-2 border-amber-300 px-4 py-3.5 text-center shadow-sm">
            <p className="text-[11px] font-black uppercase tracking-wide bg-gradient-to-r from-blue-950 via-indigo-800 to-teal-800 bg-clip-text text-transparent">
              Preparation, Praying, Politeness and Performance
            </p>
            <div className="mt-2 inline-block rounded-full bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500 px-3.5 py-1 shadow-sm">
              <p className="text-[11px] font-black italic tracking-wide text-white">
                Forward Ever, Backward Never
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-gradient-to-r from-rose-100 to-red-100 border-2 border-rose-400 text-rose-800 font-black rounded-xl text-center uppercase text-[10px] mb-4 shadow-sm">
              ⚠️ {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="inline-block rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-blue-900 mb-1.5">
                Authorized ID Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-gradient-to-r from-sky-50 to-indigo-50/60 focus:from-white focus:to-white border-2 border-indigo-900 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-300/50 rounded-xl p-3.5 text-xs font-black text-slate-900 placeholder-slate-400 outline-none transition-all"
                placeholder="teacher@gmail.com"
              />
            </div>

            <div>
              <label className="inline-block rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-900 mb-1.5">
                Security Access Key
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-gradient-to-r from-amber-50/80 to-rose-50/50 focus:from-white focus:to-white border-2 border-indigo-900 focus:border-fuchsia-600 focus:ring-4 focus:ring-fuchsia-300/50 rounded-xl p-3.5 pr-16 text-xs font-black text-slate-900 placeholder-slate-400 outline-none transition-all"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg bg-gradient-to-r from-amber-400 to-orange-400 hover:from-emerald-400 hover:to-teal-500 text-slate-950 hover:text-white px-2.5 py-1 text-[9px] font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer"
                >
                  {showPassword ? "HIDE" : "SHOW"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-blue-700 via-indigo-600 via-emerald-600 to-teal-600 hover:from-fuchsia-600 hover:via-rose-500 hover:to-amber-500 text-white py-3.5 rounded-xl font-black uppercase tracking-wider text-xs transition-all duration-300 shadow-lg shadow-indigo-600/35 disabled:opacity-60 mt-2 cursor-pointer"
            >
              {loading ? "VERIFYING MATRIX AUTH..." : "SECURE SYSTEM SIGN IN"}
            </button>
          </form>
        </div>

        <div className="bg-gradient-to-r from-indigo-950 via-blue-900 to-emerald-950 px-6 py-3 text-center">
          <p className="text-[10px] font-black uppercase tracking-widest text-amber-300">
            NEW GENERATION SCHOOL MANAGEMENT HUB
          </p>
        </div>
      </div>
    </div>
  );
}