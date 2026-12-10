CREATE TABLE `PendingRegistration` (
    `email` VARCHAR(254) NOT NULL,
    `verificationHash` CHAR(64) NULL,
    `setupHash` CHAR(64) NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `PendingRegistration_verificationHash_key`(`verificationHash`),
    UNIQUE INDEX `PendingRegistration_setupHash_key`(`setupHash`),
    INDEX `PendingRegistration_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`email`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
