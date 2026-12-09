// Pure ES module: the theme's default wording. A couple's own changes live in project.texts.
const TEXTS = {
  en: {
    // [time, title, note]
    schedule: [
      ["07.00", "Akad nikah", "The vows, before our families"],
      ["08.00", "Resepsi", "Welcome, and the first greetings"],
      ["09.30", "Photographs", "With family and friends"],
      ["10.30", "Lunch", "Dishes from home, shared"],
      ["12.00", "Doa penutup", "A closing prayer together"],
    ],
    // [course, dishes separated by ", "]
    menu: [
      ["To begin", "Soto Banjar with lontong"],
      ["Main course", "Nasi kuning, ayam masak habang"],
      ["Something sweet", "Bingka kentang, amparan tatak"],
      ["To drink", "Teh manis, es jeruk"],
    ],
    // [first line, second line]
    promises: [
      ["To choose each other,", "on easy days and on hard ones"],
      ["To turn toward each other,", "the way sunflowers find the sun"],
      ["To pray together,", "and for one another"],
      ["To listen first,", "and answer gently"],
      ["To keep laughing", "at the small things"],
      ["To build a home where", "both our families belong"],
    ],
    quote: ["Like a sunflower", "that always turns to the sun,", "may our hearts always", "turn to each other"],
    // love story timeline; the last line carries the wedding date
    loveStory: ["The first hello", "The first date", "The question", "Forever begins"],
    // street names on the venue card's map, up to 4: main road, its km, the lane, a landmark
    venueMap: [],
    "wishCards.signTitle": "Leave a little wish",
    "wishCards.signText": "Take a card, write us a wish and a blessing,",
    "wishCards.signText2": "then drop it in the box. Thank you!",
    "wishCards.questions": [
      "Who is more patient?",
      "Who says sorry first?",
      "Who is more caring?",
      "Who gives in more often?",
      "Who is better with money?",
      "Who gets up earlier?",
      "Who is the better cook?",
      "Who makes the other laugh more?",
      "Who loves to travel more?",
      "Who is tidier?",
      "Who is more punctual?",
      "Who will be the chef at home?",
      "Who works out more?",
      "Who likes spicy food more?",
      "Who is the better driver?",
      "Who likes watching films more?",
      "Who likes coffee more?",
      "Who is more thrifty?",
    ],
    // labels of the writing rows: from, address, wishes, marriage tips
    "wishCards.rows": ["From:", "Address:", "Wishes & blessings:", "Marriage tips:"],
    // who the tick boxes name
    "wishCards.who": ["{bride}", "{groom}", "Both"],
    "dateNight.title": "Jar of Wishes, Advice & Date Ideas",
    "dateNight.signLines": [
      "Write a wish and a blessing, then choose: a date idea or marriage advice.",
      "Fold the card and drop it in the jar, only we will read it.",
      "Every month after the wedding, we will open one card.",
    ],
    "dateNight.examples": [
      "Date idea examples: street-side meatball soup · a picnic in the park",
      "Advice examples: never go to sleep before making up · always say thank you",
    ],
    "dateNight.cardTitle": "For {bride} & {groom}",
    "dateNight.labelTitle": "Wishes & Advice",
    "dateNight.labelSub": "open one every month",
    // card rows: wishes, the two tick boxes, from, the note the couple fills in later
    "dateNight.rows": ["Wishes & blessings:", "Date idea", "Marriage advice", "From:", "opened: ___ / ___ / ______"],
  },
  id: {
    "wishCards.signTitle": "Leave a little wish",
    "wishCards.signText": "Ambil satu kartu, tulis ucapan & doa untuk kami,",
    "wishCards.signText2": "lalu masukkan ke dalam kotak. Terima kasih!",
    "wishCards.questions": [
      "Siapa yang lebih sabar?",
      "Siapa yang lebih dulu minta maaf?",
      "Siapa yang lebih perhatian?",
      "Siapa yang lebih sering mengalah?",
      "Siapa yang lebih pandai mengatur uang?",
      "Siapa yang lebih rajin bangun pagi?",
      "Siapa yang lebih pandai memasak?",
      "Siapa yang lebih sering bikin tertawa?",
      "Siapa yang lebih suka jalan-jalan?",
      "Siapa yang lebih rapi?",
      "Siapa yang lebih tepat waktu?",
      "Siapa yang akan jadi koki di rumah?",
      "Siapa yang lebih rajin olahraga?",
      "Siapa yang lebih suka makanan pedas?",
      "Siapa yang lebih pandai menyetir?",
      "Siapa yang lebih suka menonton film?",
      "Siapa yang lebih suka minum kopi?",
      "Siapa yang lebih hemat?",
    ],
    "wishCards.rows": ["Dari:", "Alamat:", "Ucapan & Doa:", "Tips pernikahan:"],
    "wishCards.who": ["{bride}", "{groom}", "Dua-duanya"],
    "dateNight.title": "Toples Ucapan, Nasihat & Ide Kencan",
    "dateNight.signLines": [
      "Tulis ucapan & doa, lalu pilih: ide kencan atau nasihat pernikahan.",
      "Lipat kartunya dan masukkan ke toples, hanya kami yang membacanya.",
      "Setiap bulan setelah menikah, kami akan membuka satu kartu.",
    ],
    "dateNight.examples": [
      "Contoh ide kencan: makan bakso di pinggir jalan · piknik di taman",
      "Contoh nasihat: jangan tidur sebelum baikan · selalu ucapkan terima kasih",
    ],
    "dateNight.cardTitle": "Untuk {bride} & {groom}",
    "dateNight.labelTitle": "Ucapan & Nasihat",
    "dateNight.labelSub": "buka satu setiap bulan",
    "dateNight.rows": ["Ucapan & Doa:", "Ide kencan", "Nasihat pernikahan", "Dari:", "dibuka: ___ / ___ / ______"],
  },
};

// Guest book (guest-book-*.html): the cover is English in both languages, as in the source pages.
const GUEST_COMMON = {
  "guestBook.title": "Guest Book",
  "guestBook.tagline": "Wishes & prayers for our happily ever after",
  "guestBook.thanks": "Thank you for being part of our special day",
  "guestBook.taglineSignin": "Please sign in & celebrate with us",
};
Object.assign(TEXTS.id, GUEST_COMMON, {
  "guestBook.insideThanks": "Terima kasih atas doa dan kehadiran Anda",
  "guestBook.cardTitle": "Ucapan & Doa",
  "guestBook.fromLabel": "Dari",
  "guestBook.originLabel": "Alamat",
  "guestBook.journalHint": "tulis nama & alamat, lalu ucapan & doa Anda",
  "guestBook.tableHeads": ["No", "Nama", "Alamat", "Tanda Tangan"],
  "guestBook.questions": TEXTS.id["wishCards.questions"],
  "guestBook.tipsLabel": "Tips pernikahan",
  "guestBook.who": ["{bride}", "{groom}", "Dua-duanya"],
});
Object.assign(TEXTS.en, GUEST_COMMON, {
  "guestBook.insideThanks": "Thank you for your prayers and for being with us",
  "guestBook.cardTitle": "Wishes & Blessings",
  "guestBook.fromLabel": "From",
  "guestBook.originLabel": "Address",
  "guestBook.journalHint": "write your name and address, then your wishes and blessings",
  "guestBook.tableHeads": ["No", "Name", "Address", "Signature"],
  "guestBook.questions": TEXTS.en["wishCards.questions"],
  "guestBook.tipsLabel": "Marriage tips",
  "guestBook.who": ["{bride}", "{groom}", "Both"],
});

// voting poster and welcome banner
Object.assign(TEXTS.id, {
  "votingPoster.title": "Siapa yang lebih\u2026?",
  "votingPoster.subtitle": "Tempel satu stiker di jawabanmu untuk setiap pertanyaan",
  // each line finishes the title (4 to 8 questions)
  "votingPoster.questions": ["sabar?", "dulu minta maaf?", "pandai memasak?", "sering bikin tertawa?", "tepat waktu?", "hemat?"],
  "votingPoster.columns": ["{bride}", "{groom}"],
  "banner.greeting": "Selamat Datang",
  "banner.families": "Para Tamu Undangan Pernikahan",
  // the relation line of the bride and of the groom, then how the parents are written
  "banner.relations": ["{relation} dari", "{relation} dari"],
  "banner.parents": ["Bapak {name}", "Ibu {name}", "dan"],
});
Object.assign(TEXTS.en, {
  "votingPoster.title": "Who is more\u2026?",
  "votingPoster.subtitle": "Stick one sticker on your answer for every question",
  "votingPoster.questions": ["patient?", "the first to say sorry?", "good at cooking?", "likely to make us laugh?", "punctual?", "thrifty?"],
  "votingPoster.columns": ["{bride}", "{groom}"],
  "banner.greeting": "Welcome",
  "banner.families": "Our Wedding Guests",
  "banner.relations": ["{relation} of", "{relation} of"],
  "banner.parents": ["Mr. {name}", "Mrs. {name}", "and"],
});

// invitation (aa-undangan-bigger.html, invitation-v1.html): the source wording in id; the front
// label "The wedding of" is English in both, as in the source. Religious lines print only when the
// project turns them on; the *Plain lines stand in for them otherwise.
Object.assign(TEXTS.id, {
  "invitation.weddingOf": "The wedding of",
  "invitation.amp": "&",
  "invitation.kepada": "Kepada Yth,",
  "invitation.addressee": "Bapak/Ibu/Saudara/i",
  "invitation.apology": "Mohon maaf apabila ada kesalahan dalam penulisan nama/gelar.",
  "invitation.bismillah": "Bismillahirrahmanirrahim",
  "invitation.salam": "Assalamualaikum Warrahmatullahi Wabarakatuh",
  "invitation.openingPlain": "Dengan penuh sukacita,",
  "invitation.message": "Dengan memohon rahmat dan ridho Allah SWT, kami mengharapkan kehadiran Bapak/Ibu/Saudara/i pada acara pernikahan putra putri kami.",
  "invitation.messagePlain": "Kami mengharapkan kehadiran Bapak/Ibu/Saudara/i pada acara pernikahan putra putri kami.",
  // the relation line, the father, the mother, the word joining them
  "invitation.parents": ["{relation} dari", "Bapak {name}", "Ibu {name}", "&"],
  "invitation.dengan": "dengan",
  "invitation.when": "Yang InsyaAllah dilaksanakan pada:",
  "invitation.whenPlain": "Yang akan dilaksanakan pada:",
  "invitation.akad": "Akad Nikah",
  "invitation.resepsi": "Resepsi",
  // an earlier event's time, the last event's time, an event with an end time
  "invitation.time": "{start}",
  "invitation.timeOpen": "{start} - Selesai",
  "invitation.timeRange": "{start} - {end}",
  "invitation.closing": "Merupakan kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir untuk memberikan doa restu kepada kedua mempelai.",
  "invitation.wassalam": "Wassalamualaikum Warrahmatullahi Wabarakatuh",
  "invitation.location": "Lokasi",
  "invitation.families": "Turut Mengundang Keluarga Besar",
  // the folded invitation's QR: caption, and the placeholder printed when there is no QR image (one line each)
  "invitation.qrCaption": "Scan untuk petunjuk arah",
  "invitation.qrPlaceholder": ["Insert", "location", "QR code", "here"],
});
Object.assign(TEXTS.en, {
  "invitation.weddingOf": "The wedding of",
  "invitation.amp": "&",
  "invitation.kepada": "Kindly addressed to,",
  "invitation.addressee": "Mr / Mrs / Ms",
  "invitation.apology": "We apologise for any mistake in the spelling of your name or title.",
  "invitation.bismillah": "Bismillahirrahmanirrahim",
  "invitation.salam": "Assalamualaikum Warrahmatullahi Wabarakatuh",
  "invitation.openingPlain": "With joyful hearts,",
  "invitation.message": "With the grace and blessing of Allah SWT, we request the honour of your presence at the wedding of our son and daughter.",
  "invitation.messagePlain": "We request the honour of your presence at the wedding of our son and daughter.",
  "invitation.parents": ["{relation} of", "Mr. {name}", "Mrs. {name}", "&"],
  "invitation.dengan": "and",
  "invitation.when": "Which, InsyaAllah, will take place on:",
  "invitation.whenPlain": "Which will take place on:",
  "invitation.akad": "Wedding vows",
  "invitation.resepsi": "Reception",
  "invitation.time": "{start}",
  "invitation.timeOpen": "{start} until finish",
  "invitation.timeRange": "{start} - {end}",
  "invitation.closing": "It would be an honour and a joy for us if you could join us and give your blessing to the bride and groom.",
  "invitation.wassalam": "Wassalamualaikum Warrahmatullahi Wabarakatuh",
  "invitation.location": "Location",
  "invitation.families": "Also inviting, our families",
  "invitation.qrCaption": "Scan for directions",
  "invitation.qrPlaceholder": ["Insert", "location", "QR code", "here"],
});

// photo-shoot keepsake props (keepsake-props.html): the source wording in id, English bits and all.
// Religious lines print only when the project turns them on (bismillah: the Arabic line; islamic:
// the verse, SAH! and Alhamdulillah); the *Plain lines stand in for them otherwise.
const PROPS_COMMON = {
  "props.weddingOf": "THE WEDDING OF",
  "props.longDate": "{dayDateEn}",
  "props.invite1": "Together with our families, we joyfully celebrate",
  "props.invite2": "the beginning of our forever",
  "props.saveTheDate": "Save the Date",
  "props.calendarMonth": "{MONTH_EN} {year}",
  "props.weekdays": ["S", "M", "T", "W", "T", "F", "S"],
  "props.roles": ["The Bride", "The Groom"],
  // the vows booklet cover: whose, then the title
  "props.vows": ["{name}’s", "Vows"],
  "props.quoteTitle": "Under the Same Sun",
  "props.quote": ["Like a sunflower", "that always turns to the sun,", "may our hearts always", "turn to each other."],
  "props.ribbonText": "A little love, a lifetime promise",
  "props.bismillah": "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
  "props.thanks": ["Thank", "you"],
  "props.sah": "SAH!",
  "props.sahPlain": "I DO!",
  "props.justMarried": ["Just", "Married"],
  "props.alhamdulillah": "Alhamdulillah",
  "props.alhamdulillahPlain": "Happily ever after",
};
Object.assign(TEXTS.id, PROPS_COMMON, {
  "props.times": ["AKAD", "RESEPSI"],
  "props.parents": ["{relation} dari", "Bapak {name}", "Ibu {name}", "&"],
  "props.akad": "Akad Nikah",
  "props.resepsi": "Resepsi",
  // an earlier event's time, the last event's time, an event with an end time
  "props.time": "{start}",
  "props.timeOpen": "{start} - Selesai",
  "props.timeRange": "{start} - {end}",
  "props.rsvp": ["Konfirmasi Kehadiran", "Hadir", "Berhalangan"],
  "props.rsvpFields": ["Nama:", "Jumlah tamu:"],
  "props.verse": [
    "Dan di antara tanda-tanda (kebesaran)-Nya ialah Dia menciptakan",
    "pasangan-pasangan untukmu dari jenismu sendiri, agar kamu",
    "cenderung dan merasa tenteram kepadanya, dan Dia menjadikan",
    "di antaramu rasa kasih dan sayang.",
  ],
  "props.verseRef": "QS. AR-RUM : 21",
  "props.versePlain": [
    "Cinta bukan hanya saling memandang,",
    "tetapi bersama memandang ke arah yang sama,",
    "berjalan berdampingan dalam suka dan duka,",
    "hari ini, esok, dan selamanya.",
  ],
  "props.verseRefPlain": "{BRIDE} & {GROOM}",
  "props.wife": "Istri",
  "props.husband": "Suami",
  "props.photoHint": "pilih foto di atas, atau tempel foto di sini",
});
Object.assign(TEXTS.en, PROPS_COMMON, {
  "props.longDate": "{dayDate}",
  "props.calendarMonth": "{MONTH} {year}",
  "props.times": ["VOWS", "RECEPTION"],
  "props.parents": ["{relation} of", "Mr. {name}", "Mrs. {name}", "&"],
  "props.akad": "Wedding Vows",
  "props.resepsi": "Reception",
  "props.time": "{start}",
  "props.timeOpen": "{start} until finish",
  "props.timeRange": "{start} - {end}",
  "props.rsvp": ["Kindly Reply", "Attending", "Unable to attend"],
  "props.rsvpFields": ["Name:", "Guests:"],
  "props.verse": [
    "And among His signs is that He created for you",
    "spouses from among yourselves, that you may",
    "find tranquillity in them, and He placed",
    "between you affection and mercy.",
  ],
  "props.verseRef": "QS. AR-RUM : 21",
  "props.versePlain": [
    "Love is not only looking at each other,",
    "but looking together in the same direction,",
    "walking side by side in joy and in sorrow,",
    "today, tomorrow and always.",
  ],
  "props.verseRefPlain": "{BRIDE} & {GROOM}",
  "props.wife": "Wife",
  "props.husband": "Husband",
  "props.photoHint": "choose a photo in the studio, or stick a photo here",
});

// gold keepsake props (keepsake-props-gold.html): the source wording in id is English, as the page's own.
// The dates come from dateWords: id keeps the page's English words, en uses the project's language.
const GOLD_COMMON = {
  "propsGold.together": "together with their families",
  "propsGold.and": "and",
  "propsGold.invite": "joyfully invite you to celebrate their marriage",
  "propsGold.times": "Akad at {akad}, reception from {resepsi}",
  "propsGold.timesResepsi": "Reception from {resepsi}",
  "propsGold.timesAkad": "Akad at {akad}",
  "propsGold.saveTheDate": "Save the date",
  "propsGold.weekdays": ["S", "M", "T", "W", "T", "F", "S"],
  "propsGold.roles": ["the bride", "the groom"],
  "propsGold.vows": ["{name}\u2019s", "Vows"],
  "propsGold.verseRef": "QS. Ar-Rum: 21",
  "propsGold.verseRefPlain": "{BRIDE} & {GROOM}",
};
Object.assign(TEXTS.id, GOLD_COMMON, {
  "propsGold.dateLine1": "{dayWordsEn}",
  "propsGold.dateLine2": "{yearWordsEn}",
  "propsGold.calendarMonth": "{monthEn} {year}",
  "propsGold.verse": [
    "Dan di antara tanda-tanda",
    "kebesaran-Nya ialah Dia menciptakan",
    "pasangan-pasangan untukmu",
    "dari jenismu sendiri, agar kamu",
    "merasa tenteram kepadanya, dan",
    "Dia menjadikan di antaramu",
    "rasa kasih dan sayang.",
  ],
  // religious off: neutral wording in the same seven-line slot
  "propsGold.versePlain": [
    "Cinta bukan hanya",
    "saling memandang,",
    "tetapi bersama memandang",
    "ke arah yang sama,",
    "berjalan berdampingan",
    "dalam suka dan duka,",
    "hari ini, esok, dan selamanya.",
  ],
});
Object.assign(TEXTS.en, GOLD_COMMON, {
  "propsGold.dateLine1": "{dayWords}",
  "propsGold.dateLine2": "{yearWords}",
  "propsGold.calendarMonth": "{month} {year}",
  "propsGold.verse": [
    "And among His signs",
    "is that He created for you",
    "spouses from among yourselves,",
    "that you may find",
    "tranquillity in them, and",
    "He placed between you",
    "affection and mercy.",
  ],
  "propsGold.versePlain": [
    "Love is not only",
    "looking at each other,",
    "but looking together",
    "in the same direction,",
    "walking side by side",
    "in joy and in sorrow,",
    "today, tomorrow and always.",
  ],
});

export default TEXTS;
