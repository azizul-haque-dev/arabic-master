import { Worker, type Job } from 'bullmq';
import {
  logger as defaultLogger,
  type Logger,
} from '../../common/http/logger.js';
import { bullConnection } from '../../config/redis.js';
import {
  ENTITY_AUDIO_JOB_ATTEMPTS,
  ENTITY_AUDIO_QUEUE_NAME,
  type EntityAudioJobData,
} from './entity-audio.queue.js';
import { ArabicEntityService } from './arabic-entity.service.js';

export const EntityAudioProcessor = {
  async process(
    job: Job<EntityAudioJobData>,
    dependencies: {
      generateAudio?: typeof ArabicEntityService.generateDefaultAudioIfMissing;
      generateConversationAudio?: typeof ArabicEntityService.generateConversationAudioIfMissing;
    } = {},
  ) {
    const generateAudio =
      dependencies.generateAudio ??
      ArabicEntityService.generateDefaultAudioIfMissing;
    const generateConversationAudio =
      dependencies.generateConversationAudio ??
      ArabicEntityService.generateConversationAudioIfMissing;
    if (job.data.voiceRole) {
      await generateConversationAudio(job.data.entityId, job.data.voiceRole);
    } else {
      await generateAudio(job.data.entityId);
    }
  },
};

export function createEntityAudioProcessor(dependencies?: {
  generateAudio?: typeof ArabicEntityService.generateDefaultAudioIfMissing;
  generateConversationAudio?: typeof ArabicEntityService.generateConversationAudioIfMissing;
}) {
  return (job: Job<EntityAudioJobData>) =>
    EntityAudioProcessor.process(job, dependencies);
}

export function logEntityAudioJobFailure(
  job: Job<EntityAudioJobData> | undefined,
  error: Error,
  logger: Logger = defaultLogger,
) {
  const maxAttempts = job?.opts.attempts ?? ENTITY_AUDIO_JOB_ATTEMPTS;
  if (!job || job.attemptsMade < maxAttempts) return;

  logger.error(
    {
      err: error,
      jobId: job.id,
      entityId: job.data.entityId,
      attemptsMade: job.attemptsMade,
      maxAttempts,
      retriesExhausted: true,
    },
    'Entity audio generation job exhausted retries',
  );
}

export function createEntityAudioWorker(
  handler?: (job: Job<EntityAudioJobData>) => Promise<unknown>,
  logger: Logger = defaultLogger,
) {
  const worker = new Worker(
    ENTITY_AUDIO_QUEUE_NAME,
    handler ?? createEntityAudioProcessor(),
    {
      connection: bullConnection(),
      concurrency: 2,
    },
  );

  worker.on('failed', (job, error) =>
    logEntityAudioJobFailure(job, error, logger),
  );
  return worker;
}
