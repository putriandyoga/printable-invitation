// Pure ES module: usable from Node and the browser.
const EN = {
  months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};
const ID = {
  months: ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"],
  days: ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"],
};

const ORD = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth", "twenty-first", "twenty-second", "twenty-third", "twenty-fourth", "twenty-fifth", "twenty-sixth", "twenty-seventh", "twenty-eighth", "twenty-ninth", "thirtieth", "thirty-first"];
const ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function wordsEn(n) {
  if (n < 20) return ONES[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "");
}
function yearWordsEn(y) {
  const rest = y - 2000;
  return "two thousand" + (rest > 0 ? " " + wordsEn(rest) : "");
}

const ID_ONES = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan"];
function wordsId(n) {
  if (n < 10) return ID_ONES[n];
  if (n === 10) return "sepuluh";
  if (n === 11) return "sebelas";
  if (n < 20) return ID_ONES[n - 10] + " belas";
  const t = ID_ONES[Math.floor(n / 10)] + " puluh";
  return t + (n % 10 ? " " + ID_ONES[n % 10] : "");
}
function yearWordsId(y) {
  const rest = y - 2000;
  return "dua ribu" + (rest > 0 ? " " + wordsId(rest) : "");
}

export function dateWords(iso, lang = "en") {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  const L = lang === "id" ? ID : EN;
  const dayName = L.days[dt.getUTCDay()];
  const month = L.months[mo - 1];
  let dayWords, yearWords, words;
  if (lang === "id") {
    dayWords = dayName + ", " + wordsId(d) + " " + month;
    yearWords = yearWordsId(y);
    words = dayWords + " " + yearWords;
  } else {
    dayWords = dayName + ", the " + ORD[d] + " of " + month;
    yearWords = yearWordsEn(y);
    words = dayWords + ", " + yearWords;
  }
  return {
    long: dayName + ", " + d + " " + month + " " + y,
    short: d + " " + month + " " + y,
    dots: String(d).padStart(2, "0") + "." + String(mo).padStart(2, "0") + "." + y,
    words,
    dayWords,
    yearWords,
    dayName,
    month,
    year: y,
    day: d,
  };
}
