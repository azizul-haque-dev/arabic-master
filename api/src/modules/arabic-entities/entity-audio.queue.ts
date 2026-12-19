import { Queue } from 'bullmq';
import { AI_PROCESSING } from '../../config/constants.js';
import { bullConnection } from '../../config/redis.js';
import { ArabicEntityRepository } from './arabic-entity.repository.js';
import { ArabicEntityAudioRepository } from './arabic-entity-audio.repository.js';

export const ENTITY_AUDIO_QUEUE_NAME = 'entity-audio-generation';
export const ENTITY_AUDIO_JOB_NAME = 'generate-entity-audio';
export const ENTITY_AUDIO_JOB_ATTEMPTS = 3;

export interface EntityAudioJobData {
  entityId: string;
  voiceRole?: 'A' | 'B';
}

export const entityAudioQueue = new Queue(ENTITY_AUDIO_QUEUE_NAME, {
  connection: bullConnection(),
  defaultJobOptions: {
    attempts: ENTITY_AUDIO_JOB_ATTEMPTS,
    backoff: {
      type: 'exponential',
      delay: AI_PROCESSING.QUEUE_RETRY_DELAY_MS,
    },
  },
});

type EntityAudioQueueLike = Pick<Queue, 'add' | 'getJob'>;
type AudioRepositoryLike = Pick<
  typeof ArabicEntityAudioRepository,
  'findAllByEntityId'
>;
type EntityRepositoryLike = Pick<typeof ArabicEntityRepository, 'findById'>;

const activeStates = new Set([
  'active',
  'delayed',
  'paused',
  'prioritized',
  'waiting',
  'waiting-children',
]);

export async function enqueueMissingEntityAudio(
  entityId: string,
  dependencies: {
    queue?: EntityAudioQueueLike;
    audioRepository?: AudioRepositoryLike;
    entityRepository?: EntityRepositoryLike;
  } = {},
): Promise<boolean> {
  const queue = dependencies.queue ?? entityAudioQueue;
  const audioRepository =
    dependencies.audioRepository ?? ArabicEntityAudioRepository;
  const entityRepository =
    dependencies.entityRepository ?? ArabicEntityRepository;
  const [audios, entity] = await Promise.all([
    audioRepository.findAllByEntityId(entityId),
    entityRepository.findById(entityId),
  ]);
  if (audios.length > 0 || !entity || entity.audioUrl) return false;

  const jobId = `entity-audio-${entityId}-DEFAULT`;
  const existingJob = await queue.getJob(jobId);
  if (existingJob) {
    const state = await existingJob.getState();
    if (activeStates.has(state)) return false;
    await existingJob.remove();
  }

  await queue.add(ENTITY_AUDIO_JOB_NAME, { entityId }, { jobId });
  return true;
}

export async function enqueueMissingConversationAudio(
  entityId: string,
  voiceRole: 'A' | 'B',
  dependencies: {
    queue?: EntityAudioQueueLike;
    audioRepository?: AudioRepositoryLike;
    entityRepository?: EntityRepositoryLike;
  } = {},
): Promise<boolean> {
  const queue = dependencies.queue ?? entityAudioQueue;
  const audioRepository =
    dependencies.audioRepository ?? ArabicEntityAudioRepository;
  const entityRepository =
    dependencies.entityRepository ?? ArabicEntityRepository;
  const variant = voiceRole === 'A' ? 'PERSON_A' : 'PERSON_B';
  const [audios, entity] = await Promise.all([
    audioRepository.findAllByEntityId(entityId),
    entityRepository.findById(entityId),
  ]);
  if (audios.length > 0 || !entity || entity.audioUrl) return false;

  const jobId = `entity-audio-${entityId}-${variant}`;
  const existingJob = await queue.getJob(jobId);
  if (existingJob) {
    const state = await existingJob.getState();
    if (activeStates.has(state)) return false;
    await existingJob.remove();
  }

  await queue.add(
    ENTITY_AUDIO_JOB_NAME,
    { entityId, voiceRole },
    { jobId },
  );
  return true;
}
