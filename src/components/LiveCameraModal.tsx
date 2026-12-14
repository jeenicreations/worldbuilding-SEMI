import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  RefreshCw,
  RotateCcw,
  SwitchCamera,
  X,
} from 'lucide-react';
import { formatISTTimeOnly } from '../utils/calendar2026';
import { playShutterSound, playSuccessChime } from '../utils/sound';

export type CameraCaptureMode = 'check-in' | 'check-out';

interface LiveCameraModalProps {
  isOpen: boolean;
  mode: CameraCaptureMode;
  staffLabel: string;
  isoDate: string;
  onClose: () => void;
  onConfirmCapture: (photoDataUrl: string, capturedAt: Date) => void;
}

export const LiveCameraModal: React.FC<LiveCameraModalProps> = ({
  isOpen,
  mode,
  staffLabel,
  isoDate,
  onClose,
  onConfirmCapture,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Rear / Back camera ('environment') opens first by default
  const [activeFacingMode, setActiveFacingMode] = useState<'user' | 'environment'>('environment');
  const [capturedPhoto, setCapturedPhoto] = useState<string>('');
  const [capturedAt, setCapturedAt] = useState<Date | null>(null);
  const [cameraError, setCameraError] = useState<string>('');
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [streamReady, setStreamReady] = useState<boolean>(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStreamReady(false);
  }, []);

  const startCamera = useCallback(
    async (facingMode: 'user' | 'environment') => {
      stopStream();
      setCameraError('');
      setStreamReady(false);
      setIsStarting(true);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setIsStarting(false);
        setCameraError(
          'Live camera API (getUserMedia) is unavailable. Open this app over HTTPS (Vercel) or localhost in Chrome/Safari.'
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facingMode } },
            audio: false,
          });
        } catch (constraintErr) {
          const errName = constraintErr instanceof Error ? constraintErr.name : '';
          if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
            throw constraintErr;
          }
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError'
              ? 'Camera permission was denied. Enable Camera access in your browser site settings, then tap "Retry Camera".'
              : err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError'
              ? 'No camera hardware was detected on this device.'
              : err.message
            : 'Unable to start live camera.';
        setCameraError(msg);
      } finally {
        setIsStarting(false);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (!isOpen) {
      stopStream();
      setCapturedPhoto('');
      setCapturedAt(null);
      setCameraError('');
      return;
    }

    if (!capturedPhoto) {
      startCamera(activeFacingMode);
    }

    return () => {
      stopStream();
    };
  }, [isOpen, activeFacingMode, capturedPhoto, startCamera, stopStream]);

  if (!isOpen) return null;

  const handleVideoLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;
    video
      .play()
      .then(() => setStreamReady(true))
      .catch(() => setStreamReady(true));
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const srcWidth = video.videoWidth || 640;
    const srcHeight = video.videoHeight || 480;
    const maxWidth = 320;
    const scale = srcWidth > maxWidth ? maxWidth / srcWidth : 1;

    canvas.width = Math.round(srcWidth * scale);
    canvas.height = Math.round(srcHeight * scale);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.65);

    playShutterSound();
    setCapturedPhoto(jpegDataUrl);
    setCapturedAt(new Date());
    stopStream();
  };

  const handleFlipCamera = () => {
    setActiveFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleRetake = () => {
    setCapturedPhoto('');
    setCapturedAt(null);
    setCameraError('');
  };

  const handleConfirmTick = () => {
    if (!capturedPhoto) return;
    const confirmTime = capturedAt || new Date();
    playSuccessChime();
    stopStream();
    onConfirmCapture(capturedPhoto, confirmTime);
    onClose();
  };

  const handleClose = () => {
    stopStream();
    onClose();
  };

  const isCheckIn = mode === 'check-in';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#02040a]/85 backdrop-blur-md p-3 sm:p-4">
      <div className="glass-panel-dark rounded-3xl w-full max-w-lg overflow-hidden flex flex-col border border-cyan-400/35">
        {/* Header */}
        <div
          className={`px-5 py-3.5 border-b border-white/15 flex items-center justify-between gap-2 ${
            isCheckIn ? 'bg-emerald-500/15' : 'bg-amber-500/15'
          }`}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Camera
                className={`h-4 w-4 shrink-0 ${
                  isCheckIn ? 'text-emerald-300' : 'text-amber-300'
                }`}
              />
              <h3
                className={`font-display font-bold text-sm sm:text-base truncate ${
                  isCheckIn ? 'neon-emerald' : 'neon-gold'
                }`}
              >
                {isCheckIn ? 'Arrival Check-In Camera' : 'Departure Check-Out Camera'}
              </h3>
            </div>
            <p className="text-xs text-slate-300 truncate mt-0.5">
              {staffLabel} • {isoDate} (Live Camera Only)
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Camera"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Camera Viewport / Preview */}
        <div className="p-4 space-y-4">
          <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black/80 border border-white/20 flex items-center justify-center shadow-[0_0_24px_-6px_rgba(0,245,255,0.4)]">
            {capturedPhoto ? (
              <img
                src={capturedPhoto}
                alt="Captured Attendance Preview"
                className="h-full w-full object-cover"
              />
            ) : cameraError ? (
              <div className="p-5 text-center text-white space-y-3 max-w-sm">
                <AlertTriangle className="h-8 w-8 text-amber-300 mx-auto" />
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {cameraError}
                </p>
                <button
                  type="button"
                  onClick={() => startCamera(activeFacingMode)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-cyan-500/30 text-cyan-100 border border-cyan-300/50 hover:bg-cyan-500/45 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Camera
                </button>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  onLoadedMetadata={handleVideoLoadedMetadata}
                  className={`h-full w-full object-cover ${
                    activeFacingMode === 'user' ? '-scale-x-100' : ''
                  }`}
                />
                {(isStarting || !streamReady) && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#03050c]/75 text-cyan-200 text-xs font-semibold">
                    Starting live camera ({activeFacingMode === 'user' ? 'Front' : 'Rear'})...
                  </div>
                )}
              </>
            )}

            {capturedPhoto && capturedAt && (
              <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/75 border border-cyan-400/40 neon-cyan text-xs font-bold tabular-nums">
                IST: {formatISTTimeOnly(capturedAt)}
              </div>
            )}
          </div>

          <canvas ref={canvasRef} className="hidden" />

          {/* Action Controls */}
          {capturedPhoto ? (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleRetake}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/10 text-slate-200 border border-white/18 hover:bg-white/18 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Retake
              </button>

              <button
                type="button"
                data-sound="custom"
                onClick={handleConfirmTick}
                aria-label="Confirm and Auto-Save Attendance"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-emerald-500 to-cyan-500 text-white border border-emerald-300/60 shadow-[0_0_20px_-4px_rgba(0,255,157,0.65)] hover:brightness-110 cursor-pointer"
              >
                <Check className="h-5 w-5 stroke-[2.5]" />
                ✓ Confirm {isCheckIn ? 'Check-In' : 'Check-Out'}
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 sm:gap-3">
              <button
                type="button"
                onClick={handleFlipCamera}
                className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-white/10 text-slate-100 border border-white/18 hover:bg-white/18 cursor-pointer"
              >
                <SwitchCamera className="h-4 w-4 text-cyan-300" />
                {activeFacingMode === 'environment' ? 'Flip to Front Camera' : 'Flip to Back Camera'}
              </button>

              <button
                type="button"
                onClick={() => startCamera(activeFacingMode)}
                title="Retry Camera"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border border-white/18 bg-white/8 text-slate-200 hover:bg-white/15 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>

              <button
                type="button"
                data-sound="custom"
                onClick={handleCapturePhoto}
                disabled={Boolean(cameraError) || isStarting}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-cyan-500 to-violet-600 text-white border border-cyan-300/55 shadow-[0_0_18px_-4px_rgba(0,245,255,0.65)] hover:brightness-110 disabled:opacity-40 cursor-pointer"
              >
                <Camera className="h-4 w-4" />
                Capture Photo
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
