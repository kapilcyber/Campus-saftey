import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, RotateCcw, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type CapturePhase = "idle" | "streaming" | "captured";

interface LiveCameraCaptureProps {
  onCapture: (file: File | null) => void;
  onSubmit?: () => void;
  canSubmit?: boolean;
  submitPending?: boolean;
  submitLabel?: string;
  className?: string;
}

export function LiveCameraCapture({
  onCapture,
  onSubmit,
  canSubmit = false,
  submitPending = false,
  submitLabel = "Submit for Approval",
  className,
}: LiveCameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const capturedUrlRef = useRef<string | null>(null);
  const [phase, setPhase] = useState<CapturePhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const attachStream = useCallback(async () => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    try {
      await video.play();
    } catch {
      setError("Camera started but preview failed to play.");
    }
  }, []);

  useEffect(() => {
    if (phase === "streaming") {
      void attachStream();
    }
  }, [phase, attachStream]);

  const startCamera = useCallback(async () => {
    setError(null);
    setStarting(true);
    stopStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setPhase("streaming");
    } catch {
      setError("Unable to access camera. Please allow camera permissions.");
      setPhase("idle");
    } finally {
      setStarting(false);
    }
  }, [stopStream]);

  useEffect(() => {
    return () => {
      stopStream();
      if (capturedUrlRef.current) URL.revokeObjectURL(capturedUrlRef.current);
    };
  }, [stopStream]);

  const capture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `visitor-${Date.now()}.jpg`, { type: "image/jpeg" });
        const url = URL.createObjectURL(blob);
        if (capturedUrlRef.current) URL.revokeObjectURL(capturedUrlRef.current);
        capturedUrlRef.current = url;
        setCapturedUrl(url);
        onCapture(file);
        stopStream();
        setPhase("captured");
      },
      "image/jpeg",
      0.92,
    );
  };

  const retake = () => {
    if (capturedUrlRef.current) URL.revokeObjectURL(capturedUrlRef.current);
    capturedUrlRef.current = null;
    setCapturedUrl(null);
    onCapture(null);
    setPhase("idle");
    setError(null);
  };

  const showLiveFeed = phase === "streaming";

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <p className="text-sm font-medium">Photo</p>

      <div className="relative aspect-[4/3] overflow-hidden rounded-lg border border-border/50 bg-muted/30">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={cn(
            "h-full w-full scale-x-[-1] object-cover",
            !showLiveFeed && "hidden",
          )}
        />
        {!showLiveFeed && (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-sm text-muted-foreground">
            {error ?? (
              <>
                <Video className="h-8 w-8 opacity-50" />
                <span>{phase === "captured" ? "Photo captured" : "Press Start to open the camera"}</span>
              </>
            )}
          </div>
        )}
        <canvas ref={canvasRef} className="hidden" />
      </div>

      {phase === "idle" && (
        <Button type="button" size="sm" onClick={startCamera} disabled={starting}>
          <Video className="h-4 w-4" />
          {starting ? "Starting…" : "Start Camera"}
        </Button>
      )}

      {(phase === "streaming" || phase === "captured") && (
        <Button type="button" size="sm" onClick={capture} disabled={phase !== "streaming"}>
          <Camera className="h-4 w-4" />
          Capture
        </Button>
      )}

      {capturedUrl && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Captured photo</p>
          <div className="overflow-hidden rounded-lg border border-border/50">
            <img src={capturedUrl} alt="Captured visitor" className="aspect-[4/3] w-full object-cover" />
          </div>
        </div>
      )}

      {phase === "captured" && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-xs text-emerald-500">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Ready to submit
          </div>
          <Button type="button" variant="outline" size="sm" onClick={retake}>
            <RotateCcw className="h-4 w-4" />
            Retake
          </Button>
          {onSubmit && (
            <Button type="button" size="sm" onClick={onSubmit} disabled={!canSubmit || submitPending}>
              {submitPending ? "Submitting…" : submitLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
