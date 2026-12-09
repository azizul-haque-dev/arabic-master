import type { Job } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';
import type { Logger } from '../../common/http/logger.js';
import type { EntityAudioJobData } from './entity-audio.queue.js';
import {
  EntityAudioProcessor,
  logEntityAudioJobFailure,
} from './entity-audio.worker.js';

describe('EntityAudioProcessor', () => {
  it('generates DEFAULT audio for its entity', async () => {
    const generateAudio = vi.fn().mockResolvedValue(null);
    const job = {
      data: { entityId: 'entity-1' },
    } as Job<EntityAudioJobData>;

    await EntityAudioProcessor.process(job, { generateAudio });

    expect(generateAudio).toHaveBeenCalledWith('entity-1');
  });
});

describe('entity audio worker failure logging', () => {
  it('logs only after the final configured attempt', () => {
    const error = new Error('TTS unavailable');
    const logger = { error: vi.fn() } as unknown as Logger;
    const job = {
      id: 'entity-audio-entity-1-DEFAULT',
      data: { entityId: 'entity-1' },
      opts: { attempts: 3 },
      attemptsMade: 2,
    } as Job<EntityAudioJobData>;

    logEntityAudioJobFailure(job, error, logger);
    expect(logger.error).not.toHaveBeenCalled();

    job.attemptsMade = 3;
    logEntityAudioJobFailure(job, error, logger);
    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({
        entityId: 'entity-1',
        attemptsMade: 3,
        maxAttempts: 3,
        retriesExhausted: true,
      }),
      'Entity audio generation job exhausted retries',
    );
  });
});
