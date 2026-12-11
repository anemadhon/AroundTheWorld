"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckBadgeStoryIcon, TvDeviceStoryIcon } from "@/components/StoryIcons";
import { api } from "@/lib/api";

function PairForm() {
  const searchParams = useSearchParams();
  const [code, setCode] = useState(searchParams.get("code") || "");
  const [email, setEmail] = useState("orangtua@aroundtheworld.app");
  const [status, setStatus] = useState<"idle" | "submitting" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("submitting");
    setMessage("");
    try {
      const res = await api.approveDeviceCode(code, email);
      setStatus("done");
      setMessage(`Berhasil menghubungkan ${res.device_name}! Cek layar TV kamu sekarang.`);
    } catch (err) {
      setStatus("error");
      setMessage((err as Error).message || "Kode tidak valid atau sudah kedaluwarsa");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#CBE7FF] via-[#E8F7FF] to-[#FFFBF2] p-6">
      <div className="w-full max-w-md rounded-3xl border-4 border-[#DBEAFE] bg-white p-8 shadow-xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <TvDeviceStoryIcon className="mb-3 h-20 w-20" />
          <h1 className="font-display text-3xl font-bold text-slate-800">
            Hubungkan Android TV
          </h1>
          <p className="mt-1 text-base font-bold text-slate-500">
            Masukkan kode 6 karakter yang tampil di layar TV
          </p>
        </div>

        {status === "done" ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-emerald-50 p-6 text-center text-emerald-700">
            <CheckBadgeStoryIcon className="h-14 w-14" />
            <p className="text-lg font-extrabold">{message}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-extrabold text-slate-600">
                Kode Pairing TV
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="K7M4-P2"
                required
                className="font-display w-full rounded-2xl border-2 border-blue-200 bg-[#EFF7FF] px-4 py-3 text-center text-2xl font-bold tracking-widest text-blue-700 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-extrabold text-slate-600">
                Email Orang Tua
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-2xl border-2 border-slate-200 px-4 py-3 text-base font-bold text-slate-800 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {status === "error" && (
              <p className="text-sm font-extrabold text-rose-600">{message}</p>
            )}

            <button
              type="submit"
              disabled={status === "submitting"}
              className="font-display w-full rounded-full bg-blue-600 py-3.5 text-xl font-bold text-white shadow-md hover:bg-blue-700 disabled:opacity-60"
            >
              {status === "submitting" ? "Menghubungkan..." : "Setujui & Hubungkan TV"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function CompanionPairPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center font-bold">Memuat...</div>}>
      <PairForm />
    </Suspense>
  );
}
