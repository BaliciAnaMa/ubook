ALTER TABLE `Listing` MODIFY `status` ENUM('ACTIVE', 'WITHDRAWN', 'HIDDEN', 'DELIVERED') NOT NULL DEFAULT 'ACTIVE';

CREATE TABLE `Reservation` (
    `id` CHAR(36) NOT NULL,
    `listingId` CHAR(36) NOT NULL,
    `borrowerId` CHAR(36) COLLATE utf8mb4_bin NOT NULL,
    `status` ENUM('ACTIVE', 'CANCELLED', 'DELIVERED') NOT NULL DEFAULT 'ACTIVE',
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `cancelledAt` DATETIME(3) NULL,
    `ownerConfirmedAt` DATETIME(3) NULL,
    `borrowerConfirmedAt` DATETIME(3) NULL,
    `deliveredAt` DATETIME(3) NULL,
    INDEX `Reservation_listingId_status_expiresAt_idx`(`listingId`, `status`, `expiresAt`),
    INDEX `Reservation_borrowerId_createdAt_idx`(`borrowerId`, `createdAt`),
    CONSTRAINT `Reservation_listingId_fkey` FOREIGN KEY (`listingId`) REFERENCES `Listing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `Reservation_borrowerId_fkey` FOREIGN KEY (`borrowerId`) REFERENCES `Account`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
