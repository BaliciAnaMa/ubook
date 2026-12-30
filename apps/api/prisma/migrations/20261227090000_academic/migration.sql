-- CreateTable
CREATE TABLE `AcademicFaculty` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(160) NOT NULL,

    UNIQUE INDEX `AcademicFaculty_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AcademicProgram` (
    `id` CHAR(36) NOT NULL,
    `facultyId` CHAR(36) NOT NULL,
    `code` VARCHAR(24) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `studyForm` VARCHAR(16) NOT NULL,
    `duration` INTEGER NOT NULL,

    UNIQUE INDEX `AcademicProgram_facultyId_code_studyForm_key`(`facultyId`, `code`, `studyForm`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CurriculumPlan` (
    `id` CHAR(36) NOT NULL,
    `programId` CHAR(36) NOT NULL,
    `cohort` INTEGER NOT NULL,
    `academicYear` CHAR(9) NOT NULL,
    `version` VARCHAR(48) NOT NULL,

    UNIQUE INDEX `CurriculumPlan_programId_cohort_academicYear_version_key`(`programId`, `cohort`, `academicYear`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Discipline` (
    `id` CHAR(36) NOT NULL,
    `key` VARCHAR(120) NOT NULL,
    `name` VARCHAR(180) NOT NULL,

    UNIQUE INDEX `Discipline_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CurriculumEntry` (
    `id` CHAR(36) NOT NULL,
    `planId` CHAR(36) NOT NULL,
    `disciplineId` CHAR(36) NOT NULL,
    `code` VARCHAR(80) NOT NULL,
    `year` INTEGER NOT NULL,
    `semester` INTEGER NOT NULL,
    `credits` INTEGER NULL,
    `source` VARCHAR(600) NOT NULL,
    `consultedAt` DATE NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,

    INDEX `CurriculumEntry_active_year_semester_idx`(`active`, `year`, `semester`),
    UNIQUE INDEX `CurriculumEntry_planId_code_year_semester_key`(`planId`, `code`, `year`, `semester`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CurriculumBibliography` (
    `id` CHAR(36) NOT NULL,
    `entryId` CHAR(36) NOT NULL,
    `fingerprint` CHAR(64) NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `author` VARCHAR(200) NULL,
    `edition` VARCHAR(100) NULL,
    `publicationYear` INTEGER NULL,
    `publisher` VARCHAR(180) NULL,
    `source` VARCHAR(600) NOT NULL,
    `category` VARCHAR(80) NULL,

    UNIQUE INDEX `CurriculumBibliography_entryId_fingerprint_key`(`entryId`, `fingerprint`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `AcademicProgram` ADD CONSTRAINT `AcademicProgram_facultyId_fkey` FOREIGN KEY (`facultyId`) REFERENCES `AcademicFaculty`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CurriculumPlan` ADD CONSTRAINT `CurriculumPlan_programId_fkey` FOREIGN KEY (`programId`) REFERENCES `AcademicProgram`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CurriculumEntry` ADD CONSTRAINT `CurriculumEntry_disciplineId_fkey` FOREIGN KEY (`disciplineId`) REFERENCES `Discipline`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CurriculumEntry` ADD CONSTRAINT `CurriculumEntry_planId_fkey` FOREIGN KEY (`planId`) REFERENCES `CurriculumPlan`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CurriculumBibliography` ADD CONSTRAINT `CurriculumBibliography_entryId_fkey` FOREIGN KEY (`entryId`) REFERENCES `CurriculumEntry`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
