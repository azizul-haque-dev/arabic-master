import type { Request, Response } from 'express';
import { ok } from '../../common/http/response.js';
import { bodyOf, paramsOf, queryOf } from '../../common/middleware/validate.js';
import type { IdParam, UpdateStatusInput } from '../../common/schemas.js';
import type {
  CreateConversationInput,
  ListConversationQuery,
  ReplaceTurnsInput,
  UpdateConversationInput,
  ImportConversationInput,
  ConversationCatalogItemInput,
  ConversationCatalogListQuery,
} from './conversation.schemas.js';
import { ConversationService } from './conversation.service.js';

const id = (req: Request) => paramsOf<IdParam>(req).id;

export const ConversationController = {
  list: async (req: Request, res: Response) =>
    ok(res, await ConversationService.list(queryOf<ListConversationQuery>(req))),
  getOne: async (req: Request, res: Response) =>
    ok(res, await ConversationService.getById(id(req))),
  create: async (req: Request, res: Response) =>
    ok(
      res,
      await ConversationService.create(
        bodyOf<CreateConversationInput>(req),
        req.auth!,
      ),
      201,
    ),
  update: async (req: Request, res: Response) =>
    ok(
      res,
      await ConversationService.update(
        id(req),
        bodyOf<UpdateConversationInput>(req),
        req.auth!,
      ),
    ),
  replaceTurns: async (req: Request, res: Response) =>
    ok(
      res,
      await ConversationService.replaceTurns(
        id(req),
        bodyOf<ReplaceTurnsInput>(req),
        req.auth!,
      ),
    ),
  importDialogue: async (req: Request, res: Response) =>
    ok(
      res,
      await ConversationService.importDialogue(
        bodyOf<ImportConversationInput>(req),
        req.auth!,
      ),
      201,
    ),
  listTopics: async (req: Request, res: Response) =>
    ok(
      res,
      await ConversationService.listTopics(
        queryOf<ConversationCatalogListQuery>(req).search,
      ),
    ),
  createTopic: async (req: Request, res: Response) =>
    ok(
      res,
      await ConversationService.createTopic(
        bodyOf<ConversationCatalogItemInput>(req),
        req.auth!,
      ),
      201,
    ),
  updateTopic: async (req: Request, res: Response) =>
    ok(
      res,
      await ConversationService.updateTopic(
        id(req),
        bodyOf<ConversationCatalogItemInput>(req),
      ),
    ),
  removeTopic: async (req: Request, res: Response) =>
    ok(res, await ConversationService.removeTopic(id(req))),
  changeStatus: async (req: Request, res: Response) =>
    ok(
      res,
      await ConversationService.changeStatus(
        id(req),
        bodyOf<UpdateStatusInput>(req),
        req.auth!,
      ),
    ),
  remove: async (req: Request, res: Response) =>
    ok(res, await ConversationService.remove(id(req))),
};

export type ConversationController = typeof ConversationController;
