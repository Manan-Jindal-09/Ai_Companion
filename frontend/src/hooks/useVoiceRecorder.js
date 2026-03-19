import { useState, useRef, useCallback, useEffect } from 'react';

const useVoiceRecorder = () => {
  const [isRecording, setIsRecording] = useState(false);
  const [audioLevel, setAudioLevel]   = useState(0);
  const [error, setError]             = useState(null);
  const [duration, setDuration]       = useState(0);

  const mediaRecorderRef = useRef(null);
  const chunksRef        = useRef([]);
  const streamRef        = useRef(null);
  const analyserRef      = useRef(null);
  const audioContextRef  = useRef(null);
  const animFrameRef     = useRef(null);
  const timerRef         = useRef(null);
  const startTimeRef     = useRef(null);

  const releaseMediaResources = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
    }

    audioContextRef.current = null;
    analyserRef.current = null;
  }, []);

  // ── Audio level visualizer ─────────────────────────────────────────────
  const startAudioMeter = (stream) => {
    try {
      const ctx      = new AudioContext();
      const source   = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      audioContextRef.current = ctx;
      analyserRef.current = analyser;

      const tick = () => {
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        setAudioLevel(avg / 128); // normalize to 0–1
        animFrameRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch { /* non-fatal */ }
  };

  const stopAudioMeter = () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    animFrameRef.current = null;
    setAudioLevel(0);
  };

  // ── Start recording ────────────────────────────────────────────────────
  const startRecording = useCallback(async () => {
    setError(null);
    chunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 44100 },
      });
      streamRef.current = stream;

      // Pick best supported MIME type
      const mimeType = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4',
      ].find((m) => MediaRecorder.isTypeSupported(m)) || '';

      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.start(200); // collect every 200ms
      setIsRecording(true);
      startTimeRef.current = Date.now();

      startAudioMeter(stream);

      // Track duration
      timerRef.current = setInterval(() => {
        setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 1000);
    } catch (err) {
      const msg = err.name === 'NotAllowedError'
        ? 'Microphone permission denied. Please allow access and try again.'
        : 'Could not start recording. Please check your microphone.';
      setError(msg);
      throw new Error(msg);
    }
  }, []);

  // ── Stop recording → returns Blob ──────────────────────────────────────
  const stopRecording = useCallback(() => {
    return new Promise((resolve, reject) => {
      const recorder = mediaRecorderRef.current;
      if (!recorder || recorder.state === 'inactive') {
        reject(new Error('No active recording'));
        return;
      }

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });

        // Cleanup
        releaseMediaResources();
        stopAudioMeter();
        clearInterval(timerRef.current);
        timerRef.current = null;
        setIsRecording(false);
        setDuration(0);
        chunksRef.current = [];

        if (blob.size < 1000) {
          const message = 'Recording too short. Please speak for at least 1 second.';
          setError(message);
          reject(new Error(message));
        } else {
          resolve(blob);
        }
      };

      recorder.stop();
    });
  }, [releaseMediaResources]);

  // ── Cancel without resolving ───────────────────────────────────────────
  const cancelRecording = useCallback(() => {
    if (mediaRecorderRef.current?.state !== 'inactive') {
      mediaRecorderRef.current?.stop();
    }
    releaseMediaResources();
    stopAudioMeter();
    clearInterval(timerRef.current);
    timerRef.current = null;
    setIsRecording(false);
    setDuration(0);
    chunksRef.current = [];
  }, [releaseMediaResources]);

  useEffect(() => () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
    clearInterval(timerRef.current);
    stopAudioMeter();
    releaseMediaResources();
  }, [releaseMediaResources]);

  return {
    isRecording,
    audioLevel,
    error,
    duration,
    startRecording,
    stopRecording,
    cancelRecording,
  };
};

export default useVoiceRecorder;
