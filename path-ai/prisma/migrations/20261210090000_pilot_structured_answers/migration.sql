-- AlterTable
ALTER TABLE "question_responses" ADD COLUMN     "bankItemId" TEXT,
ADD COLUMN     "choiceIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "note" TEXT;
