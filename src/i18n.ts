import { ChatMode, Language } from "./types";

export interface ModeCopy {
  id: ChatMode;
  label: string;
  headline: string;
  description: string;
  placeholder: string;
  starters: string[];
}

export interface UiStrings {
  brandName: string;
  brandTagline: string;
  welcomeTitle: string;
  welcomeBtn: string;
  loginBtn: string;
  logoutBtn: string;
  logoutConfirmTitle: string;
  confirmYes: string;
  confirmNo: string;
  pleaseLoginMessage: string;
  signUpGoogleBtn: string;
  loginWithEmailTitle: string;
  loginEmailTab: string;
  signUpEmailTab: string;
  loginNameLabel: string;
  loginNamePlaceholder: string;
  loginEmailLabel: string;
  loginEmailPlaceholder: string;
  loginPasswordLabel: string;
  loginPasswordPlaceholder: string;
  showPassword: string;
  hidePassword: string;
  loginNameRequired: string;
  loginEmailInvalid: string;
  loginPasswordTooShort: string;
  loginSubmitBtn: string;
  signUpSubmitBtn: string;
  authMethodPhone: string;
  authMethodEmail: string;
  loginWithPhoneTitle: string;
  loginPhoneLabel: string;
  loginPhonePlaceholder: string;
  loginPhoneInvalid: string;
  countrySearchPlaceholder: string;
  countryNotFound: string;
  savedPhonePreview: string;
  authDivider: string;
  googleNotConfigured: string;
  authGenericError: string;
  newChat: string;
  newShort: string;
  previousChats: string;
  emptySidebar: string;
  deleteChat: string;
  openMenu: string;
  closeMenu: string;
  typing: string;
  generatingImage: string;
  generatingImageSub: string;
  generatingImageSimple: string;
  retryingThinking: string;
  busyTryAgain: string;
  tryAgain: string;
  imageFailedRetry: string;
  retryBtn: string;
  copy: string;
  copied: string;
  copyAll5: string;
  copiedAll5: string;
  attachImage: string;
  fromGallery: string;
  takePhotoCamera: string;
  cameraModalTitle: string;
  closeCamera: string;
  startingCamera: string;
  flipCamera: string;
  capturePhoto: string;
  generateImage: string;
  send: string;
  messageAria: string;
  preparingImage: string;
  imageReadyTitle: string;
  imageReadySub: string;
  removeImage: string;
  dismissError: string;
  imageOnlyTitle: string;
  invalidImageError: string;
  openImageError: string;
  prepareImageError: string;
  connectionError: string;
  streamError: string;
  genericError: string;
  imageGenError: string;
  aiDesignedBadge: string;
  zoom: string;
  downloadImage: string;
  downloaded: string;
  closePreview: string;
  viewFullImage: string;
  sentImageAlt: string;
  generatedImageAlt: string;
  adLabel: string;
  languageSelectorAria: string;
  switchToLight: string;
  switchToDark: string;
  downloadApp: string;
  installActionBtn: string;
  installPromptTitle: string;
  installPromptSubtitle: string;
  installPreviewAlt: string;
  installStepIos: string;
  installStepBrowser: string;
  closeInstallModal: string;
  manualInstallHint: string;
  offlineBanner: string;
  clearAll: string;
  attachedCounter: (count: number, max: number) => string;
  imagesCountLabel: (count: number) => string;
  viewAllImages: string;
  askImageSubject: string;
  askAnotherStyle: string;
  enhancePhotoBtn: string;
  enhancePhotoDefaultPrompt: string;
  monthlyImageLimitReached: string;
  aboutUs: string;
  blog: string;
  toggleBlogMenu: string;
  privacyPolicy: string;
  disclaimer: string;
  termsOfUse: string;
  contactUs: string;
  termsAndConditions: string;
  startCall: string;
  endCall: string;
  callListening: string;
  callSpeaking: string;
  callThinking: string;
  callUnsupported: string;
  callMicDenied: string;
  talkBtnLabel: string;
  callIdle: string;
  mute: string;
  unmute: string;
  callMuted: string;
  startRecording: string;
  stopRecording: string;
  recordingLabel: string;
  recordingUnsupported: string;
  recordingMicDenied: string;
  settingsHeading: string;
  voiceLanguageLabel: string;
  autoDetectLangLabel: string;
  adminDashboard: string;
  modes: Record<ChatMode, ModeCopy>;
}

export const FRIENDLY_IMAGE_BUSY_MESSAGE =
  "في مشكلة في الاتصال أو توليد الصورة دلوقتي، جرب تاني";

export const UI_TRANSLATIONS: Record<Language, UiStrings> = {
  ar: {
    brandName: "Vexsa AI",
    brandTagline: "اسأل Vexsa AI في أي حاجة",
    welcomeTitle: "أهلاً بك في Vexsa AI",
    welcomeBtn: "مرحباً",
    loginBtn: "تسجيل الدخول",
    logoutBtn: "تسجيل الخروج",
    logoutConfirmTitle: "هل أنت متأكد أنك تريد تسجيل الخروج؟",
    confirmYes: "نعم",
    confirmNo: "لا",
    pleaseLoginMessage: "يرجى تسجيل الدخول لاستخدام Vexsa AI",
    signUpGoogleBtn: "التسجيل عبر جوجل",
    loginWithEmailTitle: "تسجيل الدخول بالبريد وكلمة المرور",
    loginEmailTab: "تسجيل الدخول",
    signUpEmailTab: "إنشاء حساب",
    loginNameLabel: "الاسم",
    loginNamePlaceholder: "اكتب اسمك",
    loginEmailLabel: "البريد الإلكتروني",
    loginEmailPlaceholder: "name@example.com",
    loginPasswordLabel: "كلمة المرور",
    loginPasswordPlaceholder: "••••••••",
    showPassword: "إظهار كلمة المرور",
    hidePassword: "إخفاء كلمة المرور",
    loginNameRequired: "من فضلك اكتب اسمك.",
    loginEmailInvalid: "من فضلك أدخل بريداً إلكترونياً صحيحاً.",
    loginPasswordTooShort: "كلمة المرور يجب أن تكون 6 أحرف على الأقل.",
    loginSubmitBtn: "تسجيل الدخول",
    signUpSubmitBtn: "إنشاء حساب والبدء",
    authMethodPhone: "رقم الهاتف",
    authMethodEmail: "البريد الإلكتروني",
    loginWithPhoneTitle: "تسجيل الدخول برقم الهاتف وكلمة المرور",
    loginPhoneLabel: "رقم الهاتف",
    loginPhonePlaceholder: "أدخل رقم الهاتف",
    loginPhoneInvalid: "من فضلك أدخل رقم هاتف صحيح مع رمز الدولة.",
    countrySearchPlaceholder: "ابحث عن الدولة أو الرمز (+20, مصر...)",
    countryNotFound: "لا توجد دولة مطابقة",
    savedPhonePreview: "الرقم الدولي:",
    authDivider: "أو",
    googleNotConfigured: "تسجيل الدخول بجوجل غير مفعّل حالياً على الخادم. يرجى التسجيل أو الدخول بالبريد الإلكتروني وكلمة المرور بالأسفل.",
    authGenericError: "تعذر إتمام تسجيل الدخول، تأكد من البيانات وحاول مرة أخرى.",
    newChat: "شات جديد",
    newShort: "جديد",
    previousChats: "المحادثات السابقة",
    emptySidebar: "لسه مفيش محادثات محفوظة، ابدأ كلامك مع Vexsa AI!",
    deleteChat: "مسح المحادثة",
    openMenu: "فتح القائمة",
    closeMenu: "إغلاق القائمة",
    typing: "Vexsa AI بيكتبلك...",
    generatingImage: "Vexsa AI بيرسملك الصورة دلوقتي...",
    generatingImageSub: "ثواني وتكون جاهزة بجودة عالية 🔮",
    generatingImageSimple: "جاري إنشاء الصورة...",
    retryingThinking: "Vexsa AI يفكر... انتظر لحظة",
    busyTryAgain: "Vexsa AI مشغول شوية دلوقتي، اضغط جرب تاني",
    tryAgain: "جرب تاني",
    imageFailedRetry: "فشل إنشاء الصورة، حاول مرة أخرى",
    retryBtn: "إعادة المحاولة",
    copy: "نسخ",
    copied: "اتنسخ",
    copyAll5: "نسخ الـ ٥ كابشنات",
    copiedAll5: "اتنسخوا كلهم",
    attachImage: "إرفاق صورة",
    fromGallery: "من المعرض",
    takePhotoCamera: "التقاط صورة",
    cameraModalTitle: "التقط صورة بالكاميرا",
    closeCamera: "إغلاق الكاميرا",
    startingCamera: "جاري تشغيل الكاميرا...",
    flipCamera: "تبديل الكاميرا",
    capturePhoto: "التقاط صورة",
    generateImage: "توليد صورة",
    send: "إرسال",
    messageAria: "اكتب رسالتك لـ Vexsa AI هنا",
    preparingImage: "بنجهز الصورة...",
    imageReadyTitle: "صورة جاهزة للإرسال",
    imageReadySub: "ابعتها لـ Vexsa AI أو اطلب تعديلها",
    removeImage: "إزالة الصورة",
    dismissError: "إغلاق التنبيه",
    imageOnlyTitle: "صورة مرفقة 📷",
    invalidImageError: "اختر ملف صورة صالح.",
    openImageError: "لم أتمكن من فتح هذه الصورة، جرب صورة أخرى.",
    prepareImageError: "لم أتمكن من تجهيز هذه الصورة، جرب صورة أخرى.",
    connectionError: "يوجد مشكلة في الاتصال، حاول مرة أخرى.",
    streamError: "تعذر قراءة الرد من الخادم.",
    genericError: "حدث خطأ بسيط، حاول الإرسال مرة أخرى.",
    imageGenError: FRIENDLY_IMAGE_BUSY_MESSAGE,
    aiDesignedBadge: "تصميم Vexsa AI",
    zoom: "تكبير",
    downloadImage: "تحميل الصورة",
    downloaded: "تم التحميل",
    closePreview: "إغلاق المعاينة",
    viewFullImage: "عرض الصورة بالحجم الكامل",
    sentImageAlt: "صورة مرسلة إلى Vexsa AI",
    generatedImageAlt: "صورة مولدة من Vexsa AI",
    adLabel: "إعلان",
    languageSelectorAria: "اختيار اللغة",
    switchToLight: "التبديل للوضع الفاتح",
    switchToDark: "التبديل للوضع الداكن",
    downloadApp: "تنزيل التطبيق",
    installActionBtn: "تثبيت",
    installPromptTitle: "تثبيت تطبيق Vexsa AI",
    installPromptSubtitle: "أضف Vexsa AI إلى شاشتك الرئيسية للوصول السريع مثل التطبيقات الأصلية.",
    installPreviewAlt: "معاينة تثبيت تطبيق Vexsa AI",
    installStepIos: "اضغط على زر المشاركة في المتصفح ثم اختر «إضافة إلى الشاشة الرئيسية» وبعدها «تثبيت».",
    installStepBrowser: "اضغط «تثبيت» بالأسفل، أو افتح قائمة المتصفح (⋮) واختر «تثبيت التطبيق» لإتمام التثبيت مباشرة.",
    closeInstallModal: "إغلاق",
    manualInstallHint: "اضغط على النقاط الثلاث بالأعلى واختر تنزيل التطبيق",
    offlineBanner: "أنت غير متصل بالإنترنت — عرض المحادثات المحفوظة",
    clearAll: "مسح الكل",
    attachedCounter: (count, max) => `المرفقات: ${count} / ${max} صورة`,
    imagesCountLabel: (count) => `${count} صور`,
    viewAllImages: "عرض كل الصور",
    askImageSubject: "الصورة عن إيه؟",
    askAnotherStyle: "تحب ستايل تاني أو صورة مختلفة؟",
    enhancePhotoBtn: "تحسين الإضاءة والخلفية",
    enhancePhotoDefaultPrompt: "حسن الإضاءة ونضف الخلفية بدون تغيير الوجه",
    monthlyImageLimitReached:
      "وصلت للحد الأقصى لهذا الشهر: 50 صورة. ستبدأ 50 صورة جديدة في اليوم الأول من الشهر القادم.",
    aboutUs: "من نحن",
    blog: "المدونة",
    toggleBlogMenu: "فتح قائمة المدونة",
    privacyPolicy: "سياسة الخصوصية",
    disclaimer: "إخلاء المسؤولية",
    termsOfUse: "شروط الاستخدام",
    contactUs: "اتصل بنا",
    termsAndConditions: "الشروط والأحكام",
    startCall: "بدء مكالمة صوتية",
    endCall: "إنهاء المكالمة",
    callListening: "المكالمة شغالة — اتكلم دلوقتي...",
    callSpeaking: "فيكسا بيتكلم...",
    callThinking: "فيكسا بيفكر...",
    callUnsupported: "المكالمة الصوتية غير مدعومة في المتصفح ده، جرّب Chrome أو Edge",
    callMicDenied: "من فضلك اسمح بالوصول للميكروفون عشان تبدأ المكالمة",
    talkBtnLabel: "اضغط للتحدث",
    callIdle: "جاهز للاستماع",
    mute: "كتم الصوت",
    unmute: "إلغاء الكتم",
    callMuted: "الميكروفون مكتوم",
    startRecording: "بدء التسجيل",
    stopRecording: "إيقاف التسجيل",
    recordingLabel: "جاري التسجيل",
    recordingUnsupported: "تسجيل الصوت غير مدعوم في هذا المتصفح",
    recordingMicDenied: "من فضلك اسمح بالوصول للميكروفون للتسجيل",
    settingsHeading: "الإعدادات",
    voiceLanguageLabel: "اللغة",
    autoDetectLangLabel: "تلقائي (كشف اللغة)",
    adminDashboard: "لوحة الادمن",
    modes: {
      chat: {
        id: "chat",
        label: "شات",
        headline: "أهلاً بك في Vexsa AI",
        description: "اسأل Vexsa AI في أي حاجة",
        placeholder: "اكتب لـ Vexsa AI...",
        starters: [],
      },
      study: {
        id: "study",
        label: "مذاكرة وشغل",
        headline: "أهلاً بك في Vexsa AI",
        description: "اسأل Vexsa AI في أي حاجة",
        placeholder: "اكتب لـ Vexsa AI...",
        starters: [],
      },
      social: {
        id: "social",
        label: "سوشيال",
        headline: "أهلاً بك في Vexsa AI",
        description: "اسأل Vexsa AI في أي حاجة",
        placeholder: "اكتب لـ Vexsa AI...",
        starters: [],
      },
    },
  },

  en: {
    brandName: "Vexsa AI",
    brandTagline: "Ask Vexsa AI anything",
    welcomeTitle: "Welcome to Vexsa AI",
    welcomeBtn: "Welcome",
    loginBtn: "Login",
    logoutBtn: "Logout",
    logoutConfirmTitle: "Are you sure you want to log out?",
    confirmYes: "Yes",
    confirmNo: "No",
    pleaseLoginMessage: "Please login to use Vexsa AI",
    signUpGoogleBtn: "Sign up with Google",
    loginWithEmailTitle: "Login with Email and Password",
    loginEmailTab: "Login",
    signUpEmailTab: "Create account",
    loginNameLabel: "Name",
    loginNamePlaceholder: "Enter your name",
    loginEmailLabel: "Email",
    loginEmailPlaceholder: "name@example.com",
    loginPasswordLabel: "Password",
    loginPasswordPlaceholder: "••••••••",
    showPassword: "Show password",
    hidePassword: "Hide password",
    loginNameRequired: "Please enter your name.",
    loginEmailInvalid: "Please enter a valid email address.",
    loginPasswordTooShort: "Password must be at least 6 characters.",
    loginSubmitBtn: "Login",
    signUpSubmitBtn: "Create account",
    authMethodPhone: "Phone",
    authMethodEmail: "Email",
    loginWithPhoneTitle: "Login with Phone Number and Password",
    loginPhoneLabel: "Phone Number",
    loginPhonePlaceholder: "Enter phone number",
    loginPhoneInvalid: "Please enter a valid international phone number.",
    countrySearchPlaceholder: "Search country or code...",
    countryNotFound: "No matching country",
    savedPhonePreview: "International number:",
    authDivider: "or",
    googleNotConfigured: "Google Sign-In is not enabled on this server yet. Please use Email and Password below.",
    authGenericError: "Authentication failed. Please check your details and try again.",
    newChat: "New Chat",
    newShort: "New",
    previousChats: "Previous Chats",
    emptySidebar: "No saved conversations yet. Start chatting with Vexsa AI!",
    deleteChat: "Delete conversation",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    typing: "Vexsa AI is typing...",
    generatingImage: "Vexsa AI is creating your image...",
    generatingImageSub: "Ready in high quality in a moment 🔮",
    generatingImageSimple: "Generating image...",
    retryingThinking: "Vexsa AI is thinking... please wait a second",
    busyTryAgain: "Vexsa AI is a bit busy right now, press Try Again",
    tryAgain: "Try Again",
    imageFailedRetry: "Image failed, please try again",
    retryBtn: "Retry",
    copy: "Copy",
    copied: "Copied",
    copyAll5: "Copy all 5 captions",
    copiedAll5: "All copied",
    attachImage: "Attach image",
    fromGallery: "From Gallery",
    takePhotoCamera: "Camera",
    cameraModalTitle: "Take Photo with Camera",
    closeCamera: "Close camera",
    startingCamera: "Starting camera...",
    flipCamera: "Flip Camera",
    capturePhoto: "Capture Photo",
    generateImage: "Generate Image",
    send: "Send",
    messageAria: "Type your message to Vexsa AI here",
    preparingImage: "Preparing image...",
    imageReadyTitle: "Image ready to send",
    imageReadySub: "Send it to Vexsa AI or ask to edit it",
    removeImage: "Remove image",
    dismissError: "Dismiss alert",
    imageOnlyTitle: "Attached image 📷",
    invalidImageError: "Please choose a valid image file (JPG, PNG, WEBP).",
    openImageError: "Could not open this image, please try another one.",
    prepareImageError: "Could not prepare this image, please try another one.",
    connectionError: "Connection issue, please try again.",
    streamError: "Could not read response from server.",
    genericError: "Something went wrong, please try sending again!",
    imageGenError: "Connection issue or image generation failed, please try again.",
    aiDesignedBadge: "Created by Vexsa AI",
    zoom: "Zoom",
    downloadImage: "Download Image",
    downloaded: "Downloaded",
    closePreview: "Close preview",
    viewFullImage: "View full-size image",
    sentImageAlt: "Image sent to Vexsa AI",
    generatedImageAlt: "AI-generated image by Vexsa AI",
    adLabel: "Advertisement",
    languageSelectorAria: "Select language",
    switchToLight: "Switch to Light Mode",
    switchToDark: "Switch to Dark Mode",
    downloadApp: "Download App",
    installActionBtn: "Install",
    installPromptTitle: "Install Vexsa AI App",
    installPromptSubtitle: "Add Vexsa AI to your home screen for fast, native-style access.",
    installPreviewAlt: "Vexsa AI app install preview",
    installStepIos: "Tap the Share button in your browser, choose 'Add to Home Screen', then tap Install.",
    installStepBrowser: "Tap Install below, or open your browser menu (⋮) and choose 'Install app' to install directly.",
    closeInstallModal: "Close",
    manualInstallHint: "Tap the three dots above and choose Download App",
    offlineBanner: "You're offline — viewing saved chats",
    clearAll: "Clear all",
    attachedCounter: (count, max) => `Attached: ${count} / ${max} images`,
    imagesCountLabel: (count) => `${count} images`,
    viewAllImages: "View all images",
    askImageSubject: "What is the image about?",
    askAnotherStyle: "Do you want another style or a different one?",
    enhancePhotoBtn: "Improve Lighting & Clean BG",
    enhancePhotoDefaultPrompt:
      "Edit this photo: make lighting better and background cleaner, without changing the face.",
    monthlyImageLimitReached:
      "You reached the maximum for this month: 50 images. Your new 50 images will start on the 1st of next month.",
    aboutUs: "About Us",
    blog: "Blog",
    toggleBlogMenu: "Toggle blog menu",
    privacyPolicy: "Privacy Policy",
    disclaimer: "Disclaimer",
    termsOfUse: "Terms of Use",
    contactUs: "Contact Us",
    termsAndConditions: "Terms & Conditions",
    startCall: "Start AI Call",
    endCall: "End call",
    callListening: "Listening...",
    callSpeaking: "Vexsa AI is speaking...",
    callThinking: "Thinking...",
    callUnsupported: "Voice call is not supported in this browser. Try Chrome or Edge.",
    callMicDenied: "Please allow microphone access to start the voice call.",
    talkBtnLabel: "Tap to talk",
    callIdle: "Ready",
    mute: "Mute",
    unmute: "Unmute",
    callMuted: "Microphone muted",
    startRecording: "Record conversation",
    stopRecording: "Stop recording",
    recordingLabel: "Recording",
    recordingUnsupported: "Audio recording is not supported in this browser.",
    recordingMicDenied: "Please allow microphone access to record audio.",
    settingsHeading: "Settings",
    voiceLanguageLabel: "Language",
    autoDetectLangLabel: "Auto (Detect Language)",
    adminDashboard: "Admin Dashboard",
    modes: {
      chat: {
        id: "chat",
        label: "Chat",
        headline: "Welcome to Vexsa AI",
        description: "Ask Vexsa AI anything",
        placeholder: "Write to Vexsa AI...",
        starters: [],
      },
      study: {
        id: "study",
        label: "Study & Work",
        headline: "Welcome to Vexsa AI",
        description: "Ask Vexsa AI anything",
        placeholder: "Write to Vexsa AI...",
        starters: [],
      },
      social: {
        id: "social",
        label: "Social",
        headline: "Welcome to Vexsa AI",
        description: "Ask Vexsa AI anything",
        placeholder: "Write to Vexsa AI...",
        starters: [],
      },
    },
  },

  fr: {
    brandName: "Vexsa AI",
    brandTagline: "Demandez n'importe quoi à Vexsa AI",
    welcomeTitle: "Bienvenue sur Vexsa AI",
    welcomeBtn: "Bienvenue",
    loginBtn: "Connexion",
    logoutBtn: "Déconnexion",
    logoutConfirmTitle: "Voulez-vous vraiment vous déconnecter ?",
    confirmYes: "Oui",
    confirmNo: "Non",
    pleaseLoginMessage: "Veuillez vous connecter pour utiliser Vexsa AI",
    signUpGoogleBtn: "S'inscrire avec Google",
    loginWithEmailTitle: "Connexion par e-mail et mot de passe",
    loginEmailTab: "Connexion",
    signUpEmailTab: "Créer un compte",
    loginNameLabel: "Nom",
    loginNamePlaceholder: "Entrez votre nom",
    loginEmailLabel: "E-mail",
    loginEmailPlaceholder: "nom@exemple.com",
    loginPasswordLabel: "Mot de passe",
    loginPasswordPlaceholder: "••••••••",
    showPassword: "Afficher le mot de passe",
    hidePassword: "Masquer le mot de passe",
    loginNameRequired: "Veuillez entrer votre nom.",
    loginEmailInvalid: "Veuillez entrer une adresse e-mail valide.",
    loginPasswordTooShort: "Le mot de passe doit contenir au moins 6 caractères.",
    loginSubmitBtn: "Connexion",
    signUpSubmitBtn: "Créer un compte",
    authMethodPhone: "Téléphone",
    authMethodEmail: "E-mail",
    loginWithPhoneTitle: "Connexion par téléphone et mot de passe",
    loginPhoneLabel: "Numéro de téléphone",
    loginPhonePlaceholder: "Entrez votre numéro",
    loginPhoneInvalid: "Veuillez entrer un numéro international valide.",
    countrySearchPlaceholder: "Rechercher un pays ou indicatif...",
    countryNotFound: "Aucun pays trouvé",
    savedPhonePreview: "Numéro international :",
    authDivider: "ou",
    googleNotConfigured: "La connexion Google n'est pas activée sur ce serveur. Veuillez utiliser l'e-mail et le mot de passe ci-dessous.",
    authGenericError: "Échec de la connexion. Vérifiez vos identifiants et réessayez.",
    newChat: "Nouveau chat",
    newShort: "Nouveau",
    previousChats: "Historique",
    emptySidebar: "Aucune conversation enregistrée. Discutez avec Vexsa AI !",
    deleteChat: "Supprimer la conversation",
    openMenu: "Ouvrir le menu",
    closeMenu: "Fermer le menu",
    typing: "Vexsa AI écrit...",
    generatingImage: "Vexsa AI crée votre image...",
    generatingImageSub: "Prêt en haute qualité dans un instant 🔮",
    generatingImageSimple: "Création de l'image...",
    retryingThinking: "Vexsa AI réfléchit... veuillez patienter",
    busyTryAgain: "Vexsa AI est un peu occupé, appuyez sur Réessayer",
    tryAgain: "Réessayer",
    imageFailedRetry: "Échec de l'image, veuillez réessayer",
    retryBtn: "Réessayer",
    copy: "Copier",
    copied: "Copié",
    copyAll5: "Copier les 5 légendes",
    copiedAll5: "Tout copié",
    attachImage: "Joindre une image",
    fromGallery: "Galerie",
    takePhotoCamera: "Caméra",
    cameraModalTitle: "Prendre une photo",
    closeCamera: "Fermer la caméra",
    startingCamera: "Démarrage de la caméra...",
    flipCamera: "Changer de caméra",
    capturePhoto: "Capturer la photo",
    generateImage: "Générer image",
    send: "Envoyer",
    messageAria: "Écrivez votre message à Vexsa AI ici",
    preparingImage: "Préparation de l'image...",
    imageReadyTitle: "Image prête à envoyer",
    imageReadySub: "Envoyez-la à Vexsa AI ou demandez une retouche",
    removeImage: "Retirer l'image",
    dismissError: "Fermer l'alerte",
    imageOnlyTitle: "Image jointe 📷",
    invalidImageError: "Choisissez un fichier image valide (JPG, PNG, WEBP).",
    openImageError: "Impossible d'ouvrir cette image, essayez-en une autre.",
    prepareImageError: "Impossible de préparer l'image, essayez-en une autre.",
    connectionError: "Problème de connexion, veuillez réessayer.",
    streamError: "Impossible de lire la réponse du serveur.",
    genericError: "Un petit problème est survenu, réessayez !",
    imageGenError: "Problème de connexion ou de génération d'image, veuillez réessayer.",
    aiDesignedBadge: "Créé par Vexsa AI",
    zoom: "Agrandir",
    downloadImage: "Télécharger",
    downloaded: "Téléchargé",
    closePreview: "Fermer l'aperçu",
    viewFullImage: "Voir l'image en grand",
    sentImageAlt: "Image envoyée à Vexsa AI",
    generatedImageAlt: "Image générée par Vexsa AI",
    adLabel: "Publicité",
    languageSelectorAria: "Choisir la langue",
    switchToLight: "Passer en mode clair",
    switchToDark: "Passer en mode sombre",
    downloadApp: "Télécharger l'app",
    installActionBtn: "Installer",
    installPromptTitle: "Installer Vexsa AI",
    installPromptSubtitle: "Ajoutez Vexsa AI à votre écran d'accueil pour un accès rapide.",
    installPreviewAlt: "Aperçu d'installation de Vexsa AI",
    installStepIos: "Appuyez sur Partager dans votre navigateur, choisissez « Sur l'écran d'accueil », puis « Installer ».",
    installStepBrowser: "Appuyez sur Installer ci-dessous, ou ouvrez le menu du navigateur (⋮) et choisissez « Installer l'application ».",
    closeInstallModal: "Fermer",
    manualInstallHint: "Appuyez sur les trois points ci-dessus et choisissez Télécharger l'app",
    offlineBanner: "Hors ligne — consultation des discussions enregistrées",
    clearAll: "Tout effacer",
    attachedCounter: (count, max) => `Jointes : ${count} / ${max} images`,
    imagesCountLabel: (count) => `${count} images`,
    viewAllImages: "Voir toutes les images",
    askImageSubject: "De quoi parle l'image ?",
    askAnotherStyle: "Voulez-vous un autre style ou une image différente ?",
    enhancePhotoBtn: "Améliorer lumière & fond",
    enhancePhotoDefaultPrompt:
      "Modifie cette photo : améliore la lumière et rends l'arrière-plan plus propre, sans changer le visage.",
    monthlyImageLimitReached:
      "Vous avez atteint le maximum pour ce mois : 50 images. Vos 50 nouvelles images commenceront le 1er du mois prochain.",
    aboutUs: "À propos",
    blog: "Blog",
    toggleBlogMenu: "Basculer le menu du blog",
    privacyPolicy: "Confidentialité",
    disclaimer: "Disclaimer",
    termsOfUse: "Conditions d'utilisation",
    contactUs: "Contact",
    termsAndConditions: "Conditions",
    startCall: "Démarrer l'appel IA",
    endCall: "Terminer l'appel",
    callListening: "Écoute en cours...",
    callSpeaking: "Vexsa AI parle...",
    callThinking: "Réflexion...",
    callUnsupported: "L'appel vocal n'est pas pris en charge par ce navigateur. Essayez Chrome ou Edge.",
    callMicDenied: "Veuillez autoriser l'accès au microphone pour démarrer l'appel.",
    talkBtnLabel: "Appuyer pour parler",
    callIdle: "Prêt",
    mute: "Muet",
    unmute: "Réactiver",
    callMuted: "Microphone coupé",
    startRecording: "Enregistrer",
    stopRecording: "Arrêter l'enregistrement",
    recordingLabel: "Enregistrement",
    recordingUnsupported: "L'enregistrement audio n'est pas pris en charge.",
    recordingMicDenied: "Veuillez autoriser l'accès au microphone pour enregistrer.",
    settingsHeading: "Paramètres",
    voiceLanguageLabel: "Langue",
    autoDetectLangLabel: "Auto (Détection automatique)",
    adminDashboard: "Tableau de bord Admin",
    modes: {
      chat: {
        id: "chat",
        label: "Discussion",
        headline: "Bienvenue sur Vexsa AI",
        description: "Demandez n'importe quoi à Vexsa AI",
        placeholder: "Écrivez à Vexsa AI...",
        starters: [],
      },
      study: {
        id: "study",
        label: "Études & Travail",
        headline: "Bienvenue sur Vexsa AI",
        description: "Demandez n'importe quoi à Vexsa AI",
        placeholder: "Écrivez à Vexsa AI...",
        starters: [],
      },
      social: {
        id: "social",
        label: "Réseaux",
        headline: "Bienvenue sur Vexsa AI",
        description: "Demandez n'importe quoi à Vexsa AI",
        placeholder: "Écrivez à Vexsa AI...",
        starters: [],
      },
    },
  },
};

export const LANGUAGE_STORAGE_KEY = "wameed_language_v1";
export const LANGUAGE_MANUAL_KEY = "vexsa_language_manual_v1";

export function detectPhoneLanguage(): Language {
  if (typeof navigator === "undefined") return "en";
  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];

  for (const raw of candidates) {
    if (!raw) continue;
    const normalized = raw.toLowerCase();
    if (normalized.startsWith("ar")) return "ar";
    if (normalized.startsWith("fr")) return "fr";
    if (normalized.startsWith("en")) return "en";
  }

  return "en";
}

export function detectInitialLanguage(): Language {
  try {
    localStorage.removeItem(LANGUAGE_MANUAL_KEY);
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    const sessionManual = sessionStorage.getItem(LANGUAGE_MANUAL_KEY);
    if (sessionManual === "ar" || sessionManual === "en" || sessionManual === "fr") {
      return sessionManual;
    }
  } catch {
    // Ignore storage errors
  }

  return detectPhoneLanguage();
}
