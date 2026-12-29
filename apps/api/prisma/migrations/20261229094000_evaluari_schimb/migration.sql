ALTER TABLE `Rating`
    DROP FOREIGN KEY `Rating_reservationId_fkey`,
    MODIFY COLUMN `reservationId` CHAR(36) NULL,
    ADD COLUMN `exchangeId` CHAR(36) NULL,
    ADD UNIQUE INDEX `Rating_exchangeId_evaluatorId_recipientId_key`(`exchangeId`, `evaluatorId`, `recipientId`),
    ADD CONSTRAINT `Rating_reservation_source_fkey` FOREIGN KEY (`reservationId`) REFERENCES `Reservation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `Rating_exchangeId_fkey` FOREIGN KEY (`exchangeId`) REFERENCES `ExchangeProposal`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
