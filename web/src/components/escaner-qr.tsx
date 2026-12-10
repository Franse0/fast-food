"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

// Usa la cámara del celular para leer el QR del socio (donde el navegador lo permite).
export function EscanerQR() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [estado, setEstado] = useState<"quieto" | "mirando" | "no">("quieto");

  async function abrir() {
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    if (!BD || !navigator.mediaDevices) return setEstado("no");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      setEstado("mirando");
      const v = video.current!;
      v.srcObject = stream;
      await v.play();
      const det = new BD({ formats: ["qr_code"] });
      const tick = async () => {
        const [r] = await det.detect(v).catch(() => []);
        if (r?.rawValue) {
          stream.getTracks().forEach((t) => t.stop());
          setEstado("quieto");
          router.push(`/local/socios?code=${encodeURIComponent(r.rawValue)}`);
        } else if (v.srcObject) requestAnimationFrame(tick);
      };
      tick();
    } catch {
      setEstado("no");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <video ref={video} playsInline muted className={estado === "mirando" ? "aspect-square w-full rounded-2xl bg-tinta object-cover" : "hidden"} />
      {estado !== "mirando" && <button type="button" onClick={abrir} className="btn min-h-13 text-base">Escanear credencial</button>}
      {estado === "no" && <p className="text-sm text-gris">Este celular no deja escanear desde acá. Escribí el código.</p>}
    </div>
  );
}
