"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { buttonClass } from "@/components/ui";
import { Logo } from "@/components/logo";
import { setLogo } from "./actions";

const TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

/** K-13: markaz logotipini yuklash (1 MB gacha, PNG/JPG/WEBP/SVG) */
export function LogoUpload({ logoUrl }: { logoUrl: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function upload(file: File) {
    setError(null);
    if (!TYPES.includes(file.type)) return setError("Faqat PNG, JPG, WEBP yoki SVG rasm");
    if (file.size > 1024 * 1024) return setError("Rasm 1 MB dan katta bo'lmasligi kerak");
    start(async () => {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
      const path = `logo-${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("branding").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
      if (upErr) return setError("Yuklab bo'lmadi: " + upErr.message);
      const { data } = supabase.storage.from("branding").getPublicUrl(path);
      const res = await setLogo(data.publicUrl);
      if (res.error) return setError(res.error);
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-4">
      <Logo url={logoUrl} className="h-14 w-14 border border-zinc-200 bg-white p-1" />
      <div className="space-y-1.5">
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={pending} onClick={() => input.current?.click()} className={buttonClass("secondary", "text-xs")}>
            {pending ? "Yuklanmoqda…" : logoUrl ? "Logoni almashtirish" : "Logo yuklash"}
          </button>
          {logoUrl && (
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await setLogo(null);
                  if (res.error) setError(res.error);
                  router.refresh();
                })
              }
              className={buttonClass("ghost", "text-xs")}
            >
              Olib tashlash
            </button>
          )}
        </div>
        <p className="text-xs text-zinc-500">PNG, JPG, WEBP yoki SVG, 1 MB gacha. Kvadrat rasm yaxshi ko&apos;rinadi.</p>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
      <input
        ref={input}
        type="file"
        accept={TYPES.join(",")}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
