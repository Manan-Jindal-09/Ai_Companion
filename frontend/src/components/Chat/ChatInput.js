import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useChat } from '../../contexts/ChatContext';
import useVoiceRecorder from '../../hooks/useVoiceRecorder';
import { formatDuration } from '../../utils/helpers';
import styles from './ChatInput.module.css';

export default function ChatInput() {
  const [text, setText] = useState('');
  const [useStream, setUseStream] = useState(true);
  const [transcribing, setTranscribing] = useState(false);
  const textareaRef = useRef(null);

  const {
    sendMessage,
    streamMessage,
    sending,
    streaming,
    transcribeAudio,
    stopAudio,
    audioPlaying,
    audioLoading,
    speechSpeaking,
  } = useChat();
  const {
    isRecording,
    audioLevel,
    error: recError,
    duration,
    startRecording,
    stopRecording,
    cancelRecording,
  } = useVoiceRecorder();

  const isBusy = sending || streaming || transcribing;
  const normalizedText = typeof text === 'string' ? text : '';
  const isSpeaking = audioPlaying || audioLoading || speechSpeaking;

  useEffect(() => {
    const element = textareaRef.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, 160)}px`;
  }, [text]);

  const handleSend = async () => {
    const trimmed = normalizedText.trim();
    if (!trimmed || isBusy) return;

    setText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    try {
      if (useStream) {
        await streamMessage(trimmed);
      } else {
        await sendMessage(trimmed, 'text');
      }
    } catch {
      // The chat surface already renders the request error.
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  const handleVoiceToggle = async () => {
    if (isRecording) {
      try {
        const blob = await stopRecording();
        setTranscribing(true);
        const transcript = await transcribeAudio(blob);
        setText(typeof transcript === 'string' ? transcript : '');
        window.setTimeout(() => textareaRef.current?.focus(), 50);
      } catch (error) {
        console.warn('Voice error:', error.message);
      } finally {
        setTranscribing(false);
      }
      return;
    }

    try {
      await startRecording();
    } catch {
      // Recorder hook already exposes a user-friendly message.
    }
  };

  return (
    <div className={styles.container}>
      <AnimatePresence>
        {isRecording && (
          <motion.div
            className={styles.recordingBar}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
          >
            <div className={styles.recordingLeft}>
              <span className={styles.recDot} />
              <span className={styles.recLabel}>Recording</span>
              <span className={styles.recTime}>{formatDuration(duration)}</span>
            </div>

            <div className={styles.waveform}>
              {[0.3, 0.7, 1, 0.7, 0.3].map((base, index) => (
                <div
                  key={index}
                  className={styles.waveBar}
                  style={{ '--h': Math.max(0.15, base * audioLevel || base * 0.3) }}
                />
              ))}
            </div>

            <button className={styles.cancelRecBtn} onClick={cancelRecording}>
              Cancel
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {recError && <div className={styles.voiceError}>{recError}</div>}

      {transcribing && (
        <div className={styles.transcribing}>
          <span className={styles.transcribeSpinner} />
          Transcribing your voice...
        </div>
      )}

      <div className={styles.inputShell}>
        <div className={styles.inputTopline}>
          <span className={styles.modeLabel}>{useStream ? 'Streaming replies' : 'Buffered replies'}</span>
          <span className={styles.modeHint}>Voice and typing stay in the same flow.</span>
        </div>

        <div className={styles.inputBar}>
          <button
            className={`${styles.modeBtn} ${useStream ? styles.modeBtnActive : ''}`}
            onClick={() => setUseStream((current) => !current)}
            title={useStream ? 'Streaming mode is on' : 'Streaming mode is off'}
          >
            <svg viewBox="0 0 16 16" fill="none" width="13" height="13">
              <path d="M2 4h12M4 8h8M6 12h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>

          <textarea
            ref={textareaRef}
            className={styles.textarea}
            placeholder={isRecording ? '' : transcribing ? 'Transcribing...' : 'Message Aria...'}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isBusy || isRecording}
            rows={1}
          />

          <motion.button
            className={`${styles.voiceBtn} ${isRecording ? styles.voiceBtnActive : ''}`}
            onClick={handleVoiceToggle}
            disabled={isBusy && !isRecording}
            whileTap={{ scale: 0.92 }}
            title={isRecording ? 'Stop recording' : 'Start voice input'}
          >
            <AnimatePresence mode="wait">
              {isRecording ? (
                <motion.span key="stop" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                  <StopIcon />
                </motion.span>
              ) : (
                <motion.span key="mic" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                  <MicIcon />
                </motion.span>
              )}
            </AnimatePresence>
            {isRecording && <span className={styles.pulseRing} />}
          </motion.button>

          {isSpeaking && (
            <motion.button
              className={styles.stopSpeakBtn}
              onClick={stopAudio}
              whileTap={{ scale: 0.92 }}
              title="Stop speaking"
            >
              <StopIcon />
            </motion.button>
          )}

          <motion.button
            className={styles.sendBtn}
            onClick={handleSend}
            disabled={!normalizedText.trim() || isBusy}
            whileTap={{ scale: 0.92 }}
            title="Send message"
          >
            <SendIcon />
          </motion.button>
        </div>

        <p className={styles.hint}>
          Enter to send / Shift+Enter for a new line / Mic for voice
        </p>
      </div>
    </div>
  );
}

function MicIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
      <rect x="7" y="2" width="6" height="10" rx="3" stroke="currentColor" strokeWidth="1.5" />
      <path d="M4 10a6 6 0 0012 0M10 18v-2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
      <rect x="5" y="5" width="10" height="10" rx="2" fill="currentColor" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
      <path d="M3 10L17 3l-4 7 4 7L3 10z" fill="currentColor" />
    </svg>
  );
}
