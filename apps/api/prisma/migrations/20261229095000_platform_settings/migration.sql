CREATE TABLE `PlatformConfiguration` (
    `id` INTEGER NOT NULL,
    `reservationHours` INTEGER NOT NULL,
    `exchangeConfirmationHours` INTEGER NOT NULL,
    `exchangeMaxLength` INTEGER NOT NULL,
    PRIMARY KEY (`id`),
    CONSTRAINT `PlatformConfiguration_singleton_check` CHECK (`id` = 1),
    CONSTRAINT `PlatformConfiguration_reservation_hours_check` CHECK (`reservationHours` BETWEEN 1 AND 720),
    CONSTRAINT `PlatformConfiguration_exchange_hours_check` CHECK (`exchangeConfirmationHours` BETWEEN 1 AND 720),
    CONSTRAINT `PlatformConfiguration_exchange_length_check` CHECK (`exchangeMaxLength` IN (2, 3))
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
