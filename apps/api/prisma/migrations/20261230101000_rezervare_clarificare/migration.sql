ALTER TABLE `Reservation` ADD COLUMN `handoverNoticeReadAt` DATETIME(3) NULL;

ALTER TABLE `Report` ADD COLUMN `reservationId` CHAR(36) COLLATE utf8mb4_unicode_ci NULL,
  MODIFY COLUMN `target` ENUM('LISTING','OWNER','CHAT_PEER','RESERVATION') NOT NULL,
  ADD INDEX `Report_reservationId_idx` (`reservationId`),
  ADD CONSTRAINT `Report_reservationId_fkey` FOREIGN KEY (`reservationId`) REFERENCES `Reservation` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
