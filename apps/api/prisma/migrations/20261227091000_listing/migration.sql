CREATE TABLE `Listing` (
  `id` CHAR(36) NOT NULL,
  `ownerId` CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  `entryId` CHAR(36) NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `author` VARCHAR(140) NOT NULL,
  `edition` VARCHAR(100) NOT NULL,
  `description` TEXT NOT NULL,
  `condition` ENUM('NEW', 'GOOD', 'USED') NOT NULL,
  `kind` ENUM('SALE', 'EXCHANGE', 'FREE') NOT NULL,
  `priceCents` INTEGER NULL,
  `status` ENUM('ACTIVE', 'WITHDRAWN', 'HIDDEN') NOT NULL DEFAULT 'ACTIVE',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `Listing_status_createdAt_id_idx`(`status`, `createdAt`, `id`),
  INDEX `Listing_entryId_status_kind_idx`(`entryId`, `status`, `kind`),
  INDEX `Listing_ownerId_createdAt_id_idx`(`ownerId`, `createdAt`, `id`),
  CONSTRAINT `Listing_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `Account`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Listing_entryId_fkey` FOREIGN KEY (`entryId`) REFERENCES `CurriculumEntry`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Listing_price_check` CHECK ((`kind` = 'SALE' AND `priceCents` IS NOT NULL AND `priceCents` BETWEEN 1 AND 100000000) OR (`kind` IN ('EXCHANGE','FREE') AND `priceCents` IS NULL)),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `AdministrativeAction` ADD COLUMN `listingId` CHAR(36) COLLATE utf8mb4_unicode_ci NULL,
  ADD INDEX `AdministrativeAction_listingId_idx`(`listingId`),
  ADD CONSTRAINT `AdministrativeAction_listingId_fkey` FOREIGN KEY (`listingId`) REFERENCES `Listing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
