CREATE TABLE IF NOT EXISTS "ConversationPlace" (
  "id" text PRIMARY KEY NOT NULL,
  "placeKey" text NOT NULL,
  "name" text NOT NULL,
  "createdById" text,
  "createdAt" timestamp DEFAULT now() NOT NULL,
  "updatedAt" timestamp DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "ConversationPlace_placeKey_key"
  ON "ConversationPlace" ("placeKey");
CREATE UNIQUE INDEX IF NOT EXISTS "ConversationPlace_name_key"
  ON "ConversationPlace" ("name");
CREATE INDEX IF NOT EXISTS "ConversationPlace_createdAt_idx"
  ON "ConversationPlace" ("createdAt");

CREATE TABLE IF NOT EXISTS "ConversationTopic" (
  "id" text PRIMARY KEY NOT NULL,
  "topicKey" text NOT NULL,
  "name" text NOT NULL,
  "createdById" text,
  "createdAt" timestamp DEFAULT now() NOT NULL,
  "updatedAt" timestamp DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "ConversationTopic_topicKey_key"
  ON "ConversationTopic" ("topicKey");
CREATE UNIQUE INDEX IF NOT EXISTS "ConversationTopic_name_key"
  ON "ConversationTopic" ("name");
CREATE INDEX IF NOT EXISTS "ConversationTopic_createdAt_idx"
  ON "ConversationTopic" ("createdAt");

ALTER TABLE "Conversation"
  ADD COLUMN IF NOT EXISTS "placeId" text,
  ADD COLUMN IF NOT EXISTS "topicId" text;

INSERT INTO "ConversationPlace" ("id", "placeKey", "name")
VALUES ('legacy-unclassified-place', 'PLC-4000', 'Unspecified')
ON CONFLICT ("name") DO NOTHING;

INSERT INTO "ConversationTopic" ("id", "topicKey", "name")
SELECT
  'legacy-topic-' || md5(BTRIM("topic")),
  'TOP-' || LPAD(SUBSTRING(md5(BTRIM("topic")) FROM 1 FOR 8), 8, '0'),
  BTRIM("topic")
FROM "Conversation"
WHERE NULLIF(BTRIM("topic"), '') IS NOT NULL
ON CONFLICT ("name") DO NOTHING;

UPDATE "Conversation" c
SET
  "placeId" = COALESCE(
    c."placeId",
    (SELECT "id" FROM "ConversationPlace" WHERE "name" = 'Unspecified')
  ),
  "topicId" = COALESCE(
    c."topicId",
    (SELECT "id" FROM "ConversationTopic" WHERE "name" = BTRIM(c."topic"))
  );

CREATE INDEX IF NOT EXISTS "Conversation_placeId_idx"
  ON "Conversation" ("placeId");
CREATE INDEX IF NOT EXISTS "Conversation_topicId_idx"
  ON "Conversation" ("topicId");
