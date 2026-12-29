CREATE TABLE `Rating` (
    `id` CHAR(36) NOT NULL,
    `reservationId` CHAR(36) NOT NULL,
    `evaluatorId` CHAR(36) COLLATE utf8mb4_bin NOT NULL,
    `recipientId` CHAR(36) COLLATE utf8mb4_bin NOT NULL,
    `score` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `Rating_reservationId_evaluatorId_key`(`reservationId`, `evaluatorId`),
    INDEX `Rating_recipientId_idx`(`recipientId`),
    CONSTRAINT `Rating_reservationId_fkey` FOREIGN KEY (`reservationId`) REFERENCES `Reservation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `Rating_evaluatorId_fkey` FOREIGN KEY (`evaluatorId`) REFERENCES `Account`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `Rating_recipientId_fkey` FOREIGN KEY (`recipientId`) REFERENCES `Account`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `Rating_score_check` CHECK (`score` BETWEEN 1 AND 5),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
