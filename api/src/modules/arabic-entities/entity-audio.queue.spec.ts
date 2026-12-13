import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AI_PROCESSING } from '../../config/constants.js';
import {
  enqueueMissingEntityAudio,
  enqueueMissingConversationAudio,
  ENTITY_AUDIO_JOB_ATTEMPTS,
  ENTITY_AUDIO_JOB_NAME,
  entityAudioQueue,
} from './entity-audio.queue.js';

describe('entity audio queue', () => {
  let queue: {
    add: ReturnType<typeof vi.fn>;
    getJob: ReturnType<typeof vi.fn>;
  };
  let audioRepository: {
    findByEntityIdAndVariant: ReturnType<typeof vi.fn>;
  };
  let entityRepository: { findById: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    queue = { add: vi.fn(), getJob: vi.fn().mockResolvedValue(undefined) };
    audioRepository = {
      findByEntityIdAndVariant: vi.fn().mockResolvedValue(null),
    };
    entityRepository = {
      findById: vi.fn().mockResolvedValue({ audioUrl: null }),
    };
  });

  const dependencies = () => ({
    queue: queue as never,
    audioRepository: audioRepository as never,
    entityRepository: entityRepository as never,
  });

  it('queues an entity when DEFAULT audio is missing', async () => {
    const queued = await enqueueMissingEntityAudio(
      'entity-1',
      dependencies(),
    );

    expect(queued).toBe(true);
    expect(queue.add).toHaveBeenCalledWith(
      ENTITY_AUDIO_JOB_NAME,
      { entityId: 'entity-1' },
      { jobId: 'entity-audio-entity-1-DEFAULT' },
    );
  });

  it('queues separate Person A and Person B variants', async () => {
    const queuedA = await enqueueMissingConversationAudio(
      'entity-1',
      'A',
      dependencies(),
    );
    const queuedB = await enqueueMissingConversationAudio(
      'entity-1',
      'B',
      dependencies(),
    );

    expect(queuedA).toBe(true);
    expect(queuedB).toBe(true);
    expect(queue.add).toHaveBeenNthCalledWith(
      1,
      ENTITY_AUDIO_JOB_NAME,
      { entityId: 'entity-1', voiceRole: 'A' },
      { jobId: 'entity-audio-entity-1-PERSON_A' },
    );
    expect(queue.add).toHaveBeenNthCalledWith(
      2,
      ENTITY_AUDIO_JOB_NAME,
      { entityId: 'entity-1', voiceRole: 'B' },
      { jobId: 'entity-audio-entity-1-PERSON_B' },
    );
  });

  it('skips entities with existing DEFAULT or legacy audio', async () => {
    audioRepository.findByEntityIdAndVariant.mockResolvedValueOnce({
      variant: 'DEFAULT',
    });
    const queuedRecord = await enqueueMissingEntityAudio(
      'entity-1',
      dependencies(),
    );
    entityRepository.findById.mockResolvedValueOnce({
      audioUrl: 'https://cdn.example.com/legacy.mp3',
    });
    const queuedLegacy = await enqueueMissingEntityAudio(
      'entity-2',
      dependencies(),
    );

    expect(queuedRecord).toBe(false);
    expect(queuedLegacy).toBe(false);
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('deduplicates jobs already waiting or active', async () => {
    queue.getJob.mockResolvedValue({
      getState: vi.fn().mockResolvedValue('active'),
      remove: vi.fn(),
    });

    const queued = await enqueueMissingEntityAudio(
      'entity-1',
      dependencies(),
    );

    expect(queued).toBe(false);
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('removes a terminal job before retrying it', async () => {
    const remove = vi.fn();
    queue.getJob.mockResolvedValue({
      getState: vi.fn().mockResolvedValue('failed'),
      remove,
    });

    const queued = await enqueueMissingEntityAudio(
      'entity-1',
      dependencies(),
    );

    expect(queued).toBe(true);
    expect(remove).toHaveBeenCalledOnce();
    expect(queue.add).toHaveBeenCalledOnce();
  });

  it('configures three exponential-backoff attempts', () => {
    expect(ENTITY_AUDIO_JOB_ATTEMPTS).toBe(3);
    expect(entityAudioQueue.opts.defaultJobOptions).toMatchObject({
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: AI_PROCESSING.QUEUE_RETRY_DELAY_MS,
      },
    });
  });
});
