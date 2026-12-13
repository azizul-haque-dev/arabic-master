import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js';
import { env } from '../../config/env.js';
import {
  BadRequestError,
  ServiceUnavailableError,
  UnsupportedMediaTypeError,
} from '../../common/errors/app-error.js';
import { detectAudioFormat } from '../../common/utils/audio-validator.util.js';

export interface GeneratedSpeech {
  buffer: Buffer;
  mimeType: 'audio/mpeg';
  extension: 'mp3';
  fileSizeBytes: number;
  speaker: string;
}

export const TtsService = {
  resolveConversationVoiceId(role: 'A' | 'B'): string {
    const roleVoiceId =
      role === 'A'
        ? env.ELEVENLABS_VOICE_ID_A
        : env.ELEVENLABS_VOICE_ID_B;
    return roleVoiceId?.trim() || env.ELEVENLABS_VOICE_ID;
  },

  async synthesizeArabic(
    text: string,
    voiceId: string = env.ELEVENLABS_VOICE_ID,
  ): Promise<GeneratedSpeech> {
    const normalizedText = text.trim();
    if (!normalizedText) {
      throw new BadRequestError('Arabic entity text is empty.');
    }
    if (normalizedText.length > 1000) {
      throw new BadRequestError('Arabic entity text exceeds 1000 characters.');
    }
    if (!env.ELEVENLABS_API_KEY) {
      throw new ServiceUnavailableError(
        'ElevenLabs is not configured on the server.',
      );
    }

    const elevenlabs = new ElevenLabsClient({
      apiKey: env.ELEVENLABS_API_KEY,
    });

    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const audioStream = await Promise.race([
        elevenlabs.textToSpeech.convert(voiceId, {
          text: normalizedText,
          modelId: env.ELEVENLABS_MODEL_ID,
          outputFormat: 'mp3_44100_128',
        }),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(
            () => reject(new ServiceUnavailableError('ElevenLabs request timed out.')),
            env.ELEVENLABS_TIMEOUT_MS,
          );
        }),
      ]);

      const chunks: Uint8Array[] = [];
      let fileSizeBytes = 0;
      for await (const chunk of audioStream) {
        const bytes =
          typeof chunk === 'string'
            ? Buffer.from(chunk)
            : Buffer.from(chunk);
        fileSizeBytes += bytes.length;
        if (fileSizeBytes > env.R2_MAX_AUDIO_SIZE_BYTES) {
          throw new ServiceUnavailableError(
            'Generated audio exceeds the permitted size limit.',
          );
        }
        chunks.push(bytes);
      }

      const buffer = Buffer.concat(chunks);
      if (!buffer.length || detectAudioFormat(buffer) !== 'mp3') {
        throw new UnsupportedMediaTypeError(
          'ElevenLabs returned invalid MP3 audio.',
        );
      }

      return {
        buffer,
        mimeType: 'audio/mpeg',
        extension: 'mp3',
        fileSizeBytes: buffer.length,
        speaker: 'ElevenLabs',
      };
    } catch (error) {
      if (error instanceof ServiceUnavailableError) throw error;
      if (error instanceof BadRequestError || error instanceof UnsupportedMediaTypeError) {
        throw error;
      }
      throw new ServiceUnavailableError(
        'Unable to generate pronunciation audio.',
      );
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  },
};
