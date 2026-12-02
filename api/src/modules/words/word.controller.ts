import type { Request, Response } from 'express';
import { ok } from '../../common/http/response.js';
import { bodyOf, paramsOf, queryOf } from '../../common/middleware/validate.js';
import type { IdParam, UpdateStatusInput } from '../../common/schemas.js';
import type {
  GenerateContentInput,
  GenerateWordListInput,
} from '../ai/generate-content.schema.js';
import type {
  CreateWordInput,
  ListWordQuery,
  RegenerateWordUsageInput,
  UpdateWordInput,
} from './word.schemas.js';
import { WordService } from './word.service.js';

const id = (req: Request) => paramsOf<IdParam>(req).id;

export const WordController = {
  list: async (req: Request, res: Response) =>
    ok(res, await WordService.list(queryOf<ListWordQuery>(req))),
  getOne: async (req: Request, res: Response) =>
    ok(res, await WordService.getById(id(req))),
  create: async (req: Request, res: Response) =>
    ok(
      res,
      await WordService.create(bodyOf<CreateWordInput>(req), req.auth!),
      201,
    ),
  generate: async (req: Request, res: Response) => {
    const { query } = bodyOf<GenerateContentInput>(req);
    ok(res, await WordService.generateWithAi(query, req.auth!), 202);
  },
  generateList: async (req: Request, res: Response) =>
    ok(
      res,
      await WordService.generateManyWithAi(
        bodyOf<GenerateWordListInput>(req).query,
        req.auth!,
      ),
      202,
    ),
  getAiJobStatus: async (req: Request, res: Response) =>
    ok(res, await WordService.getAiJobStatus(id(req))),
  regenerate: async (req: Request, res: Response) =>
    ok(res, await WordService.regenerateWithAi(id(req)), 202),
  regenerateUsageContext: async (req: Request, res: Response) =>
    ok(
      res,
      await WordService.regenerateUsageContext(
        id(req),
        bodyOf<RegenerateWordUsageInput>(req),
      ),
      202,
    ),
  regenerateBanglaPronunciation: async (req: Request, res: Response) =>
    ok(res, await WordService.regenerateBanglaPronunciation(id(req)), 202),
  changeStatus: async (req: Request, res: Response) =>
    ok(
      res,
      await WordService.changeStatus(
        id(req),
        bodyOf<UpdateStatusInput>(req),
        req.auth!,
      ),
    ),
  update: async (req: Request, res: Response) =>
    ok(res, await WordService.update(id(req), bodyOf<UpdateWordInput>(req))),
  remove: async (req: Request, res: Response) => {
    await WordService.remove(id(req));
    ok(res, null);
  },
};

export type WordController = typeof WordController;
