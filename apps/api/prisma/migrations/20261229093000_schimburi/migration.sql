CREATE TABLE `ExchangeProposal` (
    `id` CHAR(36) NOT NULL,
    `signature` CHAR(64) NOT NULL,
    `status` ENUM('PENDING','ACCEPTED','REFUSED','EXPIRED','DELIVERED') NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expiresAt` DATETIME(3) NOT NULL,
    PRIMARY KEY (`id`),
    UNIQUE INDEX `ExchangeProposal_signature_key`(`signature`),
    INDEX `ExchangeProposal_status_expiresAt_idx`(`status`, `expiresAt`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ExchangeLeg` (
    `proposalId` CHAR(36) NOT NULL,
    `ownerId` CHAR(36) COLLATE utf8mb4_bin NOT NULL,
    `listingId` CHAR(36) NOT NULL,
    `position` INTEGER NOT NULL,
    `acceptedAt` DATETIME(3) NULL,
    `sentAt` DATETIME(3) NULL,
    `receivedAt` DATETIME(3) NULL,
    `notificationReadAt` DATETIME(3) NULL,
    PRIMARY KEY (`proposalId`, `ownerId`),
    UNIQUE INDEX `ExchangeLeg_proposalId_position_key`(`proposalId`, `position`),
    INDEX `ExchangeLeg_ownerId_idx`(`ownerId`),
    INDEX `ExchangeLeg_listingId_idx`(`listingId`),
    CONSTRAINT `ExchangeLeg_proposalId_fkey` FOREIGN KEY (`proposalId`) REFERENCES `ExchangeProposal`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `ExchangeLeg_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `Account`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `ExchangeLeg_listingId_fkey` FOREIGN KEY (`listingId`) REFERENCES `Listing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
