import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { chatAPI, voiceAPI } from '../services/api';
import { useAuth } from './AuthContext';
import { getErrorMessage } from '../utils/helpers';

const ChatContext = createContext(null);
const normalizeBrowserVoiceValue = (value = '') => `${value}`.trim().toLowerCase();

const PRESET_BROWSER_VOICE_HINTS = {
  nova: ['zira', 'jenny', 'samantha', 'aria', 'allison', 'female'],
  alloy: ['default', 'english', 'en-us', 'us english'],
  echo: ['david', 'mark', 'guy', 'ryan', 'male'],
  fable: ['hazel', 'libby', 'sonia', 'female', 'uk', 'british'],
  onyx: ['david', 'mark', 'daniel', 'male', 'uk'],
  shimmer: ['aria', 'jenny', 'samantha', 'female', 'bright'],
};

const PRESET_BROWSER_VOICE_INDEX = {
  nova: 0,
  alloy: 1,
  echo: 2,
  fable: 3,
  onyx: 4,
  shimmer: 5,
};

const getBrowserVoicePool = (voices = []) => {
  const englishVoices = voices.filter((voice) => normalizeBrowserVoiceValue(voice.lang).startsWith('en'));
  const pool = englishVoices.length > 0 ? englishVoices : voices;
  return pool.filter((voice, index, items) => (
    items.findIndex((candidate) => normalizeBrowserVoiceValue(candidate.name) === normalizeBrowserVoiceValue(voice.name)) === index
  ));
};

const findBrowserVoice = (voices, matcher) => voices.find((voice) => matcher(voice));

const resolveBrowserVoice = (voices, preferredVoiceId) => {
  const normalizedVoiceId = normalizeBrowserVoiceValue(preferredVoiceId);
  const pool = getBrowserVoicePool(voices);

  const exactMatch = findBrowserVoice(pool, (voice) => {
    const name = normalizeBrowserVoiceValue(voice.name);
    const lang = normalizeBrowserVoiceValue(voice.lang);
    return name === normalizedVoiceId || lang === normalizedVoiceId;
  });
  if (exactMatch) return exactMatch;

  const partialMatch = normalizedVoiceId
    ? findBrowserVoice(pool, (voice) => {
        const haystack = `${voice.name || ''} ${voice.lang || ''}`.toLowerCase();
        return haystack.includes(normalizedVoiceId);
      })
    : null;
  if (partialMatch) return partialMatch;

  const hints = PRESET_BROWSER_VOICE_HINTS[normalizedVoiceId] || [];
  const hintedMatch = hints.length > 0
    ? findBrowserVoice(pool, (voice) => {
        const haystack = `${voice.name || ''} ${voice.lang || ''}`.toLowerCase();
        return hints.some((hint) => haystack.includes(hint));
      })
    : null;
  if (hintedMatch) return hintedMatch;

  const indexedMatch = Number.isInteger(PRESET_BROWSER_VOICE_INDEX[normalizedVoiceId]) && pool.length > 0
    ? pool[Math.min(PRESET_BROWSER_VOICE_INDEX[normalizedVoiceId], pool.length - 1)]
    : null;
  if (indexedMatch) return indexedMatch;

  return findBrowserVoice(pool, (voice) => voice.default)
    || pool[0]
    || null;
};

export function ChatProvider({ children }) {
  const { user }                                  = useAuth();
  const [conversations, setConversations]         = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages]                   = useState([]);
  const [sending, setSending]                     = useState(false);
  const [streaming, setStreaming]                 = useState(false);
  const [streamingContent, setStreamingContent]   = useState('');
  const [currentEmotion, setCurrentEmotion]       = useState(null);
  const [error, setError]                         = useState(null);
  const abortRef                                  = useRef(false);
  const audioRef                                  = useRef(null);
  const [audioState, setAudioState]               = useState({
    playing: false,
    loading: false,
    currentUrl: null,
  });
  const [speechSpeaking, setSpeechSpeaking]       = useState(false);
  const [currentSpeechKey, setCurrentSpeechKey]   = useState(null);
  const speechRef                                 = useRef(null);
  const [browserVoices, setBrowserVoices]         = useState([]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      return undefined;
    }

    const loadVoices = () => {
      const availableVoices = window.speechSynthesis.getVoices?.() || [];
      setBrowserVoices(availableVoices);
    };

    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);

    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, []);

  const resolveAudioUrl = useCallback((url) => {
    if (!url) return null;
    if (url.startsWith('http')) return url;

    const configuredApiUrl = process.env.REACT_APP_API_URL;
    if (configuredApiUrl) {
      return `${configuredApiUrl.replace('/api', '')}${url}`;
    }

    return url;
  }, []);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    speechRef.current = null;
    setSpeechSpeaking(false);
    setCurrentSpeechKey(null);

    setAudioState({
      playing: false,
      loading: false,
      currentUrl: null,
    });
  }, []);

  const playAudio = useCallback(async (url) => {
    if (!url) return false;

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    const audio = new Audio(resolveAudioUrl(url));
    audioRef.current = audio;

    setAudioState({
      playing: false,
      loading: true,
      currentUrl: url,
    });

    audio.oncanplaythrough = () => {
      setAudioState((prev) => ({ ...prev, loading: false }));
    };
    audio.onplay = () => {
      setAudioState({
        playing: true,
        loading: false,
        currentUrl: url,
      });
    };
    audio.onpause = () => {
      setAudioState((prev) => ({ ...prev, playing: false }));
    };
    audio.onended = () => {
      setAudioState({
        playing: false,
        loading: false,
        currentUrl: null,
      });
      audioRef.current = null;
    };
    audio.onerror = () => {
      setAudioState({
        playing: false,
        loading: false,
        currentUrl: null,
      });
      audioRef.current = null;
    };

    try {
      await audio.play();
      return true;
    } catch {
      setAudioState({
        playing: false,
        loading: false,
        currentUrl: null,
      });
      audioRef.current = null;
      return false;
    }
  }, [resolveAudioUrl]);

  const speakTextLocally = useCallback((text, speechKey = null) => {
    if (typeof window === 'undefined' || !window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      return false;
    }

    window.speechSynthesis.cancel();
    setSpeechSpeaking(true);
    setCurrentSpeechKey(speechKey);
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.volume = 1;

    const preferredVoiceId = (user?.preferences?.voiceId || 'nova').trim();
    const selectedVoice = resolveBrowserVoice(
      browserVoices.length > 0 ? browserVoices : (window.speechSynthesis.getVoices?.() || []),
      preferredVoiceId
    );

    if (selectedVoice) {
      utterance.voice = selectedVoice;
      utterance.lang = selectedVoice.lang || 'en-US';
    }

    speechRef.current = utterance;

    utterance.onend = () => {
      if (speechRef.current === utterance) {
        speechRef.current = null;
      }
      setSpeechSpeaking(false);
      setCurrentSpeechKey(null);
    };
    utterance.onerror = () => {
      if (speechRef.current === utterance) {
        speechRef.current = null;
      }
      setSpeechSpeaking(false);
      setCurrentSpeechKey(null);
    };

    window.speechSynthesis.speak(utterance);
    return true;
  }, [browserVoices, user?.preferences?.voiceId]);

  const toggleAudio = useCallback(async (url, fallbackText = '', speechKey = null) => {
    const sameAudio = !!url && audioState.playing && audioState.currentUrl === url;
    const sameSpeech = !!speechKey && speechSpeaking && currentSpeechKey === speechKey;

    if (sameAudio || sameSpeech) {
      stopAudio();
      return;
    }

    if (url) {
      const played = await playAudio(url);
      if (!played && fallbackText) {
        speakTextLocally(fallbackText, speechKey);
      }
      return;
    }

    if (fallbackText) {
      speakTextLocally(fallbackText, speechKey);
    }
  }, [audioState.currentUrl, audioState.playing, currentSpeechKey, playAudio, speakTextLocally, speechSpeaking, stopAudio]);

  const attachAudioToMessage = useCallback((messageId, audioUrl) => {
    setMessages((prev) => prev.map((message) =>
      message._id === messageId ? { ...message, audioUrl } : message
    ));
  }, []);

  const autoSpeakReply = useCallback(async (messageId, content, existingAudioUrl = null) => {
    if (user?.preferences?.autoSpeak === false) return;

    let audioUrl = existingAudioUrl;

    if (!audioUrl) {
      try {
      const { data } = await voiceAPI.synthesize({
          text: content,
          voiceId: user?.preferences?.voiceId,
        });
        audioUrl = data.audioUrl;
        if (messageId && audioUrl) {
          attachAudioToMessage(messageId, audioUrl);
        }
      } catch (err) {
        speakTextLocally(content, messageId);
        return;
      }
    }

    if (audioUrl) {
      const played = await playAudio(audioUrl);
      if (!played) {
        speakTextLocally(content, messageId);
      }
      return;
    }

    speakTextLocally(content, messageId);
  }, [attachAudioToMessage, playAudio, speakTextLocally, user?.preferences?.autoSpeak, user?.preferences?.voiceId]);

  // ── Load conversation list ─────────────────────────────────────────────
  const loadConversations = useCallback(async () => {
    try {
      const { data } = await chatAPI.getConversations();
      setConversations(data.conversations);
      return data.conversations;
    } catch (err) {
      setError(getErrorMessage(err));
      setConversations([]);
      return [];
    }
  }, []);

  // ── Open a conversation ────────────────────────────────────────────────
  const openConversation = useCallback(async (id) => {
    try {
      const { data } = await chatAPI.getConversation(id);
      setActiveConversation(data.conversation);
      setMessages(data.conversation.messages);
      return data.conversation;
    } catch (err) {
      setError(getErrorMessage(err));
      setActiveConversation(null);
      setMessages([]);
      return null;
    }
  }, []);

  // ── Start fresh ────────────────────────────────────────────────────────
  const newConversation = useCallback(() => {
    setActiveConversation(null);
    setMessages([]);
    setCurrentEmotion(null);
    setError(null);
  }, []);

  // ── Add optimistic user message ────────────────────────────────────────
  const addOptimisticMessage = (content, inputType = 'text') => {
    const msg = {
      _id: `optimistic_${Date.now()}`,
      role: 'user',
      content,
      inputType,
      createdAt: new Date().toISOString(),
      optimistic: true,
    };
    setMessages((prev) => [...prev, msg]);
    return msg;
  };

  // ── Send message (non-streaming) ───────────────────────────────────────
  const sendMessage = useCallback(async (content, inputType = 'text') => {
    if (!content?.trim() || sending) return;
    setSending(true);
    setError(null);
    addOptimisticMessage(content, inputType);

    try {
      const { data } = await chatAPI.sendMessage({
        content,
        inputType,
        conversationId: activeConversation?._id,
      });

      setCurrentEmotion(data.emotion);

      // Replace optimistic message + add assistant reply
      setMessages((prev) => {
        const withoutOptimistic = prev.filter((m) => !m.optimistic);
        return [...withoutOptimistic, data.userMessage, data.assistantMessage];
      });

      if (data.assistantMessage?.audioUrl) {
        void autoSpeakReply(data.assistantMessage._id, data.assistantMessage.content, data.assistantMessage.audioUrl);
      }

      // Update or create conversation
      if (!activeConversation) {
        setActiveConversation({ _id: data.conversationId });
        loadConversations();
      }

      return data;
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send message.');
      setMessages((prev) => prev.filter((m) => !m.optimistic));
      throw err;
    } finally {
      setSending(false);
    }
  }, [sending, activeConversation, autoSpeakReply, loadConversations]);

  // ── Stream message ─────────────────────────────────────────────────────
  const streamMessage = useCallback(async (content) => {
    if (!content?.trim() || streaming) return;
    setStreaming(true);
    setStreamingContent('');
    setError(null);
    abortRef.current = false;
    const optimisticId = `optimistic_${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        _id: optimisticId,
        role: 'user',
        content,
        inputType: 'text',
        createdAt: new Date().toISOString(),
        optimistic: true,
      },
    ]);

    try {
      let accumulated = '';
      let conversationIdFromStream = activeConversation?._id || null;

      await chatAPI.streamMessage(
        { content, conversationId: activeConversation?._id },
        (delta) => {
          if (abortRef.current) return;
          accumulated += delta;
          setStreamingContent(accumulated);
        },
        (meta) => {
          if (meta?.conversationId) {
            conversationIdFromStream = meta.conversationId;
            if (!activeConversation?._id) {
              setActiveConversation({ _id: meta.conversationId });
            }
          }
          if (meta?.emotion) {
            setCurrentEmotion(meta.emotion);
          }
        },
        () => {
          // Done
          const assistantId = `stream_${Date.now()}`;
          const assistantMsg = {
            _id: assistantId,
            role: 'assistant',
            content: accumulated,
            createdAt: new Date().toISOString(),
          };
          setMessages((prev) => {
            const finalized = prev.map((m) =>
              m._id === optimisticId
                ? {
                    ...m,
                    _id: `user_${Date.now()}`,
                    optimistic: false,
                  }
                : m
            );
            return [...finalized, assistantMsg];
          });
          if (conversationIdFromStream && !activeConversation?._id) {
            loadConversations();
          }
          if (accumulated.trim()) {
            void autoSpeakReply(assistantId, accumulated);
          }
          setStreamingContent('');
          setStreaming(false);
        },
        (err) => {
          setError(err.message);
          setMessages((prev) => prev.filter((m) => m._id !== optimisticId));
          setStreamingContent('');
          setStreaming(false);
        }
      );
    } catch (err) {
      setError(err.message || 'Streaming failed.');
      setMessages((prev) => prev.filter((m) => !m.optimistic));
      setStreamingContent('');
      setStreaming(false);
    }
  }, [streaming, activeConversation, autoSpeakReply, loadConversations]);

  // ── Transcribe audio blob ──────────────────────────────────────────────
  const transcribeAudio = useCallback(async (blob) => {
    try {
      const { data } = await voiceAPI.transcribe(blob);
      return data.text;
    } catch (err) {
      setError(getErrorMessage(err));
      return null;
    }
  }, []);

  // ── Archive conversation ───────────────────────────────────────────────
  const archiveConversation = useCallback(async (id) => {
    try {
      await chatAPI.archiveConversation(id);
      setConversations((prev) => prev.filter((c) => c._id !== id));
      if (activeConversation?._id === id) newConversation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, [activeConversation, newConversation]);

  return (
    <ChatContext.Provider value={{
      conversations, activeConversation, messages,
      sending, streaming, streamingContent,
      currentEmotion, error, setError,
      loadConversations, openConversation, newConversation,
      sendMessage, streamMessage, transcribeAudio, archiveConversation,
      playAudio, stopAudio, toggleAudio,
      audioPlaying: audioState.playing,
      audioLoading: audioState.loading,
      currentAudioUrl: audioState.currentUrl,
      speechSpeaking,
      currentSpeechKey,
    }}>
      {children}
    </ChatContext.Provider>
  );
}

export const useChat = () => {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChat must be used within ChatProvider');
  return ctx;
};
