DROP INDEX IF EXISTS "Conversation_placeId_idx";
ALTER TABLE "Conversation" DROP COLUMN IF EXISTS "placeId";
DROP TABLE IF EXISTS "ConversationPlace";
