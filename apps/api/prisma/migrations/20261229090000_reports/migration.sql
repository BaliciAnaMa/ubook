CREATE TABLE `Report` (
  `id` CHAR(36) NOT NULL,
  `reporterId` CHAR(36) COLLATE utf8mb4_bin NOT NULL,
  `targetAccountId` CHAR(36) COLLATE utf8mb4_bin NULL,
  `listingId` CHAR(36) NOT NULL,
  `target` ENUM('LISTING', 'OWNER', 'CHAT_PEER') NOT NULL,
  `reason` VARCHAR(1000) NOT NULL,
  `evidenceText` TEXT NULL,
  `status` ENUM('OPEN', 'RESOLVED', 'DISMISSED') NOT NULL DEFAULT 'OPEN',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `closedAt` DATETIME(3) NULL,
  `resolution` VARCHAR(255) NULL,
  PRIMARY KEY (`id`),
  INDEX `Report_reporterId_listingId_status_target_idx`(`reporterId`, `listingId`, `status`, `target`),
  INDEX `Report_status_createdAt_id_idx`(`status`, `createdAt`, `id`),
  CONSTRAINT `Report_reporterId_fkey` FOREIGN KEY (`reporterId`) REFERENCES `Account`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Report_targetAccountId_fkey` FOREIGN KEY (`targetAccountId`) REFERENCES `Account`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Report_listingId_fkey` FOREIGN KEY (`listingId`) REFERENCES `Listing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `AdministrativeAction` ADD COLUMN `reportId` CHAR(36) COLLATE utf8mb4_unicode_ci NULL,
  ADD INDEX `AdministrativeAction_reportId_idx`(`reportId`),
  ADD CONSTRAINT `AdministrativeAction_reportId_fkey` FOREIGN KEY (`reportId`) REFERENCES `Report`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
