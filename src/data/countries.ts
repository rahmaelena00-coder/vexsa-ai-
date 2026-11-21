export interface CountryDialCode {
  iso2: string;
  nameEn: string;
  nameAr: string;
  dialCode: string;
  flag: string;
  keywords?: string;
}

function iso2ToFlagEmoji(iso2: string): string {
  const code = iso2.trim().toUpperCase();
  if (code.length !== 2) return "🏳️";
  const first = 0x1f1e6 + (code.charCodeAt(0) - 65);
  const second = 0x1f1e6 + (code.charCodeAt(1) - 65);
  return String.fromCodePoint(first, second);
}

interface RawCountryTuple {
  0: string; // iso2
  1: string; // nameEn
  2: string; // nameAr
  3: string; // dialCode
  4?: string; // optional extra search keywords
}

const RAW_COUNTRIES: RawCountryTuple[] = [
  ["EG", "Egypt", "مصر", "+20"],
  ["SA", "Saudi Arabia", "السعودية", "+966", "ksa"],
  ["AE", "United Arab Emirates", "الإمارات", "+971", "uae dubai abu dhabi الامارات"],
  ["KW", "Kuwait", "الكويت", "+965"],
  ["QA", "Qatar", "قطر", "+974"],
  ["JO", "Jordan", "الأردن", "+962", "الاردن"],
  ["MA", "Morocco", "المغرب", "+212"],
  ["DZ", "Algeria", "الجزائر", "+213"],
  ["TN", "Tunisia", "تونس", "+216"],
  ["US", "United States", "الولايات المتحدة", "+1", "usa america امريكا"],
  ["GB", "United Kingdom", "المملكة المتحدة", "+44", "uk britain england بريطانيا انجلترا"],
  ["FR", "France", "فرنسا", "+33"],
  ["DE", "Germany", "ألمانيا", "+49", "المانيا"],
  ["TR", "Turkey", "تركيا", "+90", "turkiye"],
  ["IN", "India", "الهند", "+91"],
  ["PK", "Pakistan", "باكستان", "+92"],
  ["ID", "Indonesia", "إندونيسيا", "+62", "اندونيسيا"],
  ["AF", "Afghanistan", "أفغانستان", "+93"],
  ["AX", "Åland Islands", "جزر أولاند", "+358"],
  ["AL", "Albania", "ألبانيا", "+355"],
  ["AS", "American Samoa", "ساموا الأمريكية", "+1684"],
  ["AD", "Andorra", "أندورا", "+376"],
  ["AO", "Angola", "أنغولا", "+244"],
  ["AI", "Anguilla", "أنغيلا", "+1264"],
  ["AQ", "Antarctica", "أنتاركتيكا", "+672"],
  ["AG", "Antigua and Barbuda", "أنتيغوا وبربودا", "+1268"],
  ["AR", "Argentina", "الأرجنتين", "+54"],
  ["AM", "Armenia", "أرمينيا", "+374"],
  ["AW", "Aruba", "أروبا", "+297"],
  ["AU", "Australia", "أستراليا", "+61"],
  ["AT", "Austria", "النمسا", "+43"],
  ["AZ", "Azerbaijan", "أذربيجان", "+994"],
  ["BS", "Bahamas", "الباهاماس", "+1242"],
  ["BH", "Bahrain", "البحرين", "+973"],
  ["BD", "Bangladesh", "بنغلاديش", "+880"],
  ["BB", "Barbados", "باربادوس", "+1246"],
  ["BY", "Belarus", "بيلاروسيا", "+375"],
  ["BE", "Belgium", "بلجيكا", "+32"],
  ["BZ", "Belize", "بليز", "+501"],
  ["BJ", "Benin", "بنين", "+229"],
  ["BM", "Bermuda", "برمودا", "+1441"],
  ["BT", "Bhutan", "بوتان", "+975"],
  ["BO", "Bolivia", "بوليفيا", "+591"],
  ["BQ", "Bonaire, Sint Eustatius and Saba", "الجزر الكاريبية الهولندية", "+599"],
  ["BA", "Bosnia and Herzegovina", "البوسنة والهرسك", "+387"],
  ["BW", "Botswana", "بوتسوانا", "+267"],
  ["BR", "Brazil", "البرازيل", "+55"],
  ["IO", "British Indian Ocean Territory", "إقليم المحيط الهندي البريطاني", "+246"],
  ["VG", "British Virgin Islands", "جزر العذراء البريطانية", "+1284"],
  ["BN", "Brunei", "بروناي", "+673"],
  ["BG", "Bulgaria", "بلغاريا", "+359"],
  ["BF", "Burkina Faso", "بوركينا فاسو", "+226"],
  ["BI", "Burundi", "بوروندي", "+257"],
  ["KH", "Cambodia", "كمبوديا", "+855"],
  ["CM", "Cameroon", "الكاميرون", "+237"],
  ["CA", "Canada", "كندا", "+1"],
  ["CV", "Cape Verde", "الرأس الأخضر", "+238"],
  ["KY", "Cayman Islands", "جزر كايمان", "+1345"],
  ["CF", "Central African Republic", "جمهورية أفريقيا الوسطى", "+236"],
  ["TD", "Chad", "تشاد", "+235"],
  ["CL", "Chile", "تشيلي", "+56"],
  ["CN", "China", "الصين", "+86"],
  ["CX", "Christmas Island", "جزيرة الكريسماس", "+61"],
  ["CC", "Cocos (Keeling) Islands", "جزر كوكوس", "+61"],
  ["CO", "Colombia", "كولومبيا", "+57"],
  ["KM", "Comoros", "جزر القمر", "+269"],
  ["CG", "Congo", "الكونغو", "+242"],
  ["CD", "Congo (DRC)", "جمهورية الكونغو الديمقراطية", "+243"],
  ["CK", "Cook Islands", "جزر كوك", "+682"],
  ["CR", "Costa Rica", "كوستاريكا", "+506"],
  ["CI", "Côte d'Ivoire", "ساحل العاج", "+225", "ivory coast"],
  ["HR", "Croatia", "كرواتيا", "+385"],
  ["CU", "Cuba", "كوبا", "+53"],
  ["CW", "Curaçao", "كوراساو", "+599"],
  ["CY", "Cyprus", "قبرص", "+357"],
  ["CZ", "Czech Republic", "التشيك", "+420", "czechia"],
  ["DK", "Denmark", "الدنمارك", "+45"],
  ["DJ", "Djibouti", "جيبوتي", "+253"],
  ["DM", "Dominica", "دومينيكا", "+1767"],
  ["DO", "Dominican Republic", "جمهورية الدومينيكان", "+1809"],
  ["EC", "Ecuador", "الإكوادور", "+593"],
  ["SV", "El Salvador", "السلفادور", "+503"],
  ["GQ", "Equatorial Guinea", "غينيا الاستوائية", "+240"],
  ["ER", "Eritrea", "إريتريا", "+291"],
  ["EE", "Estonia", "إستونيا", "+372"],
  ["SZ", "Eswatini", "إسواتيني", "+268", "swaziland"],
  ["ET", "Ethiopia", "إثيوبيا", "+251"],
  ["FK", "Falkland Islands", "جزر فوكلاند", "+500"],
  ["FO", "Faroe Islands", "جزر فارو", "+298"],
  ["FJ", "Fiji", "فيجي", "+679"],
  ["FI", "Finland", "فنلندا", "+358"],
  ["GF", "French Guiana", "غويانا الفرنسية", "+594"],
  ["PF", "French Polynesia", "بولينيزيا الفرنسية", "+689"],
  ["GA", "Gabon", "الغابون", "+241"],
  ["GM", "Gambia", "غامبيا", "+220"],
  ["GE", "Georgia", "جورجيا", "+995"],
  ["GH", "Ghana", "غانا", "+233"],
  ["GI", "Gibraltar", "جبل طارق", "+350"],
  ["GR", "Greece", "اليونان", "+30"],
  ["GL", "Greenland", "جرينلاند", "+299"],
  ["GD", "Grenada", "غرينادا", "+1473"],
  ["GP", "Guadeloupe", "غوادلوب", "+590"],
  ["GU", "Guam", "غوام", "+1671"],
  ["GT", "Guatemala", "غواتيمالا", "+502"],
  ["GG", "Guernsey", "غيرنزي", "+44"],
  ["GN", "Guinea", "غينيا", "+224"],
  ["GW", "Guinea-Bissau", "غينيا بيساو", "+245"],
  ["GY", "Guyana", "غيانا", "+592"],
  ["HT", "Haiti", "هايتي", "+509"],
  ["VA", "Vatican City", "الفاتيكان", "+379"],
  ["HN", "Honduras", "هندوراس", "+504"],
  ["HK", "Hong Kong", "هونغ كونغ", "+852"],
  ["HU", "Hungary", "المجر", "+36"],
  ["IS", "Iceland", "آيسلندا", "+354"],
  ["IR", "Iran", "إيران", "+98"],
  ["IQ", "Iraq", "العراق", "+964"],
  ["IE", "Ireland", "أيرلندا", "+353"],
  ["IM", "Isle of Man", "جزيرة مان", "+44"],
  ["IL", "Israel", "إسرائيل", "+972"],
  ["IT", "Italy", "إيطاليا", "+39"],
  ["JM", "Jamaica", "جامايكا", "+1876"],
  ["JP", "Japan", "اليابان", "+81"],
  ["JE", "Jersey", "جيرزي", "+44"],
  ["KZ", "Kazakhstan", "كازاخستان", "+7"],
  ["KE", "Kenya", "كينيا", "+254"],
  ["KI", "Kiribati", "كيريباتي", "+686"],
  ["KP", "North Korea", "كوريا الشمالية", "+850"],
  ["KR", "South Korea", "كوريا الجنوبية", "+82"],
  ["XK", "Kosovo", "كوسوفو", "+383"],
  ["KG", "Kyrgyzstan", "قيرغيزستان", "+996"],
  ["LA", "Laos", "لاوس", "+856"],
  ["LV", "Latvia", "لاتفيا", "+371"],
  ["LB", "Lebanon", "لبنان", "+961"],
  ["LS", "Lesotho", "ليسوتو", "+266"],
  ["LR", "Liberia", "ليبيريا", "+231"],
  ["LY", "Libya", "ليبيا", "+218"],
  ["LI", "Liechtenstein", "ليختنشتاين", "+423"],
  ["LT", "Lithuania", "ليتوانيا", "+370"],
  ["LU", "Luxembourg", "لوكسمبورغ", "+352"],
  ["MO", "Macao", "ماكاو", "+853"],
  ["MG", "Madagascar", "مدغشقر", "+261"],
  ["MW", "Malawi", "مالاوي", "+265"],
  ["MY", "Malaysia", "ماليزيا", "+60"],
  ["MV", "Maldives", "المالديف", "+960"],
  ["ML", "Mali", "مالي", "+223"],
  ["MT", "Malta", "مالطا", "+356"],
  ["MH", "Marshall Islands", "جزر مارشال", "+692"],
  ["MQ", "Martinique", "مارتينيك", "+596"],
  ["MR", "Mauritania", "موريتانيا", "+222"],
  ["MU", "Mauritius", "موريشيوس", "+230"],
  ["YT", "Mayotte", "مايوت", "+262"],
  ["MX", "Mexico", "المكسيك", "+52"],
  ["FM", "Micronesia", "ميكرونيسيا", "+691"],
  ["MD", "Moldova", "مولدوفا", "+373"],
  ["MC", "Monaco", "موناكو", "+377"],
  ["MN", "Mongolia", "منغوليا", "+976"],
  ["ME", "Montenegro", "الجبل الأسود", "+382"],
  ["MS", "Montserrat", "مونتسرات", "+1664"],
  ["MZ", "Mozambique", "موزمبيق", "+258"],
  ["MM", "Myanmar", "ميانمار", "+95"],
  ["NA", "Namibia", "ناميبيا", "+264"],
  ["NR", "Nauru", "ناورو", "+674"],
  ["NP", "Nepal", "نيبال", "+977"],
  ["NL", "Netherlands", "هولندا", "+31", "holland"],
  ["NC", "New Caledonia", "كاليدونيا الجديدة", "+687"],
  ["NZ", "New Zealand", "نيوزيلندا", "+64"],
  ["NI", "Nicaragua", "نيكاراغوا", "+505"],
  ["NE", "Niger", "النيجر", "+227"],
  ["NG", "Nigeria", "نيجيريا", "+234"],
  ["NU", "Niue", "نيوي", "+683"],
  ["NF", "Norfolk Island", "جزيرة نورفولك", "+672"],
  ["MK", "North Macedonia", "مقدونيا الشمالية", "+389"],
  ["MP", "Northern Mariana Islands", "جزر ماريانا الشمالية", "+1670"],
  ["NO", "Norway", "النرويج", "+47"],
  ["OM", "Oman", "عُمان", "+968", "عمان"],
  ["PW", "Palau", "بالاو", "+680"],
  ["PS", "Palestine", "فلسطين", "+970"],
  ["PA", "Panama", "بنما", "+507"],
  ["PG", "Papua New Guinea", "بابوا غينيا الجديدة", "+675"],
  ["PY", "Paraguay", "باراغواي", "+595"],
  ["PE", "Peru", "بيرو", "+51"],
  ["PH", "Philippines", "الفلبين", "+63"],
  ["PL", "Poland", "بولندا", "+48"],
  ["PT", "Portugal", "البرتغال", "+351"],
  ["PR", "Puerto Rico", "بورتوريكو", "+1787"],
  ["RE", "Réunion", "ريونيون", "+262"],
  ["RO", "Romania", "رومانيا", "+40"],
  ["RU", "Russia", "روسيا", "+7"],
  ["RW", "Rwanda", "رواندا", "+250"],
  ["BL", "Saint Barthélemy", "سان بارتيليمي", "+590"],
  ["SH", "Saint Helena", "سانت هيلينا", "+290"],
  ["KN", "Saint Kitts and Nevis", "سانت كيتس ونيفيس", "+1869"],
  ["LC", "Saint Lucia", "سانت لوسيا", "+1758"],
  ["MF", "Saint Martin", "سانت مارتن", "+590"],
  ["PM", "Saint Pierre and Miquelon", "سان بيير وميكلون", "+508"],
  ["VC", "Saint Vincent and the Grenadines", "سانت فنسنت وجزر غرينادين", "+1784"],
  ["WS", "Samoa", "ساموا", "+685"],
  ["SM", "San Marino", "سان مارينو", "+378"],
  ["ST", "São Tomé and Príncipe", "ساو تومي وبرينسيبي", "+239"],
  ["SN", "Senegal", "السنغال", "+221"],
  ["RS", "Serbia", "صربيا", "+381"],
  ["SC", "Seychelles", "سيشل", "+248"],
  ["SL", "Sierra Leone", "سيراليون", "+232"],
  ["SG", "Singapore", "سنغافورة", "+65"],
  ["SX", "Sint Maarten", "سينت مارتن", "+1721"],
  ["SK", "Slovakia", "سلوفاكيا", "+421"],
  ["SI", "Slovenia", "سلوفينيا", "+386"],
  ["SB", "Solomon Islands", "جزر سليمان", "+677"],
  ["SO", "Somalia", "الصومال", "+252"],
  ["ZA", "South Africa", "جنوب أفريقيا", "+27"],
  ["SS", "South Sudan", "جنوب السودان", "+211"],
  ["ES", "Spain", "إسبانيا", "+34"],
  ["LK", "Sri Lanka", "سريلانكا", "+94"],
  ["SD", "Sudan", "السودان", "+249"],
  ["SR", "Suriname", "سورينام", "+597"],
  ["SJ", "Svalbard and Jan Mayen", "سفالبارد ويان ماين", "+47"],
  ["SE", "Sweden", "السويد", "+46"],
  ["CH", "Switzerland", "سويسرا", "+41"],
  ["SY", "Syria", "سوريا", "+963"],
  ["TW", "Taiwan", "تايوان", "+886"],
  ["TJ", "Tajikistan", "طاجيكستان", "+992"],
  ["TZ", "Tanzania", "تنزانيا", "+255"],
  ["TH", "Thailand", "تايلاند", "+66"],
  ["TL", "Timor-Leste", "تيمور الشرقية", "+670"],
  ["TG", "Togo", "توغو", "+228"],
  ["TK", "Tokelau", "توكيلاو", "+690"],
  ["TO", "Tonga", "تونغا", "+676"],
  ["TT", "Trinidad and Tobago", "ترينيداد وتوباغو", "+1868"],
  ["TM", "Turkmenistan", "تركمانستان", "+993"],
  ["TC", "Turks and Caicos Islands", "جزر توركس وكايكوس", "+1649"],
  ["TV", "Tuvalu", "توفالو", "+688"],
  ["VI", "U.S. Virgin Islands", "جزر العذراء الأمريكية", "+1340"],
  ["UG", "Uganda", "أوغندا", "+256"],
  ["UA", "Ukraine", "أوكرانيا", "+380"],
  ["UY", "Uruguay", "أوروغواي", "+598"],
  ["UZ", "Uzbekistan", "أوزبكستان", "+998"],
  ["VU", "Vanuatu", "فانواتو", "+678"],
  ["VE", "Venezuela", "فنزويلا", "+58"],
  ["VN", "Vietnam", "فيتنام", "+84"],
  ["WF", "Wallis and Futuna", "واليس وفوتونا", "+681"],
  ["EH", "Western Sahara", "الصحراء الغربية", "+212"],
  ["YE", "Yemen", "اليمن", "+967"],
  ["ZM", "Zambia", "زامبيا", "+260"],
  ["ZW", "Zimbabwe", "زيمبابوي", "+263"],
];

export const ALL_COUNTRIES: CountryDialCode[] = RAW_COUNTRIES.map((item) => ({
  iso2: item[0],
  nameEn: item[1],
  nameAr: item[2],
  dialCode: item[3],
  flag: iso2ToFlagEmoji(item[0]),
  keywords: item[4],
}));

const TRUNK_ZERO_PRESERVE_DIAL_CODES = new Set(["+39", "+378", "+379", "+225"]);

export function formatInternationalPhone(dialCode: string, rawInput: string): string {
  const cleanDial = `+${dialCode.replace(/\D/g, "")}`;
  const dialDigits = cleanDial.slice(1);
  const trimmed = rawInput.trim();
  if (!trimmed) return "";

  let digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";

  if (trimmed.startsWith("+") && digits.startsWith(dialDigits)) {
    return `+${digits}`;
  }

  if (digits.startsWith(`00${dialDigits}`)) {
    digits = digits.slice(2);
    return `+${digits}`;
  }

  if (!TRUNK_ZERO_PRESERVE_DIAL_CODES.has(cleanDial)) {
    digits = digits.replace(/^0+/, "");
  }

  if (!digits) return "";
  return `${cleanDial}${digits}`;
}

export function isValidInternationalPhone(fullPhone: string): boolean {
  return /^\+[1-9]\d{6,14}$/.test(fullPhone.trim());
}
