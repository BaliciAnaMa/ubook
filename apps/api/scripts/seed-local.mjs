import { createHash } from 'node:crypto';
import { mkdir, readFile, realpath } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import bcrypt from 'bcrypt';
import sharp from 'sharp';

const localHosts = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const base = new URL('../../../', import.meta.url);
const mediaDirectory = fileURLToPath(new URL('.ubook-media', base));
const hour = 3_600_000;
const accounts = [
  ['student-local@exemplu.test', 'STUDENT'],
  ['student-local-2@exemplu.test', 'STUDENT'],
  ['student-local-3@exemplu.test', 'STUDENT'],
  ['student-local-4@exemplu.test', 'STUDENT'],
  ['student-local-5@exemplu.test', 'STUDENT'],
  ['admin-local@exemplu.test', 'ADMINISTRATOR'],
];

export function assertSeedScope(config, environment) {
  if (environment !== 'development') {
    throw new Error('Datele sintetice pot fi încărcate doar cu NODE_ENV=development.');
  }
  const origin = new URL(config.appOrigin);
  if (!localHosts.has(config.databaseUrl.hostname) || config.databaseUrl.protocol !== 'mysql:' ||
      !/^\/ubook_(db|local|test|seed)(_[a-z0-9]+)?$/.test(config.databaseUrl.pathname) ||
      !localHosts.has(origin.hostname) || origin.protocol !== 'http:') {
    throw new Error('Seed-ul cere o bază MySQL locală UBook și o origine locală HTTP.');
  }
  if (config.domains.size !== 1 || !config.domains.has('exemplu.test') ||
      config.mail?.type !== 'mailpit' || !localHosts.has(config.mail.host)) {
    throw new Error('Seed-ul cere domeniul sintetic exemplu.test și Mailpit local.');
  }
}

export function seedId(key) {
  const bytes = createHash('sha256').update('ubook-sintetic-v1:' + key).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

const listings = [
  [1, 'Programare în C – fișe de laborator', 'SALE', 2500, 'GOOD'],
  [0, 'Ghid pentru algoritmi – fișe', 'EXCHANGE', null, 'GOOD'],
  [1, 'Structuri de date – cartonașe', 'EXCHANGE', null, 'NEW'],
  [0, 'Introducere în Python – caiet', 'EXCHANGE', null, 'USED'],
  [3, 'Fișe de recapitulare', 'FREE', null, 'GOOD'],
  [2, 'Depanare în C – notițe', 'EXCHANGE', null, 'GOOD'],
  [3, 'Programare practică – ghid', 'EXCHANGE', null, 'NEW'],
  [0, 'Exerciții cu șiruri și tablouri', 'SALE', 1800, 'GOOD'],
  [2, 'Caiet cu exerciții rezolvate', 'FREE', null, 'USED'],
  [4, 'Introducere în Git – ghid', 'SALE', 3500, 'NEW'],
  [4, 'Colecție de probleme simple', 'EXCHANGE', null, 'USED'],
  [1, 'Fișe pentru recapitularea sintaxei', 'SALE', 1200, 'GOOD'],
  [1, 'Programare modulară – caiet', 'SALE', 3000, 'GOOD', 'DELIVERED'],
  [2, 'Fișe de lucru pentru proiect', 'SALE', 4500, 'USED', 'HIDDEN'],
  [4, 'Mic ghid pentru lucrul în terminal', 'SALE', 1900, 'NEW'],
];

async function seedData(db, entryId, password) {
  const now = new Date();
  const recent = new Date(+now - hour);
  const later = new Date(+now + 24 * hour);
  const hash = await bcrypt.hash(password, 10);
  const accountRows = [];
  for (const [email, role] of accounts) {
    const current = await db.account.findUnique({ where: { email }, select: { passwordHash: true, role: true } });
    const passwordChanged = !current || !await bcrypt.compare(password, current.passwordHash);
    const user = await db.$transaction(async tx => {
      const account = await tx.account.upsert({
        where: { email },
        create: { email, role, verifiedAt: now, passwordHash: hash },
        update: { role, verifiedAt: now, suspendedAt: null, ...(passwordChanged ? { passwordHash: hash } : {}) },
        select: { id: true, email: true },
      });
      if (current && (passwordChanged || current.role !== role)) {
        await tx.session.deleteMany({ where: { accountId: account.id } });
      }
      return account;
    });
    accountRows.push(user);
  }

  const material = index => seedId('anunt/' + index);
  const student = index => accountRows[index].id;
  const cycles = [[1, 2], [3, 5, 6]];
  const reservations = [
    [0, 0, 'ACTIVE', later], [4, 0, 'CANCELLED', later], [8, 0, 'ACTIVE', recent],
    [12, 0, 'DELIVERED', later],
  ];
  const matching = [[0, 9], [1, 14]];
  for (const indices of cycles) {
    indices.forEach((index, position) => matching.push([listings[indices[(position + 1) % indices.length]][0], index]));
  }

  await db.$transaction(async tx => {
    // Identificatorii și cheile compuse păstrează datele deja folosite în demonstrații.
    for (const [index, [owner, title, kind, priceCents, condition, status = 'ACTIVE']] of listings.entries()) {
      await tx.listing.upsert({
        where: { id: material(index) }, update: {},
        create: { id: material(index), ownerId: student(owner), entryId, title: '[Exemplu local] ' + title, kind, priceCents,
          author: '', edition: '', category: ['BOOK', 'COURSE', 'LAB'][index % 3], condition, status, description: 'Material sintetic pentru testare locală. Acest anunț nu reprezintă o ofertă reală.',
        },
      });
    }
    for (const [owner, index] of matching) {
      const keyword = listings[index][1].toLowerCase().normalize('NFC');
      const ownerId = student(owner);
      await tx.wishlistItem.upsert({
        where: { ownerId_entryId_keyword: { ownerId, entryId, keyword } },
        create: { ownerId, entryId, keyword }, update: {},
      });
      const listingId = material(index);
      await tx.matchNotification.upsert({
        where: { ownerId_listingId: { ownerId, listingId } },
        create: { ownerId, listingId }, update: {},
      });
    }
    for (const [index, buyer, status, expiresAt] of reservations) {
      const id = seedId('rezervare/' + index);
      const timestamps = status === 'DELIVERED'
        ? { ownerConfirmedAt: recent, borrowerConfirmedAt: recent, deliveredAt: recent }
        : status === 'CANCELLED' ? { cancelledAt: recent } : {};
      await tx.reservation.upsert({
        where: { id }, update: {},
        create: { id, listingId: material(index), borrowerId: student(buyer), status, expiresAt, ...timestamps },
      });
    }
    for (const indices of cycles) {
      const edges = indices.map((index, position) => ({
        from: student(listings[index][0]), to: student(listings[indices[(position + 1) % indices.length]][0]), listingId: material(index),
      }));
      const first = edges.findIndex(edge => edge.from === edges.map(item => item.from).sort()[0]);
      const ordered = [...edges.slice(first), ...edges.slice(0, first)];
      const signature = createHash('sha256').update(JSON.stringify(ordered.map(edge => [edge.from, edge.to, edge.listingId]))).digest('hex');
      const agreed = indices.length === 3;
      await tx.exchangeProposal.upsert({
        where: { signature }, update: {},
        create: {
          signature, status: agreed ? 'ACCEPTED' : 'PENDING', expiresAt: later,
          legs: { createMany: { data: ordered.map((edge, position) => ({
            ownerId: edge.from, listingId: edge.listingId, position, acceptedAt: agreed ? recent : null,
          })) } },
        },
      });
    }
    for (const [index, buyer] of [[0, 0], [7, 2], [9, 0]]) {
      const ownerId = student(listings[index][0]);
      const studentId = student(buyer);
      const listingId = material(index);
      const chat = await tx.chatConversation.upsert({
        where: { listingId_studentId: { listingId, studentId } }, update: {},
        create: { listingId, studentId, ownerId, lastMessageAt: recent },
      });
      await tx.chatMessage.createMany({
        data: [
          { id: seedId('mesaj/' + index + '/1'), conversationId: chat.id, senderId: studentId, recipientId: ownerId,
            text: 'Exemplu local: Salut! Materialul este încă disponibil?', createdAt: new Date(+recent - 60_000), readAt: recent },
          { id: seedId('mesaj/' + index + '/2'), conversationId: chat.id, senderId: ownerId, recipientId: studentId,
            text: 'Exemplu local: Da, ne putem întâlni la bibliotecă în campus.', createdAt: recent },
        ],
        skipDuplicates: true,
      });
    }
    await tx.rating.createMany({
      data: [
        { reservationId: seedId('rezervare/12'), evaluatorId: student(0), recipientId: student(1), score: 5 },
        { reservationId: seedId('rezervare/12'), evaluatorId: student(1), recipientId: student(0), score: 4 },
      ],
      skipDuplicates: true,
    });
    await tx.report.createMany({
      data: [
        { id: seedId('raport/1'), reporterId: student(0), listingId: material(13), target: 'LISTING',
          reason: 'Exemplu local: descrierea nu clarifică starea materialului.' },
        { id: seedId('raport/2'), reporterId: student(2), listingId: material(7), target: 'OWNER', targetAccountId: student(0),
          reason: 'Exemplu local: sesizare pentru testarea panoului Administrator.', status: 'RESOLVED', closedAt: recent,
          resolution: 'Exemplu local: sesizare soluționată în demonstrație.' },
      ],
      skipDuplicates: true,
    });
  }, { timeout: 30_000 });

  return accountRows;
}

async function seedImages(db, images, owners) {
  const colors = ['#243e66', '#406a63', '#745073', '#765331', '#3d527c'];
  let added = 0;
  for (const [index, [owner]] of listings.entries()) {
    const id = seedId('anunt/' + index);
    const listing = await db.listing.findUnique({ where: { id }, select: { status: true, images: { select: { key: true } } } });
    if (listing?.status !== 'ACTIVE' || listing.images.length) continue;
    const color = colors[index % colors.length];
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">' +
      '<rect width="800" height="600" fill="#ebe6d9"/><circle cx="660" cy="150" r="130" fill="#dce5dc"/>' +
      '<path d="M220 155 H582 Q610 155 610 182 V450 H220 Q192 450 192 419 V185 Q192 155 220 155" fill="' + color + '"/>' +
      '<path d="M220 425 H610 V454 H220 Q196 454 196 439 Q196 425 220 425" fill="#faf6ec"/>' +
      '<path d="M244 183 V416 M267 287 H539 M267 315 H480" stroke="#ffffff" stroke-opacity=".42" stroke-width="6"/>' +
      '<text x="267" y="258" fill="white" font-family="sans-serif" font-size="25" letter-spacing="4">EXEMPLU LOCAL</text>' +
      '<text x="267" y="369" fill="white" font-family="sans-serif" font-size="24">Material ' + String(index + 1).padStart(2, '0') + '</text></svg>';
    const image = await sharp(Buffer.from(svg)).png().toBuffer();
    await images.add(id, owners[owner].email, image);
    added++;
  }
  return added;
}

async function run() {
  if (process.env.NODE_ENV !== 'development') throw new Error('Datele sintetice cer NODE_ENV=development.');
  const { loadConfig } = await import('../dist/config.js');
  const { isPasswordAllowed } = await import('../dist/security.js');
  const config = loadConfig();
  assertSeedScope(config, process.env.NODE_ENV);
  const password = process.env.UBOOK_SEED_PASSWORD;
  if (!password || !isPasswordAllowed(password)) {
    throw new Error('Introdu o parolă locală în UBOOK_SEED_PASSWORD, conform politicii de parole UBook.');
  }
  if (process.env.LISTING_IMAGE_DIR && resolve(process.env.LISTING_IMAGE_DIR) !== mediaDirectory) {
    throw new Error('Seed-ul salvează imaginile sintetice numai în directorul local .ubook-media.');
  }
  await mkdir(mediaDirectory, { recursive: true, mode: 0o700 });
  if (await realpath(mediaDirectory) !== mediaDirectory) {
    throw new Error('Directorul .ubook-media trebuie să fie un director local, fără redirecționare.');
  }
  process.env.LISTING_IMAGE_DIR = mediaDirectory;
  const { createPrisma } = await import('../dist/database.js');
  const { importCurriculum } = await import('../dist/academic.js');
  const { ListingImageStorage } = await import('../dist/listing-images.js');
  const archive = JSON.parse(await readFile(new URL('docs/academice/ism-arhiva-2023-2024.json', base), 'utf8'));
  const db = createPrisma(config.databaseUrl);
  try {
    await importCurriculum(db, archive);
    const [source] = archive.entries;
    const entry = await db.curriculumEntry.findFirstOrThrow({ where: {
      code: source.code, year: source.year, semester: source.semester, source: source.source, plan: {
        cohort: source.cohort, academicYear: source.academicYear, version: source.version, program: { code: source.programCode },
      },
    }, select: { id: true } });
    const users = await seedData(db, entry.id, password);
    const added = await seedImages(db, new ListingImageStorage({ client: db }), users);
    console.info('Set local pregătit: ' + users.length + ' conturi sintetice, ' + listings.length +
      ' anunțuri și ' + added + ' imagini noi. Disciplina provine din arhiva oficială ISM 2023–2024.');
  } finally {
    await db.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch(error => {
    if (error instanceof Error && /^(Datele|Seed-ul|Introdu|Directorul)/.test(error.message)) console.error(error.message);
    else console.error('Seed-ul local nu a reușit. Verifică build-ul, migrațiile și serviciile locale.');
    process.exitCode = 1;
  });
}
