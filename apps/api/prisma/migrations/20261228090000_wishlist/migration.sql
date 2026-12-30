-- CreateTable
CREATE TABLE `WishlistItem` (
    `id` CHAR(36) NOT NULL,
    `ownerId` CHAR(36) COLLATE utf8mb4_bin NOT NULL,
    `entryId` CHAR(36) NOT NULL,
    `keyword` VARCHAR(120) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `WishlistItem_entryId_idx`(`entryId`),
    INDEX `WishlistItem_ownerId_createdAt_id_idx`(`ownerId`, `createdAt`, `id`),
    UNIQUE INDEX `WishlistItem_ownerId_entryId_keyword_key`(`ownerId`, `entryId`, `keyword`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MatchNotification` (
    `id` CHAR(36) NOT NULL,
    `ownerId` CHAR(36) COLLATE utf8mb4_bin NOT NULL,
    `listingId` CHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `readAt` DATETIME(3) NULL,

    INDEX `MatchNotification_ownerId_readAt_idx`(`ownerId`, `readAt`),
    INDEX `MatchNotification_ownerId_createdAt_id_idx`(`ownerId`, `createdAt`, `id`),
    UNIQUE INDEX `MatchNotification_ownerId_listingId_key`(`ownerId`, `listingId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `WishlistItem` ADD CONSTRAINT `WishlistItem_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `Account`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WishlistItem` ADD CONSTRAINT `WishlistItem_entryId_fkey` FOREIGN KEY (`entryId`) REFERENCES `CurriculumEntry`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MatchNotification` ADD CONSTRAINT `MatchNotification_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `Account`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MatchNotification` ADD CONSTRAINT `MatchNotification_listingId_fkey` FOREIGN KEY (`listingId`) REFERENCES `Listing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
