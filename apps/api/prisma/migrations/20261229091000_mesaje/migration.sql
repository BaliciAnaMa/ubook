CREATE TABLE `ChatConversation` (
    `id` CHAR(36) NOT NULL,
    `listingId` CHAR(36) NOT NULL,
    `ownerId` CHAR(36) COLLATE utf8mb4_bin NOT NULL,
    `studentId` CHAR(36) COLLATE utf8mb4_bin NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `lastMessageAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ChatConversation_listingId_studentId_key`(`listingId`, `studentId`),
    INDEX `ChatConversation_ownerId_lastMessageAt_id_idx`(`ownerId`, `lastMessageAt`, `id`),
    INDEX `ChatConversation_studentId_lastMessageAt_id_idx`(`studentId`, `lastMessageAt`, `id`),
    PRIMARY KEY (`id`),
    CONSTRAINT `ChatConversation_listingId_fkey` FOREIGN KEY (`listingId`) REFERENCES `Listing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `ChatConversation_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `Account`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `ChatConversation_studentId_fkey` FOREIGN KEY (`studentId`) REFERENCES `Account`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ChatMessage` (
    `id` CHAR(36) NOT NULL,
    `conversationId` CHAR(36) NOT NULL,
    `senderId` CHAR(36) COLLATE utf8mb4_bin NOT NULL,
    `recipientId` CHAR(36) COLLATE utf8mb4_bin NOT NULL,
    `text` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `readAt` DATETIME(3) NULL,

    INDEX `ChatMessage_conversationId_createdAt_id_idx`(`conversationId`, `createdAt`, `id`),
    INDEX `ChatMessage_senderId_createdAt_idx`(`senderId`, `createdAt`),
    INDEX `ChatMessage_recipientId_readAt_conversationId_idx`(`recipientId`, `readAt`, `conversationId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `ChatMessage_conversationId_fkey` FOREIGN KEY (`conversationId`) REFERENCES `ChatConversation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `ChatMessage_senderId_fkey` FOREIGN KEY (`senderId`) REFERENCES `Account`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT `ChatMessage_recipientId_fkey` FOREIGN KEY (`recipientId`) REFERENCES `Account`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
