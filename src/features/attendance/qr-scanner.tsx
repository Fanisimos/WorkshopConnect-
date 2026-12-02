"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

import { checkInPathFromScan } from "./scan";

// The browser's built-in QR reader (Chrome on Android, some others). Not in
// TypeScript's DOM types yet, so describe the little we use.
type Detector = { detect(source: CanvasImageSource): Promise<{ rawValue: string }[]> };
type DetectorClass = {
  new (options: { formats: string[] }): Detector;
  getSupportedFormats(): Promise<string[]>;
};
type Decode = (canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) => Promise<string | null>;

const SCAN_EVERY_MS = 200;
const MAX_WIDTH = 640; // smaller frames decode faster and are plenty for a projected code

/** Built-in reader when the browser has one, otherwise jsQR (loaded on demand). */
async function makeDecoder(): Promise<Decode> {
  const Native = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
  if (Native && (await Native.getSupportedFormats().catch((): string[] => [])).includes("qr_code")) {
    const detector = new Native({ formats: ["qr_code"] });
    return async (canvas) => (await detector.detect(canvas))[0]?.rawValue ?? null;
  }
  const { default: jsQR } = await import("jsqr");
  return async (canvas, ctx) => {
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(data, width, height, { inversionAttempts: "dontInvert" })?.data ?? null;
  };
}

function cameraErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Camera access is blocked. Allow the camera for this site in your browser settings, then tap Try again.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "We couldn't find a camera on this device.";
  if (name === "NotReadableError") return "Your camera is being used by another app. Close it, then tap Try again.";
  return "The camera couldn't start. Tap Try again, or use your phone's camera app instead.";
}

/**
 * In-app QR scanner. Because it runs in the same browser the student is
 * logged in to, scanning checks them in straight away (the phone's camera
 * app may open a different browser where they aren't logged in).
 */
export function QrScanner({ allowedHosts }: { allowedHosts: string[] }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<"starting" | "scanning" | "found" | "error">("starting");
  const [error, setError] = useState<string | null>(null);
  const [wrongCode, setWrongCode] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const hostsKey = allowedHosts.join(",");

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Scanning needs a secure connection and a browser with camera access. Use your phone's camera app instead.");
        setStatus("error");
        return;
      }
      try {
        const [stream, decode] = await Promise.all([
          navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }),
          makeDecoder(),
        ]);
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        setStatus("scanning");

        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        const tick = async () => {
          if (cancelled) return;
          if (video.videoWidth) {
            const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
            canvas.width = Math.round(video.videoWidth * scale);
            canvas.height = Math.round(video.videoHeight * scale);
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const text = await decode(canvas, ctx).catch(() => null);
            if (text && !cancelled) {
              const path = checkInPathFromScan(text, hostsKey.split(","));
              if (path) {
                setStatus("found");
                stopCamera();
                router.push(path);
                return;
              }
              setWrongCode(true);
            }
          }
          timer = setTimeout(tick, SCAN_EVERY_MS);
        };
        tick();
      } catch (e) {
        if (!cancelled) {
          setError(cameraErrorMessage(e));
          setStatus("error");
        }
      }
    }

    start();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      stopCamera();
    };
  }, [hostsKey, attempt, router, stopCamera]);

  function retry() {
    setError(null);
    setWrongCode(false);
    setStatus("starting");
    setAttempt((n) => n + 1);
  }

  return (
    <div className="space-y-4">
      {status === "error" ? (
        <Alert tone="error" title="Camera not available">
          <p>{error}</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={retry}>
            Try again
          </Button>
        </Alert>
      ) : (
        <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-2xl bg-slate-900">
          <video
            ref={videoRef}
            className="size-full object-cover"
            playsInline
            muted
            aria-label="Camera view for scanning the check-in QR code"
          />
          {/* viewfinder */}
          <div className="pointer-events-none absolute inset-[12%] rounded-2xl border-4 border-white/80" aria-hidden="true" />
          {status === "starting" && (
            <p className="absolute inset-0 grid place-items-center text-sm text-white">Starting camera…</p>
          )}
          {status === "found" && (
            <p className="absolute inset-0 grid animate-enter place-items-center bg-slate-900/70 text-base font-semibold text-white">
              Checking you in…
            </p>
          )}
        </div>
      )}

      <p role="status" className="text-center text-sm text-ink-muted">
        {status === "scanning" &&
          (wrongCode
            ? "That isn't a Workshop Connect+ check-in code. Point the camera at the code the organiser is showing."
            : "Point your camera at the QR code the organiser is showing.")}
      </p>
    </div>
  );
}
