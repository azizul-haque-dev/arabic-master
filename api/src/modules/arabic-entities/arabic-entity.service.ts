import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import {
  assertEditable,
  defaultContentStatus,
  resolveStatusChange,
} from '../../common/utils/content-workflow.util.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../common/errors/app-error.js';
import { logger } from '../../common/http/logger.js';
import { paginated } from '../../common/http/response.js';
import { r2StorageService } from '../../common/storage/r2.service.js';
import { buildAudioDownloadFilename } from '../../common/utils/audio-filename.util.js';
import { normalizeArabicText } from '../../common/utils/normalize-arabic.util.js';
import { withTransaction } from '../../database/db.js';
import { ContentStatus, Role } from '../../database/drizzle/enums.js';
import type { RequestUser } from '../auth/auth.types.js';
import { ArabicEntityAudioRepository } from './arabic-entity-audio.repository.js';
import * as schema from '../../database/drizzle/schema.js';
import { ArabicEntityRepository } from './arabic-entity.repository.js';
import type { UploadedAudioFile } from '../../common/middleware/audio-upload.js';
import type {
  CreateArabicEntityInput,
  ListArabicEntityQuery,
  UpdateArabicEntityInput,
} from './arabic-entity.schemas.js';
import { RedisService } from '../../database/redis.service.js';
import { TtsService } from './tts.service.js';
import { enqueueMissingEntityAudio } from './entity-audio.queue.js';

export interface AudioResourceResponse {
  id: string;
  entityId: string;
  entityKey: string;
  variant: string;
  speaker: string | null;
  mimeType: string;
  fileSizeBytes: number;
  objectKey: string;
  playbackUrl: string;
  createdAt: Date;
  updatedAt: Date;
}

type ArabicEntity = NonNullable<
  Awaited<ReturnType<typeof ArabicEntityRepository.findById>>
>;

async function generateEntityAudio(
  entity: ArabicEntity,
  input: {
    variant: string;
    regenerate: boolean;
    skipIfAnyExists?: boolean;
    voiceRole?: 'A' | 'B';
  },
  createdById?: string,
): Promise<AudioResourceResponse | null> {
  const { variant } = input;
  if (input.skipIfAnyExists && entity.audioUrl) {
    return null;
  }

  const lockKey = `tts-lock:${entity.id}:${variant}`;
  const lockId = randomUUID();
  const acquired = await RedisService.client.set(
    lockKey,
    lockId,
    'EX',
    45,
    'NX',
  );
  if (acquired !== 'OK') {
    throw new ConflictError(
      'Audio generation is already in progress for this entity and variant.',
    );
  }

  try {
    if (
      input.skipIfAnyExists &&
      (await ArabicEntityAudioRepository.findAllByEntityId(entity.id)).length > 0
    ) {
      return null;
    }

    const existingAudio =
      await ArabicEntityAudioRepository.findByEntityIdAndVariant(
        entity.id,
        variant,
      );
    if (existingAudio && !input.regenerate) {
      if (input.skipIfAnyExists) return null;
      throw new ConflictError(
        'Audio already exists for this variant. Use re-generate to replace it.',
      );
    }

    const voiceId = input.voiceRole
      ? TtsService.resolveConversationVoiceId(input.voiceRole)
      : undefined;
    const generated = voiceId
      ? await TtsService.synthesizeArabic(entity.arabicText, voiceId)
      : await TtsService.synthesizeArabic(entity.arabicText);
    const newObjectKey = r2StorageService.generateObjectKey(
      entity.id,
      variant,
      generated.extension,
    );
    const downloadFileName = buildAudioDownloadFilename(
      entity.pronunciationEnglish,
      entity.id,
      variant,
      generated.extension,
    );

    const uploadResult = await r2StorageService.uploadAudio({
      key: newObjectKey,
      entityId: entity.id,
      variant,
      extension: generated.extension,
      body: generated.buffer,
      mimeType: generated.mimeType,
      sizeBytes: generated.fileSizeBytes,
      downloadFileName,
    });

    let savedRecord: typeof schema.arabicEntityAudio.$inferSelect;
    try {
      savedRecord = await withTransaction(async (tx) => {
        const record = await ArabicEntityAudioRepository.upsert(
          {
            entityId: entity.id,
            objectKey: newObjectKey,
            mimeType: generated.mimeType,
            fileSizeBytes: generated.fileSizeBytes,
            variant,
            speaker: input.voiceRole
              ? `Person ${input.voiceRole} (ElevenLabs)`
              : generated.speaker,
            createdById,
          },
          tx,
        );

        if (variant === 'DEFAULT') {
          await ArabicEntityAudioRepository.updateEntityAudioUrl(
            entity.id,
            uploadResult.playbackUrl,
            tx,
          );
        }
        return record;
      });
    } catch (dbErr: unknown) {
      logger.error(
        { err: dbErr, entityId: entity.id, objectKey: newObjectKey },
        'Database error after ElevenLabs R2 audio upload. Initiating cleanup.',
      );
      try {
        await r2StorageService.deleteObject(newObjectKey);
      } catch (cleanupErr: unknown) {
        logger.error(
          { err: cleanupErr, entityId: entity.id, objectKey: newObjectKey },
          'Failed to clean up orphaned generated R2 audio object.',
        );
      }
      throw dbErr;
    }

    if (existingAudio && existingAudio.objectKey !== newObjectKey) {
      try {
        await r2StorageService.deleteObject(existingAudio.objectKey);
      } catch (oldDeleteErr: unknown) {
        logger.warn(
          {
            err: oldDeleteErr,
            entityId: entity.id,
            oldObjectKey: existingAudio.objectKey,
          },
          'Failed to delete superseded generated audio object.',
        );
      }
    }

    logger.info(
      {
        entityId: entity.id,
        entityKey: entity.entityKey,
        variant,
        userId: createdById,
        regenerate: input.regenerate,
        fileSizeBytes: generated.fileSizeBytes,
      },
      'ElevenLabs pronunciation audio generated.',
    );

    return {
      id: savedRecord.id,
      entityId: entity.id,
      entityKey: entity.entityKey,
      variant: savedRecord.variant,
      speaker: savedRecord.speaker,
      mimeType: savedRecord.mimeType,
      fileSizeBytes: savedRecord.fileSizeBytes,
      objectKey: savedRecord.objectKey,
      playbackUrl: uploadResult.playbackUrl,
      createdAt: savedRecord.createdAt,
      updatedAt: savedRecord.updatedAt,
    };
  } finally {
    try {
      await RedisService.client.eval(
        'if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) else return 0 end',
        1,
        lockKey,
        lockId,
      );
    } catch (unlockErr: unknown) {
      logger.warn(
        { err: unlockErr, entityId: entity.id, variant },
        'Failed to release ElevenLabs generation lock.',
      );
    }
  }
}

export const ArabicEntityService = {
  /**
   * Resolves an ArabicEntity by either internal ID or entityKey (e.g. "AE-1024").
   */
  async resolveEntity(idOrKey: string) {
    let entity = await ArabicEntityRepository.findById(idOrKey);
    if (!entity) {
      entity = await ArabicEntityRepository.findByEntityKey(idOrKey);
    }
    if (!entity) {
      throw new NotFoundError('Arabic entity not found');
    }
    return entity;
  },

  async list(query: ListArabicEntityQuery) {
    const { items, total } = await ArabicEntityRepository.list(query);
    return paginated(items, query.page, query.limit, total);
  },

  async getById(idOrKey: string) {
    const entity = await ArabicEntityRepository.findDetailedById(idOrKey);
    if (!entity) {
      throw new NotFoundError('Arabic entity not found');
    }
    return entity;
  },

  async create(input: CreateArabicEntityInput, actor: RequestUser) {
    const normalizedText = normalizeArabicText(input.arabicText);
    const existing = await ArabicEntityRepository.findByNormalizedText(
      normalizedText,
    );
    if (existing) return existing;

    let entity: Awaited<ReturnType<typeof ArabicEntityRepository.create>>;
    try {
      entity = await ArabicEntityRepository.create({
        ...input,
        status:
          actor.role === Role.ADMIN
            ? input.status ?? defaultContentStatus(actor.role)
            : defaultContentStatus(actor.role),
        createdById: actor.userId,
      });
    } catch (error) {
      if (!(error instanceof ConflictError)) throw error;

      const raced = await ArabicEntityRepository.findByNormalizedText(
        normalizedText,
      );
      if (raced) return raced;
      throw error;
    }
    await enqueueMissingEntityAudio(entity.id);
    return entity;
  },

  async update(
    idOrKey: string,
    input: UpdateArabicEntityInput,
    user: RequestUser,
  ) {
    const entity = await this.resolveEntity(idOrKey);
    assertEditable(entity.status, user.role);

    return ArabicEntityRepository.update(entity.id, {
      ...input,
      status: input.status as ContentStatus | undefined,
    });
  },

  async updateStatus(
    idOrKey: string,
    targetStatus: ContentStatus,
    rejectionReason: string | undefined,
    user: RequestUser,
  ) {
    const entity = await this.resolveEntity(idOrKey);
    const change = resolveStatusChange({
      from: entity.status,
      to: targetStatus,
      role: user.role,
      rejectionReason,
    });

    return ArabicEntityRepository.update(entity.id, change);
  },

  async remove(idOrKey: string, user: RequestUser) {
    if (user.role !== Role.ADMIN) {
      throw new ForbiddenError('Only admins can delete Arabic entities');
    }
    const entity = await this.resolveEntity(idOrKey);
    return ArabicEntityRepository.delete(entity.id);
  },

  async generateAudio(
    idOrKey: string,
    input: { variant: string; regenerate: boolean },
    user: RequestUser,
  ): Promise<AudioResourceResponse> {
    const entity = await this.resolveEntity(idOrKey);
    assertEditable(entity.status, user.role);
    const variant = input.variant.toUpperCase() || 'DEFAULT';
    const voiceRole =
      variant === 'PERSON_A' ? 'A' : variant === 'PERSON_B' ? 'B' : undefined;

    const audio = await generateEntityAudio(
      entity,
      {
        ...input,
        variant,
        ...(voiceRole ? { voiceRole } : {}),
      },
      user.userId,
    );
    if (!audio) throw new Error('Expected generated audio resource.');
    return audio;
  },

  async generateDefaultAudioIfMissing(
    entityId: string,
  ): Promise<AudioResourceResponse | null> {
    const entity = await ArabicEntityRepository.findById(entityId);
    if (!entity) throw new NotFoundError('Arabic entity not found');
    return generateEntityAudio(
      entity,
      { variant: 'DEFAULT', regenerate: false, skipIfAnyExists: true },
      entity.createdById ?? undefined,
    );
  },

  async generateConversationAudioIfMissing(
    entityId: string,
    voiceRole: 'A' | 'B',
  ): Promise<AudioResourceResponse | null> {
    const entity = await ArabicEntityRepository.findById(entityId);
    if (!entity) throw new NotFoundError('Arabic entity not found');
    const variant = voiceRole === 'A' ? 'PERSON_A' : 'PERSON_B';
    return generateEntityAudio(
      entity,
      {
        variant,
        regenerate: false,
        skipIfAnyExists: true,
        voiceRole,
      },
      entity.createdById ?? undefined,
    );
  },

  /**
   * Uploads and associates an audio file with the specified Arabic entity.
   * Handles storage upload, database persistence, and rollback on failure.
   */
  async uploadAudio(
    idOrKey: string,
    uploadedAudio: UploadedAudioFile,
    user: RequestUser,
  ): Promise<AudioResourceResponse> {
    try {
      const entity = await this.resolveEntity(idOrKey);

      // Verify role-based permissions and workflow state (e.g. Content Manager only in DRAFT/REJECTED)
      assertEditable(entity.status, user.role);

      const variant = uploadedAudio.variant || 'DEFAULT';

      // Check for an existing audio record for this variant
      const existingAudio =
        await ArabicEntityAudioRepository.findByEntityIdAndVariant(
          entity.id,
          variant,
        );

      const newObjectKey = r2StorageService.generateObjectKey(
        entity.id,
        variant,
        uploadedAudio.extension,
      );
      const downloadFileName = buildAudioDownloadFilename(
        entity.pronunciationEnglish,
        entity.id,
        variant,
        uploadedAudio.extension,
      );

      // 1. Upload to Cloudflare R2
      const fileBuffer = await fs.promises.readFile(uploadedAudio.tempFilePath);

      const uploadResult = await r2StorageService.uploadAudio({
        key: newObjectKey,
        entityId: entity.id,
        variant,
        extension: uploadedAudio.extension,
        body: fileBuffer,
        mimeType: uploadedAudio.canonicalMime,
        sizeBytes: uploadedAudio.fileSizeBytes,
        downloadFileName,
      });

      // 2. Persist metadata in database with safe replacement
      let savedRecord: typeof schema.arabicEntityAudio.$inferSelect;

      try {
        savedRecord = await withTransaction(async (tx) => {
          const record = await ArabicEntityAudioRepository.upsert(
            {
              entityId: entity.id,
              objectKey: newObjectKey,
              mimeType: uploadedAudio.canonicalMime,
              fileSizeBytes: uploadedAudio.fileSizeBytes,
              variant,
              speaker: uploadedAudio.speaker,
              createdById: user.userId,
            },
            tx,
          );

          // If updating DEFAULT variant, synchronize arabicEntity.audioUrl for backward compatibility
          if (variant === 'DEFAULT') {
            await ArabicEntityAudioRepository.updateEntityAudioUrl(
              entity.id,
              uploadResult.playbackUrl,
              tx,
            );
          }

          return record;
        });
      } catch (dbErr: unknown) {
        // Database operation failed after successful R2 upload. Revert newly uploaded object from R2.
        logger.error(
          {
            err: dbErr,
            entityId: entity.id,
            objectKey: newObjectKey,
          },
          'Database error after R2 audio upload. Initiating storage rollback cleanup.',
        );

        try {
          await r2StorageService.deleteObject(newObjectKey);
        } catch (cleanupErr: unknown) {
          logger.error(
            {
              err: cleanupErr,
              entityId: entity.id,
              objectKey: newObjectKey,
            },
            'CRITICAL: Failed to clean up orphaned R2 audio object after database transaction failure.',
          );
        }

        throw dbErr;
      }

      // 3. After database commit succeeded, safely clean up old audio object if replacing
      if (existingAudio && existingAudio.objectKey !== newObjectKey) {
        try {
          await r2StorageService.deleteObject(existingAudio.objectKey);
        } catch (oldDeleteErr: unknown) {
          logger.warn(
            {
              err: oldDeleteErr,
              entityId: entity.id,
              oldObjectKey: existingAudio.objectKey,
            },
            'Failed to delete superseded audio object from Cloudflare R2.',
          );
        }
      }

      return {
        id: savedRecord.id,
        entityId: entity.id,
        entityKey: entity.entityKey,
        variant: savedRecord.variant,
        speaker: savedRecord.speaker,
        mimeType: savedRecord.mimeType,
        fileSizeBytes: savedRecord.fileSizeBytes,
        objectKey: savedRecord.objectKey,
        playbackUrl: uploadResult.playbackUrl,
        createdAt: savedRecord.createdAt,
        updatedAt: savedRecord.updatedAt,
      };
    } finally {
      await uploadedAudio.cleanup();
    }
  },

  /**
   * Retrieves audio metadata and a fresh playback URL for the given entity and variant.
   */
  async getAudio(
    idOrKey: string,
    variant: string = 'DEFAULT',
  ): Promise<AudioResourceResponse> {
    const entity = await this.resolveEntity(idOrKey);
    const audio = await ArabicEntityAudioRepository.findByEntityIdAndVariant(
      entity.id,
      variant,
    );

    if (!audio) {
      if (variant === 'DEFAULT' && entity.audioUrl) {
        return {
          id: `legacy-${entity.id}`,
          entityId: entity.id,
          entityKey: entity.entityKey,
          variant: 'DEFAULT',
          speaker: 'Original',
          mimeType: 'audio/mpeg',
          fileSizeBytes: 0,
          objectKey: `legacy/${entity.id}`,
          playbackUrl: entity.audioUrl,
          createdAt: entity.createdAt,
          updatedAt: entity.updatedAt,
        };
      }
      throw new NotFoundError(
        `Audio record for variant "${variant}" not found on this Arabic entity.`,
      );
    }

    const playbackUrl = await r2StorageService.getPlaybackUrl(audio.objectKey);

    return {
      id: audio.id,
      entityId: entity.id,
      entityKey: entity.entityKey,
      variant: audio.variant,
      speaker: audio.speaker,
      mimeType: audio.mimeType,
      fileSizeBytes: audio.fileSizeBytes,
      objectKey: audio.objectKey,
      playbackUrl,
      createdAt: audio.createdAt,
      updatedAt: audio.updatedAt,
    };
  },

  /**
   * Retrieves all audio variants for an Arabic entity.
   */
  async listAudios(idOrKey: string): Promise<AudioResourceResponse[]> {
    const entity = await this.resolveEntity(idOrKey);
    const audios = await ArabicEntityAudioRepository.findAllByEntityId(entity.id);

    if (audios.length === 0 && entity.audioUrl) {
      return [
        {
          id: `legacy-${entity.id}`,
          entityId: entity.id,
          entityKey: entity.entityKey,
          variant: 'DEFAULT',
          speaker: 'Original',
          mimeType: 'audio/mpeg',
          fileSizeBytes: 0,
          objectKey: `legacy/${entity.id}`,
          playbackUrl: entity.audioUrl,
          createdAt: entity.createdAt,
          updatedAt: entity.updatedAt,
        },
      ];
    }

    return Promise.all(
      audios.map(async (audio) => ({
        id: audio.id,
        entityId: entity.id,
        entityKey: entity.entityKey,
        variant: audio.variant,
        speaker: audio.speaker,
        mimeType: audio.mimeType,
        fileSizeBytes: audio.fileSizeBytes,
        objectKey: audio.objectKey,
        playbackUrl: await r2StorageService.getPlaybackUrl(audio.objectKey),
        createdAt: audio.createdAt,
        updatedAt: audio.updatedAt,
      })),
    );
  },

  /**
   * Deletes an audio variant for an Arabic entity.
   */
  async deleteAudio(
    idOrKey: string,
    variant: string = 'DEFAULT',
    user: RequestUser,
  ): Promise<void> {
    const entity = await this.resolveEntity(idOrKey);
    assertEditable(entity.status, user.role);

    const deleted = await withTransaction(async (tx) => {
      const record =
        await ArabicEntityAudioRepository.deleteByEntityIdAndVariant(
          entity.id,
          variant,
          tx,
        );

      if (record && variant === 'DEFAULT') {
        await ArabicEntityAudioRepository.updateEntityAudioUrl(
          entity.id,
          null,
          tx,
        );
      }

      return record;
    });

    if (!deleted) {
      throw new NotFoundError(
        `Audio record for variant "${variant}" not found on this Arabic entity.`,
      );
    }

    try {
      await r2StorageService.deleteObject(deleted.objectKey);
    } catch (err: unknown) {
      logger.warn(
        {
          err,
          entityId: entity.id,
          objectKey: deleted.objectKey,
        },
        'Audio record was deleted from database, but object deletion from R2 failed.',
      );
    }
  },
};

export type ArabicEntityService = typeof ArabicEntityService;
