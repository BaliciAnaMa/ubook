CREATE TABLE `ListingImage` (
    `id` CHAR(36) NOT NULL,
    `listingId` CHAR(36) NOT NULL,
    `key` VARCHAR(50) NOT NULL,
    `width` INTEGER NOT NULL,
    `height` INTEGER NOT NULL,
    `bytes` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `ListingImage_key_key`(`key`),
    INDEX `ListingImage_listingId_createdAt_idx`(`listingId`, `createdAt`),
    PRIMARY KEY (`id`),
    CONSTRAINT `ListingImage_listingId_fkey` FOREIGN KEY (`listingId`) REFERENCES `Listing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ImageStorageLock` (`id` INTEGER NOT NULL PRIMARY KEY)
    DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
INSERT INTO `ImageStorageLock` (`id`) VALUES (1);
