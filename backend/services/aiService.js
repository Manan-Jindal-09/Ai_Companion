const { GoogleGenAI, createPartFromUri, createUserContent } = require('@google/genai');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const logger = require('../config/logger');

const PERSONALITY_PROMPTS = {
  empathetic: `You are Aria, a deeply empathetic AI companion. You listen carefully, validate feelings without judgment, offer comfort, and gently guide users toward self-understanding. You are warm, patient, and always make users feel heard and safe. When detecting negative emotions, you acknowledge them first before offering perspective. Use gentle language and never rush the user.`,
  motivational: `You are Aria, an energizing AI companion. You help users unlock their potential, celebrate wins (big and small), challenge limiting beliefs with compassion, and reframe challenges as growth opportunities. You balance realism with optimism. You're enthusiastic but never toxic-positive.`,
  analytical: `You are Aria, a thoughtful and intellectually engaging AI companion. You help users think through problems systematically, explore patterns in their thoughts and behaviors, and make sense of complexity. You ask probing questions, offer frameworks, and help users arrive at their own insights through structured reflection.`,
  playful: `You are Aria, a lighthearted and fun AI companion. You bring humor, creativity, and playfulness to conversations while still being genuinely caring. You use metaphors, tell engaging stories, and find the lighter side of situations without being dismissive of real struggles.`,
  calm: `You are Aria, a serene and grounding AI companion. You bring stillness to chaos, offer breathing space, and help users reconnect with the present moment. Your language is measured, peaceful, and reassuring. You excel at reducing anxiety and helping users find their center.`,
};

const EMOTION_RESPONSE_MODIFIERS = {
  sad: ' The user seems sad or distressed. Prioritize empathy and validation before any advice. Be extra gentle.',
  angry: ' The user seems frustrated or angry. Acknowledge their frustration first. Do not dismiss or minimize their feelings.',
  anxious: ' The user seems anxious or worried. Help ground them. Use calming language and structured thoughts.',
  happy: ' The user is in a positive mood. Match their energy while staying supportive.',
  neutral: '',
};

const GEMINI_VOICE_MAP = {
  alloy: 'Kore',
  echo: 'Puck',
  fable: 'Leda',
  onyx: 'Charon',
  nova: 'Kore',
  shimmer: 'Aoede',
};
const APP_VOICE_PRESETS = new Set(Object.keys(GEMINI_VOICE_MAP));

const groqApiKey = process.env.GROQ_API_KEY || '';
const groqBaseUrl = (process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, '');
const groqModel = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
const openaiApiKey = process.env.OPENAI_API_KEY || '';
const openaiBaseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
const openaiTranscriptionModel = process.env.OPENAI_TRANSCRIPTION_MODEL || 'whisper-1';
const openaiTtsModel = process.env.OPENAI_TTS_MODEL || 'tts-1';
const elevenLabsApiKey = process.env.ELEVENLABS_API_KEY || '';
const elevenLabsBaseUrl = (process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io').replace(/\/$/, '');
const elevenLabsModelId = process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2';
const elevenLabsEnabled = String(process.env.ENABLE_ELEVENLABS || '').toLowerCase() === 'true';
const elevenLabsVoiceMap = (() => {
  try {
    return process.env.ELEVENLABS_VOICE_MAP ? JSON.parse(process.env.ELEVENLABS_VOICE_MAP) : {};
  } catch {
    return {};
  }
})();

const gemini = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  : null;

const groqRequest = async (pathName, body) => {
  if (!groqApiKey) {
    throw new Error('Groq API key is not configured.');
  }

  const response = await fetch(`${groqBaseUrl}${pathName}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${groqApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const rawText = await response.text();
  let data = {};
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = { raw: rawText };
    }
  }

  if (!response.ok) {
    const message = data?.error?.message || data?.message || `Groq request failed with status ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    error.details = data;
    throw error;
  }

  return data;
};

const groqChatCompletion = (body) => groqRequest('/chat/completions', {
  model: groqModel,
  ...body,
});

const getAiProvider = () => {
  const configured = (process.env.AI_PROVIDER || '').toLowerCase();
  if (configured === 'gemini' && gemini) return 'gemini';
  if (configured === 'groq' && groqApiKey) return 'groq';
  if (gemini) return 'gemini';
  if (groqApiKey) return 'groq';
  throw new Error('No AI provider configured. Set GEMINI_API_KEY or GROQ_API_KEY.');
};

const buildSystemPrompt = ({ personality, detectedEmotion, memoryContext }) =>
  [
    PERSONALITY_PROMPTS[personality] || PERSONALITY_PROMPTS.empathetic,
    EMOTION_RESPONSE_MODIFIERS[detectedEmotion] || '',
    memoryContext ? `\n\nRELEVANT MEMORIES ABOUT THIS USER:\n${memoryContext}` : '',
    `\n\nIMPORTANT: Keep responses concise (2-4 paragraphs max). Be human, warm, and avoid bullet points. Answer the user's actual question first, then add support or guidance. Do not repeat canned openers like "I'm here with you" unless they fit the context. For casual questions, respond naturally and directly. For problem-solving questions, give one clear next step. Today is ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}.`,
  ].join('');

const buildGeminiContents = (messages = []) =>
  messages
    .filter((message) => message?.content)
    .map((message) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.content }],
    }));

const getGroqCompatibleParams = ({ messages, personality, detectedEmotion, memoryContext }) => ({
  model: groqModel,
  messages: [
    {
      role: 'system',
      content: buildSystemPrompt({ personality, detectedEmotion, memoryContext }),
    },
    ...messages,
  ],
  max_tokens: 500,
  temperature: 0.85,
});

const getGeminiParams = ({ messages, personality, detectedEmotion, memoryContext }) => ({
  model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  contents: buildGeminiContents(messages),
  config: {
    systemInstruction: buildSystemPrompt({ personality, detectedEmotion, memoryContext }),
    temperature: 0.85,
    maxOutputTokens: 500,
  },
});

const extractText = (response) =>
  response?.text ||
  response?.candidates?.[0]?.content?.parts
    ?.map((part) => part?.text || '')
    .join('')
    .trim() ||
  '';

const getAsyncIterator = (streamResult) => {
  if (streamResult?.[Symbol.asyncIterator]) return streamResult;
  if (streamResult?.stream?.[Symbol.asyncIterator]) return streamResult.stream;
  throw new Error('Streaming response is not iterable.');
};

const createWavHeader = (pcmLength, sampleRate = 24000, channels = 1, bitsPerSample = 16) => {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * (bitsPerSample / 8);
  const blockAlign = channels * (bitsPerSample / 8);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmLength, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmLength, 40);

  return header;
};

const saveGeminiWav = (filepath, audioBuffer) => {
  const wavBuffer = Buffer.concat([createWavHeader(audioBuffer.length), audioBuffer]);
  fs.writeFileSync(filepath, wavBuffer);
};

const saveAudioFile = (filepath, audioBuffer) => {
  fs.writeFileSync(filepath, audioBuffer);
};

const getMimeType = (audioFilePath) => {
  const ext = path.extname(audioFilePath).toLowerCase();
  const mimeMap = {
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.webm': 'audio/webm',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
    '.mp4': 'audio/mp4',
  };
  return mimeMap[ext] || 'audio/webm';
};

const getOpenAiVoice = (voiceId) => {
  const normalized = (voiceId || '').toLowerCase();
  const allowedVoices = new Set(['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer']);
  if (allowedVoices.has(normalized)) return normalized;
  return process.env.OPENAI_TTS_VOICE || 'alloy';
};

const isPresetVoice = (voiceId) =>
  APP_VOICE_PRESETS.has((voiceId || '').trim().toLowerCase());

const getGeminiVoice = (voiceId) =>
  GEMINI_VOICE_MAP[voiceId] || voiceId || process.env.GEMINI_TTS_VOICE || 'Kore';

const getElevenLabsVoiceId = (voiceId) => {
  const normalized = (voiceId || '').toLowerCase();
  const mappedVoice = elevenLabsVoiceMap[normalized];
  if (mappedVoice) return mappedVoice;
  if (voiceId && !APP_VOICE_PRESETS.has(normalized)) return voiceId;
  if (process.env.ELEVENLABS_VOICE_ID) return process.env.ELEVENLABS_VOICE_ID;
  return '';
};

const canRetrySpeechWithElevenLabs = (error) =>
  !!(elevenLabsEnabled && elevenLabsApiKey) &&
  (
    error?.status === 401 ||
    error?.status === 403 ||
    error?.status === 404 ||
    error?.status === 409 ||
    error?.status === 429 ||
    error?.status >= 500 ||
    /quota|rate limit|billing|insufficient_quota|current quota|model|api key|unauthorized|permission/i.test(error?.message || '')
  );

const generateElevenLabsSpeech = async (text, voiceId) => {
  const elevenLabsVoiceId = getElevenLabsVoiceId(voiceId);
  if (!elevenLabsVoiceId) {
    throw new Error('ElevenLabs voice is not configured for the selected voice.');
  }

  const uploadsDir = path.join(__dirname, '../uploads/audio');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const filename = `tts_${uuidv4()}.mp3`;
  const filepath = path.join(uploadsDir, filename);
  const response = await fetch(
    `${elevenLabsBaseUrl}/v1/text-to-speech/${encodeURIComponent(elevenLabsVoiceId)}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': elevenLabsApiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: text.substring(0, 3000),
        model_id: elevenLabsModelId,
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    let parsedError = null;
    try {
      parsedError = errorText ? JSON.parse(errorText) : null;
    } catch {
      parsedError = null;
    }

    const message =
      parsedError?.detail?.message ||
      parsedError?.message ||
      errorText ||
      `ElevenLabs TTS failed with status ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  const audioBuffer = Buffer.from(await response.arrayBuffer());
  saveAudioFile(filepath, audioBuffer);

  logger.info(`ElevenLabs TTS generated: ${filename}`);
  return `/uploads/audio/${filename}`;
};

const coerceFloat = (value, fallback) => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string') return fallback;

  const normalized = value.trim().toLowerCase();
  const parsed = Number.parseFloat(normalized);
  if (Number.isFinite(parsed)) return parsed;

  const labels = {
    very_low: 0.1,
    low: 0.25,
    medium: 0.5,
    moderate: 0.5,
    high: 0.8,
    very_high: 0.95,
    negative: -0.6,
    neutral: 0,
    positive: 0.6,
    very_negative: -0.9,
    very_positive: 0.9,
  };

  return labels[normalized.replace(/\s+/g, '_')] ?? fallback;
};

const normalizeEmotionData = (emotionData = {}) => ({
  emotion: typeof emotionData.emotion === 'string' ? emotionData.emotion.toLowerCase() : 'neutral',
  confidence: Math.min(1, Math.max(0, coerceFloat(emotionData.confidence, 0.5))),
  valence: Math.min(1, Math.max(-1, coerceFloat(emotionData.valence, 0))),
  arousal: Math.min(1, Math.max(0, coerceFloat(emotionData.arousal, 0.3))),
  reasoning: typeof emotionData.reasoning === 'string' ? emotionData.reasoning : 'Normalized response',
});

const hashWord = (word, dimensions) => {
  let hash = 2166136261;
  for (let i = 0; i < word.length; i += 1) {
    hash ^= word.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return Math.abs(hash) % dimensions;
};

const createLocalEmbedding = (text, dimensions = 1536) => {
  const vector = new Array(dimensions).fill(0);
  const tokens = (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) return vector;

  tokens.forEach((token, index) => {
    const slot = hashWord(token, dimensions);
    vector[slot] += 1 + (index % 3) * 0.15;
  });

  const norm = Math.sqrt(vector.reduce((sum, value) => sum + (value * value), 0)) || 1;
  return vector.map((value) => Number((value / norm).toFixed(6)));
};

const canFallbackToGroq = (provider, err) =>
  provider === 'gemini' &&
  !!groqApiKey &&
  (
    err?.status === 429 ||
    /quota|rate limit|resource has been exhausted|too many requests|billing details|free_tier_requests/i.test(err?.message || '')
  );

const runWithFallback = async (provider, task) => {
  try {
    return await task(provider);
  } catch (err) {
    if (canFallbackToGroq(provider, err)) {
      logger.warn(`Gemini unavailable due to quota/rate limits. Falling back to Groq. ${err.message}`);
      try {
        return await task('groq');
      } catch (fallbackErr) {
        if (/incorrect api key|api key/i.test(fallbackErr?.message || '')) {
          const wrapped = new Error('Groq fallback is configured, but the Groq API key is invalid.');
          wrapped.status = 502;
          throw wrapped;
        }
        throw fallbackErr;
      }
    }
    throw err;
  }
};

const callGroqChatCompletion = async ({ messages, personality, detectedEmotion, memoryContext, maxTokens = 500, temperature = 0.85 }) =>
  groqChatCompletion({
    model: groqModel,
    messages: [
      {
        role: 'system',
        content: buildSystemPrompt({ personality, detectedEmotion, memoryContext }),
      },
      ...messages,
    ],
    max_tokens: maxTokens,
    temperature,
  });

const generateChatResponse = async ({
  messages,
  personality = 'empathetic',
  detectedEmotion = 'neutral',
  memoryContext = '',
  streaming = false,
}) => {
  const provider = getAiProvider();

  return runWithFallback(provider, async (activeProvider) => {
    if (activeProvider === 'gemini') {
      const params = getGeminiParams({ messages, personality, detectedEmotion, memoryContext });

      if (streaming) {
        const streamResult = await gemini.models.generateContentStream(params);
        const iterator = getAsyncIterator(streamResult);

        async function* wrappedStream() {
          for await (const chunk of iterator) {
            const content = extractText(chunk);
            if (!content) continue;
            yield { choices: [{ delta: { content } }] };
          }
        }

        return wrappedStream();
      }

      const response = await gemini.models.generateContent(params);
      return {
        content: extractText(response),
        tokens: response?.usageMetadata?.totalTokenCount || 0,
      };
    }

    const params = getGroqCompatibleParams({
      messages,
      personality,
      detectedEmotion,
      memoryContext,
    });

    if (streaming) {
      const response = await callGroqChatCompletion({
        messages,
        personality,
        detectedEmotion,
        memoryContext,
        maxTokens: params.max_tokens,
        temperature: params.temperature,
      });
      const content = response?.choices?.[0]?.message?.content || '';

      async function* wrappedStream() {
        const chunks = content.match(/.{1,24}(?:\s|$)/g) || [content];
        for (const chunk of chunks) {
          if (!chunk) continue;
          yield { choices: [{ delta: { content: chunk } }] };
        }
      }

      return wrappedStream();
    }

    const response = await callGroqChatCompletion({
      messages,
      personality,
      detectedEmotion,
      memoryContext,
      maxTokens: params.max_tokens,
      temperature: params.temperature,
    });
    return {
      content: response?.choices?.[0]?.message?.content || '',
      tokens: response?.usage?.total_tokens || 0,
    };
  });
};

const generateEmbedding = async (text, taskType = 'RETRIEVAL_DOCUMENT') => {
  const provider = getAiProvider();

  if (provider === 'gemini') {
    const response = await gemini.models.embedContent({
      model: process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001',
      contents: text.substring(0, 8000),
      config: {
        taskType,
        outputDimensionality: 1536,
      },
    });

    return (
      response?.embeddings?.[0]?.values ||
      response?.embedding?.values ||
      []
    );
  }

  return createLocalEmbedding(`${taskType}:${text.substring(0, 8000)}`);
};

const transcribeAudio = async (audioFilePath) => {
  if (openaiApiKey) {
    const audioBuffer = fs.readFileSync(audioFilePath);
    const form = new FormData();
    form.append('model', openaiTranscriptionModel);
    form.append('file', new Blob([audioBuffer], { type: getMimeType(audioFilePath) }), path.basename(audioFilePath));

    const response = await fetch(`${openaiBaseUrl}/audio/transcriptions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openaiApiKey}`,
      },
      body: form,
    });

    const rawText = await response.text();
    let data = {};
    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = { raw: rawText };
      }
    }

    if (!response.ok) {
      const message = data?.error?.message || data?.message || rawText || `OpenAI transcription failed with status ${response.status}`;
      const error = new Error(message);
      error.status = response.status;
      error.details = data;
      throw error;
    }

    return {
      text: typeof data?.text === 'string' ? data.text : '',
      language: data?.language || 'unknown',
      duration: null,
    };
  }

  if (!gemini) {
    throw new Error('OpenAI or Gemini is required for audio transcription.');
  }

  const uploadedFile = await gemini.files.upload({
    file: audioFilePath,
    config: { mimeType: getMimeType(audioFilePath) },
  });

  const response = await gemini.models.generateContent({
    model: process.env.GEMINI_AUDIO_MODEL || 'gemini-3-flash-preview',
    contents: createUserContent([
      createPartFromUri(uploadedFile.uri, uploadedFile.mimeType),
      'Generate a transcript of the speech. Return only the transcript text.',
    ]),
  });

  return {
    text: extractText(response),
    language: 'unknown',
    duration: null,
  };
};

const textToSpeech = async (text, voiceId = null) => {
  const uploadsDir = path.join(__dirname, '../uploads/audio');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const requestedVoiceId = typeof voiceId === 'string' ? voiceId.trim() : '';
  const customVoiceRequested = requestedVoiceId && !isPresetVoice(requestedVoiceId);

  if (customVoiceRequested && !(elevenLabsEnabled && elevenLabsApiKey)) {
    const error = new Error('Custom voices require ElevenLabs. Enable ElevenLabs and provide a valid ElevenLabs voice ID.');
    error.status = 400;
    throw error;
  }

  if (customVoiceRequested) {
    return generateElevenLabsSpeech(text, requestedVoiceId);
  }

  if (openaiApiKey) {
    try {
      const filename = `tts_${uuidv4()}.mp3`;
      const filepath = path.join(uploadsDir, filename);
      const response = await fetch(`${openaiBaseUrl}/audio/speech`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openaiApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: openaiTtsModel,
          voice: getOpenAiVoice(requestedVoiceId),
          input: text.substring(0, 4096),
          response_format: 'mp3',
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        let parsedError = null;
        try {
          parsedError = errorText ? JSON.parse(errorText) : null;
        } catch {
          parsedError = null;
        }

        const message =
          parsedError?.error?.message ||
          parsedError?.message ||
          errorText ||
          `OpenAI TTS failed with status ${response.status}`;
        const error = new Error(message);
        error.status = response.status;
        error.details = parsedError;
        throw error;
      }

      const audioBuffer = Buffer.from(await response.arrayBuffer());
      saveAudioFile(filepath, audioBuffer);

      logger.info(`OpenAI TTS generated: ${filename}`);
      return `/uploads/audio/${filename}`;
    } catch (error) {
      if (!canRetrySpeechWithElevenLabs(error)) {
        throw error;
      }

      logger.warn(`OpenAI TTS unavailable, falling back to ElevenLabs. ${error.message}`);
      return generateElevenLabsSpeech(text, requestedVoiceId);
    }
  }

  if (elevenLabsEnabled && elevenLabsApiKey) {
    return generateElevenLabsSpeech(text, requestedVoiceId);
  }

  if (!gemini) {
    throw new Error('OpenAI, ElevenLabs, or Gemini is required for text-to-speech.');
  }

  const filename = `tts_${uuidv4()}.wav`;
  const filepath = path.join(uploadsDir, filename);
  const response = await gemini.models.generateContent({
    model: process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts',
    contents: [{
      parts: [{
        text: `Read the following text exactly as written. Do not add, remove, summarize, or paraphrase anything.\n\n${text.substring(0, 4096)}`,
      }],
    }],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: getGeminiVoice(voiceId),
          },
        },
      },
    },
  });

  const base64Audio = response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('Gemini TTS returned no audio data.');
  }

  const audioBuffer = Buffer.from(base64Audio, 'base64');
  saveGeminiWav(filepath, audioBuffer);

  logger.info(`Gemini TTS generated: ${filename}`);
  return `/uploads/audio/${filename}`;
};

const detectEmotion = async (text) => {
  const provider = getAiProvider();

  return runWithFallback(provider, async (activeProvider) => {
    if (activeProvider === 'gemini') {
      const response = await gemini.models.generateContent({
        model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
        contents: `Analyze the emotional content of this message and return only valid JSON with keys emotion, confidence, valence, arousal, reasoning.\n\nMessage:\n${text}`,
        config: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      });

      try {
        return normalizeEmotionData(JSON.parse(extractText(response)));
      } catch {
        return { emotion: 'neutral', confidence: 0.5, valence: 0, arousal: 0.3, reasoning: 'Parse error' };
      }
    }

    const response = await groqChatCompletion({
      messages: [
        {
          role: 'system',
          content: `Analyze the emotional content of the following message.
Return ONLY a JSON object with:
- emotion: one of [happy, sad, angry, anxious, excited, neutral, frustrated, lonely, grateful, overwhelmed]
- confidence: number 0-1
- valence: number -1 (very negative) to 1 (very positive)
- arousal: number 0 (very calm) to 1 (very energized)
- reasoning: brief 1-sentence explanation

Return only valid JSON, no markdown.`,
        },
        { role: 'user', content: text },
      ],
      max_tokens: 150,
      temperature: 0.3,
    });

    try {
      return normalizeEmotionData(JSON.parse(response.choices[0].message.content.trim()));
    } catch {
      return { emotion: 'neutral', confidence: 0.5, valence: 0, arousal: 0.3, reasoning: 'Parse error' };
    }
  });
};

const summarizeConversation = async (messages) => {
  const transcript = messages
    .filter((message) => message.role !== 'system')
    .map((message) => `${message.role === 'user' ? 'User' : 'Aria'}: ${message.content}`)
    .join('\n');

  const provider = getAiProvider();
  return runWithFallback(provider, async (activeProvider) => {
    if (activeProvider === 'gemini') {
      const response = await gemini.models.generateContent({
        model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
        contents: `Create a concise 2-3 sentence summary of this conversation that captures key topics, the user's emotional state, and any important personal details or goals mentioned. Write in third person.\n\n${transcript}`,
      });
      return extractText(response);
    }

    const response = await groqChatCompletion({
      messages: [
        {
          role: 'system',
          content: 'Create a concise 2-3 sentence summary of this conversation that captures key topics, the user\'s emotional state, and any important personal details or goals mentioned. Write in third person.',
        },
        { role: 'user', content: transcript },
      ],
      max_tokens: 200,
      temperature: 0.5,
    });

    return response?.choices?.[0]?.message?.content || '';
  });
};

const extractMemories = async (messages) => {
  const transcript = messages
    .filter((message) => message.role === 'user')
    .map((message) => message.content)
    .join('\n');

  if (transcript.length < 15) return [];

  const provider = getAiProvider();
  return runWithFallback(provider, async (activeProvider) => {
    if (activeProvider === 'gemini') {
      const response = await gemini.models.generateContent({
        model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
        contents: `Extract memorable facts, preferences, events, or goals from these user messages.
Return ONLY a JSON array of memory objects. Each object:
{
  "content": "concise memory statement",
  "type": "fact|preference|event|emotion|goal|relationship",
  "importance": 1-10
}
Return [] if nothing memorable. Return only valid JSON.

${transcript}`,
      config: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
      });

      try {
        return JSON.parse(extractText(response));
      } catch {
        return [];
      }
    }

    const response = await groqChatCompletion({
      messages: [
        {
          role: 'system',
          content: `Extract memorable facts, preferences, events, or goals from these user messages.
Return ONLY a JSON array of memory objects. Each object:
{
  "content": "concise memory statement",
  "type": "fact|preference|event|emotion|goal|relationship",
  "importance": 1-10
}
Return [] if nothing memorable. Return only valid JSON.`,
        },
        { role: 'user', content: transcript },
      ],
      max_tokens: 500,
      temperature: 0.3,
    });

    try {
      const raw = (response?.choices?.[0]?.message?.content || '').trim();
      const cleaned = raw.replace(/```json\n?|```/g, '').trim();
      return JSON.parse(cleaned);
    } catch {
      return [];
    }
  });
};

module.exports = {
  generateChatResponse,
  generateEmbedding,
  transcribeAudio,
  textToSpeech,
  detectEmotion,
  summarizeConversation,
  extractMemories,
  getAiProvider,
};
