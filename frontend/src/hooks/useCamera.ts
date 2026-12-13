import { useCallback, useEffect, useRef, useState } from 'react';

export type CameraStatus = 'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable';

/**
 * Wraps getUserMedia for the scan flow, with graceful handling of denial,
 * constraint fallback, and unsupported browsers (NFR09). Streams are never uploaded anywhere.
 */
export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>('idle');
  const requestRef = useRef(0);

  const release = useCallback(() => {
    requestRef.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const start = useCallback(async () => {
    release();
    const request = requestRef.current;
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('unavailable');
      return;
    }
    setStatus('requesting');

    let stream: MediaStream | null = null;
    try {
      // First attempt: ideal user-facing webcam constraints
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false
        });
      } catch (constraintErr) {
        // If facingMode or resolution constraint was rejected, fallback to basic video
        if (constraintErr instanceof DOMException && constraintErr.name === 'NotAllowedError') {
          throw constraintErr;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false
        });
      }

      if (request !== requestRef.current) {
        stream?.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      if (videoRef.current && stream) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch (_) {
          // play() might be safely handled by autoPlay
        }
      }

      if (request === requestRef.current) {
        setStatus('granted');
      }
    } catch (error) {
      if (request !== requestRef.current) return;
      release();
      setStatus(
        error instanceof DOMException && error.name === 'NotAllowedError'
          ? 'denied'
          : 'unavailable'
      );
    }
  }, [release]);

  const stop = useCallback(() => {
    release();
    setStatus('idle');
  }, [release]);

  // Ensure stream is attached if video element mounted after stream was acquired
  const reattach = useCallback(() => {
    if (streamRef.current && videoRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      videoRef.current.play().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (status === 'granted') {
      reattach();
    }
  }, [status, reattach]);

  useEffect(() => release, [release]);

  return { videoRef, status, start, stop, reattach };
}
