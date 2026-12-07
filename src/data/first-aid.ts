// دليل الإسعافات الأولية: مواقف شائعة، خطوات قصيرة، ومتى تتصل بالطوارئ فورًا.
//
// المصادر (إرشادات إسعافات أولية عامة، مش بروتوكول علاج):
//  - MedlinePlus (المكتبة الوطنية للطب الأمريكية): كل موقف مربوط بمقاله المباشر تحت
//  - IFRC (الاتحاد الدولي للصليب الأحمر): إرشادات الإسعافات الأولية 2025
//    https://www.ifrc.org/document/ifrc-international-first-aid-resuscitation-and-education-guidelines-2025
//  - الصليب الأحمر الأمريكي (مرجع عام): https://www.redcross.org/take-a-class/first-aid
//
// كل موقف فيه "علامات خطر" معناها: اتصل بالطوارئ فورًا. الخطوات للبالغين،
// ولو الحالة طفل أو رضيع فيه ملاحظة مخصوصة في نفس الموقف.
export interface FirstAidStep { ar: string; en: string }
export interface FirstAidCase {
  id: string;
  ar: string;
  en: string;
  /** كلمات بحث إضافية */
  keywords: string[];
  /** علامات الخطر: لو موجودة، اتصل بالطوارئ فورًا */
  redFlags: FirstAidStep[];
  steps: FirstAidStep[];
  /** اسم المصدر اللي بيتعرض للمستخدم */
  source: string;
  /** لينك المقال نفسه */
  sourceUrl: string;
  /** تاريخ آخر مراجعة عند المصدر (ISO) لو متاح */
  sourceReviewed?: string;
}

export const FIRST_AID: FirstAidCase[] = [
  {
    id: "severe-bleeding", ar: "نزيف شديد", en: "Severe bleeding",
    keywords: ["نزيف", "جرح", "دم", "bleeding", "cut", "wound"],
    redFlags: [
      { ar: "الدم بيتدفق ومش واقف بالضغط", en: "Blood keeps flowing despite pressure" },
      { ar: "فقد كتير من الدم أو بيلفظ/دوار", en: "Lots of blood lost, or the person is faint or confused" },
    ],
    steps: [
      { ar: "اضغط بقوة على الجرح بقماش نضيف أو شاش، وبإيدك الاتنين لو لازم.", en: "Press hard on the wound with a clean cloth or gauze, using both hands if needed." },
      { ar: "سيب القماش في مكانه وضيف طبقة فوقه لو اتشرّب. متشيلوش.", en: "Leave the cloth in place; add another layer on top if it soaks through. Do not remove it." },
      { ar: "لو الجرح في إيد أو رجل، ارفعها أعلى من مستوى القلب وانت لسه بتضغط.", en: "If the wound is on a limb, raise it above heart level while you keep pressing." },
      { ar: "لف رباط ضاغط فوق الشاش، بس مش لدرجة تقطع الدورة (لو الصوابع بردت أو ازرقت خففه).", en: "Wrap a bandage firmly over the dressing, but not so tight it cuts circulation (loosen if fingers turn cold or blue)." },
      { ar: "غطّيه ودفّيه، وراقب التنفس لحد ما الإسعاف يوصل.", en: "Cover and keep the person warm, and watch their breathing until help arrives." },
    ],
    source: "MedlinePlus · Bleeding",
    sourceUrl: "https://medlineplus.gov/ency/article/000045.htm",
    sourceReviewed: "2025-10-14",
  },
  {
    id: "burns", ar: "حروق", en: "Burns",
    keywords: ["حرق", "حرقان", "بخار", "زيت", "burn", "scald"],
    redFlags: [
      { ar: "الحرق كبير أو عميق أو في الوش أو الإيد أو المفاصل أو المنطقة الحساسة", en: "Large or deep burn, or one on the face, hands, joints or genitals" },
      { ar: "الجلد بقى أبيض أو متفحم أو مفيش إحساس فيه", en: "Skin is white, charred, or has no feeling" },
      { ar: "الحرق بسبب كهربا أو كيماويات أو استنشاق دخان", en: "Burn from electricity, chemicals, or smoke inhalation" },
    ],
    steps: [
      { ar: "شيل الحرق من المصدر، وشيل الهدوم والحلي اللي حواليه (مش اللي لازق في الجلد).", en: "Stop the burning, and remove clothing and jewellery near the area (not anything stuck to the skin)." },
      { ar: "برّد بماء جاري فاتر لمدة 20 دقيقة. ممنوع تلج ولا معجون أسنان ولا زيت.", en: "Cool with cool running water for 20 minutes. No ice, toothpaste or oils." },
      { ar: "غطّي الحرقتين بغلاف بلاستيك نضيف أو قماش نضيف مش وبر.", en: "Cover the burn loosely with clean cling film or a clean non-fluffy cloth." },
      { ar: "متفتحش الفقاعات، وادّي مسكن لو الشخص قادر يبلع.", en: "Do not pop blisters, and give a painkiller if the person can swallow." },
    ],
    source: "MedlinePlus · Burns",
    sourceUrl: "https://medlineplus.gov/ency/article/000030.htm",
    sourceReviewed: "2026-04-09",
  },
  {
    id: "choking-adult", ar: "غصة / اختناق (بالغ)", en: "Choking (adult)",
    keywords: ["غصة", "اختناق", "بلع", "choking", "airway"],
    redFlags: [
      { ar: "مش قادر يتنفس أو يتكلم أو يكح، وبيمسك زوره", en: "Cannot breathe, speak or cough, and is clutching the throat" },
      { ar: "بقى أزرق أو فقد الوعي", en: "Turning blue or becoming unconscious" },
    ],
    steps: [
      { ar: "لو بيقدر يكح بقوة، سيبه يكح وشجعه. متدخلش.", en: "If they can cough strongly, let them cough and encourage it. Do not intervene." },
      { ar: "لو مش قادر: اتصل بالطوارئ، وادّي 5 ضربات على الظهر بين الكتفين.", en: "If they cannot: call emergency services, then give 5 back blows between the shoulder blades." },
      { ar: "لو لسه: 5 ضغطات على البطن فوق السرة (مناورة هايمليك). كرر 5 و5.", en: "If still choking: 5 abdominal thrusts just above the navel (Heimlich). Alternate 5 and 5." },
      { ar: "لو فقد الوعي: نزّله على الأرض وابدأ إنعاش قلبي فورًا.", en: "If they become unconscious: lower them to the floor and start CPR immediately." },
      { ar: "بعد ما تخرج الحاجة، لازم يروح يستشير طبيب لأن الضغطات ممكن تأذي.", en: "After the object comes out, they should still see a doctor because thrusts can cause injury." },
    ],
    source: "MedlinePlus · Choking (adult or child over 1 year)",
    sourceUrl: "https://medlineplus.gov/ency/article/000049.htm",
    sourceReviewed: "2026-02-10",
  },
  {
    id: "cpr-adult", ar: "إنعاش قلبي (بالغ)", en: "CPR (adult)",
    keywords: ["إنعاش", "قلب", "cpr", "تنفس صناعي", "غيبوبة"],
    redFlags: [
      { ar: "مش مستجيب ومش بيتنفس طبيعي (أو مفيش تنفس خالص)", en: "Not responding and not breathing normally (or not breathing at all)" },
    ],
    steps: [
      { ar: "اتصل بالطوارئ (أو خلّي حد يتصل) واطلب جهاز صدمات (AED) لو موجود.", en: "Call emergency services (or have someone call) and ask for an AED if there is one." },
      { ar: "افرد الشخص على ظهره على أرض ناشفة، وحط كعب إيدك في نص الصدر.", en: "Lay the person flat on their back on a firm surface, and place the heel of your hand in the centre of the chest." },
      { ar: "اضغط 30 ضغطة بعمق 5-6 سم وبسرعة 100-120 في الدقيقة.", en: "Do 30 compressions 5-6 cm deep at 100-120 per minute." },
      { ar: "لو متدرب: نفسين صناعيين، وكرر 30 ضغطة و2 نفس. لو مش متدرب: كمّل ضغط بس.", en: "If trained: 2 rescue breaths, then repeat 30 compressions and 2 breaths. If not trained: keep doing compressions only." },
      { ar: "كمّل لحد ما الإسعاف يوصل أو الشخص يستجيب أو تتعب. بدّل مع حد تاني كل دقيقتين.", en: "Continue until help arrives, the person responds, or you are exhausted. Swap with someone every 2 minutes." },
      { ar: "لو الجهاز (AED) وصل، شغّله وامشي على تعليماته الصوتية.", en: "If an AED arrives, turn it on and follow its spoken prompts." },
    ],
    source: "MedlinePlus · CPR",
    sourceUrl: "https://medlineplus.gov/ency/article/000010.htm",
    sourceReviewed: "2026-02-10",
  },
  {
    id: "choking-infant", ar: "غصة (رضيع)", en: "Choking (infant)",
    keywords: ["غصة", "رضيع", "طفل", "choking", "infant", "baby"],
    redFlags: [
      { ar: "الرضيع مش قادر يبكي أو يتنفس، أو بقى أزرق أو مرتخي", en: "The infant cannot cry or breathe, is blue or limp" },
    ],
    steps: [
      { ar: "اتصل بالطوارئ فورًا، وحط الرضيع على ساعدك ووشه لتحت.", en: "Call emergency services, then lay the infant face-down along your forearm." },
      { ar: "5 ضربات خفيفة بين الكتفين بكعب إيدك.", en: "Give 5 firm back blows between the shoulder blades with the heel of your hand." },
      { ar: "اقلبه على ظهره وادّي 5 ضغطات على الصدر بإصبعين.", en: "Turn them face-up and give 5 chest thrusts with two fingers." },
      { ar: "كرر 5 و5 لحد ما الحاجة تخرج أو يوصل الإسعاف. متحاولش تطلّعها بصوابعك لو مش شايفها.", en: "Alternate 5 and 5 until the object clears or help arrives. Do not blind-sweep with your fingers." },
    ],
    source: "MedlinePlus · Choking (infant under 1 year)",
    sourceUrl: "https://medlineplus.gov/ency/article/000048.htm",
    sourceReviewed: "2026-02-10",
  },
  {
    id: "fainting", ar: "إغماء / دوار", en: "Fainting",
    keywords: ["إغماء", "دوار", "هبوط", "faint", "dizzy"],
    redFlags: [
      { ar: "مش راجع للوعي في دقيقة، أو التنفس مش طبيعي", en: "Not waking within a minute, or breathing is not normal" },
      { ar: "إغماء مع ألم صدر أو ضربات قلب سريعة أو تشنجات", en: "Fainting with chest pain, racing heart or seizure" },
    ],
    steps: [
      { ar: "نزّله على الأرض وارفع رجليه 20-30 سم.", en: "Lay the person down and raise their legs 20-30 cm." },
      { ar: "فكّ الهدوم الضيقة ووفّر هوا، ومتزوّدش عليه مية وهو مش واعي.", en: "Loosen tight clothing, give them air, and do not give anything by mouth while unconscious." },
      { ar: "لو رجع للوعي: خليه نايم شوية، وبعدها يقوم بالراحة ويشرب مية.", en: "If they wake: let them stay lying down a while, then sit up slowly and sip water." },
      { ar: "لو مش راجع للوعي بس بيتنفس: حطه في وضع الإفاقة على جنبه وراقبه.", en: "If still unconscious but breathing: put them in the recovery position on their side and monitor." },
    ],
    source: "MedlinePlus · Fainting",
    sourceUrl: "https://medlineplus.gov/ency/article/003092.htm",
    sourceReviewed: "2025-05-19",
  },
  {
    id: "nosebleed", ar: "نزيف الأنف", en: "Nosebleed",
    keywords: ["نزيف", "أنف", "nosebleed", "epistaxis"],
    redFlags: [
      { ar: "نزيف استمر أكتر من 20 دقيقة بالضغط", en: "Bleeding continues after 20 minutes of pressure" },
      { ar: "نزيف بعد ضربة قوية على الراس، أو مع دوار شديد", en: "Bleeding after a hard blow to the head, or with severe dizziness" },
    ],
    steps: [
      { ar: "اقعد واميل لقدام (مش لورا) عشان الدم ما ينزلش على الزور.", en: "Sit and lean forward (not back) so blood does not run down the throat." },
      { ar: "اضغط على الجزء الطري من الأنف (تحت العضم) لمدة 10-15 دقيقة من غير ما تسيب.", en: "Pinch the soft part of the nose (below the bone) for 10-15 minutes without releasing." },
      { ar: "تنفس من بقك، وحط كمادة باردة على الجبهة أو الرقبة.", en: "Breathe through your mouth and put a cold pack on the forehead or neck." },
      { ar: "بعد ما يقف، متبصمش ولا تنفّخ من أنفك ولا تشيل الجلطة لبقية اليوم.", en: "After it stops, do not blow or pick your nose for the rest of the day." },
    ],
    source: "MedlinePlus · Nosebleed",
    sourceUrl: "https://medlineplus.gov/ency/article/003106.htm",
    sourceReviewed: "2025-07-28",
  },
  {
    id: "seizure", ar: "تشنجات / صرع", en: "Seizure",
    keywords: ["تشنج", "صرع", "seizure", "convulsion"],
    redFlags: [
      { ar: "التشنج استمر أكتر من 5 دقايق أو تكرر ورا بعض", en: "The seizure lasts more than 5 minutes or repeats" },
      { ar: "أول تشنجة في حياته، أو حصل في المية أو بعد إصابة راس", en: "First-ever seizure, or one in water or after a head injury" },
      { ar: "مش رجع للوعي بعد ما التشنج وقف", en: "Does not regain consciousness after it stops" },
    ],
    steps: [
      { ar: "شيل الحاجات الصلبة من حواليه وحط حاجة طرية تحت راسه.", en: "Clear hard objects away and cushion the head." },
      { ar: "متمسكش الشخص ومتحطش أي حاجة في بقّه. متحاولش تسقيه.", en: "Do not restrain the person or put anything in their mouth. Do not give anything to drink." },
      { ar: "احسب الوقت من أول التشنج، وفكّ الهدوم الضيقة حوالين الرقبة.", en: "Time the seizure from the start, and loosen anything tight around the neck." },
      { ar: "بعد ما يخلص، حطه على جنبه في وضع الإفاقة وراقب التنفس لحد ما يبقى واعي تمامًا.", en: "When it stops, roll them onto their side in the recovery position and watch breathing until fully awake." },
    ],
    source: "MedlinePlus · Seizures",
    sourceUrl: "https://medlineplus.gov/ency/article/003200.htm",
    sourceReviewed: "2025-04-16",
  },
  {
    id: "poisoning", ar: "تسمم", en: "Poisoning",
    keywords: ["تسمم", "سم", "كلور", "دوا زيادة", "poison", "overdose"],
    redFlags: [
      { ar: "فقد وعي أو تشنج أو صعوبة تنفس", en: "Unconsciousness, seizure or trouble breathing" },
      { ar: "بلع مادة كاوية (كلور، منظفات، بترول)", en: "Swallowed a corrosive (bleach, cleaners, petrol)" },
    ],
    steps: [
      { ar: "اتصل بالطوارئ أو مركز السموم فورًا، وخلّي العلبة أو صورة المادة قدامك.", en: "Call emergency services or a poison centre right away, and keep the container or a photo of it with you." },
      { ar: "متخليش الشخص يستفرغ إلا لو الطبيب قال كده.", en: "Do not make the person vomit unless a doctor tells you to." },
      { ar: "لو المادة على الجلد أو العين: اغسل بماء جاري 15-20 دقيقة.", en: "If the substance is on skin or in the eye: rinse with running water for 15-20 minutes." },
      { ar: "لو استنشق غاز أو دخان: طلّعه للهوا النضيف واتصل بالطوارئ.", en: "If fumes were inhaled: move them to fresh air and call emergency services." },
    ],
    source: "MedlinePlus · Poisoning first aid",
    sourceUrl: "https://medlineplus.gov/ency/article/007579.htm",
    sourceReviewed: "2025-01-08",
  },
  {
    id: "snake-bite", ar: "لدغة ثعبان", en: "Snake bite",
    keywords: ["ثعبان", "لدغة", "snake", "bite"],
    redFlags: [
      { ar: "أي لدغة ثعبان = حالة طوارئ، خصوصًا لو في تورم أو نزيف أو صعوبة تنفس", en: "Any snake bite is an emergency, especially with swelling, bleeding or trouble breathing" },
    ],
    steps: [
      { ar: "خلّي الشخص هادي وساكن تمامًا، والحركة بتسرّع انتشار السم.", en: "Keep the person calm and still; movement spreads venom faster." },
      { ar: "شيل الحلي والهدوم الضيقة من العضو المصاب قبل ما يتورم.", en: "Remove rings and tight clothing from the limb before it swells." },
      { ar: "ثبّت العضو في نفس مستوى الجسم بجبيرة مؤقتة، من غير ما تربطه بقوة.", en: "Splint the limb at the same level as the body, without a tight bandage." },
      { ar: "متعملش شق ولا تحاول تمص السم، ومتحطش تلج.", en: "Do not cut the wound, try to suck out venom, or apply ice." },
      { ar: "روح أقرب مستشفى فيه أمصال فورًا، ولو ممكن خد صورة للثعبان من بعيد.", en: "Get to the nearest hospital with antivenom immediately; photograph the snake from a distance if safe." },
    ],
    source: "MedlinePlus · Snake bites",
    sourceUrl: "https://medlineplus.gov/ency/article/000031.htm",
    sourceReviewed: "2025-10-14",
  },
  {
    id: "scorpion-sting", ar: "لدغة عقرب", en: "Scorpion sting",
    keywords: ["عقرب", "لدغة", "scorpion", "sting"],
    redFlags: [
      { ar: "طفل صغير أو مسن، أو ألم شديد أو تنميل أو صعوبة تنفس", en: "A small child or older adult, or severe pain, numbness or trouble breathing" },
    ],
    steps: [
      { ar: "اغسل المكان بماء وصابون.", en: "Wash the area with soap and water." },
      { ar: "حط كمادة باردة 10-15 دقيقة لتخفيف الألم.", en: "Apply a cold pack for 10-15 minutes to ease pain." },
      { ar: "ادّي مسكن حسب التعليمات، وارفع العضو المصاب.", en: "Give a painkiller as directed and keep the limb raised." },
      { ar: "لو الأعراض زادت أو الشخص طفل/مسن: روح المستشفى فورًا.", en: "If symptoms worsen, or the person is a child or older adult: go to hospital right away." },
    ],
    source: "MedlinePlus · Scorpions",
    sourceUrl: "https://medlineplus.gov/ency/article/002850.htm",
    sourceReviewed: "2025-07-01",
  },
  {
    id: "allergic-reaction", ar: "حساسية شديدة / لسعة", en: "Severe allergy / sting",
    keywords: ["حساسية", "لسعة", "نحلة", "تورم", "allergy", "anaphylaxis", "bee"],
    redFlags: [
      { ar: "تورم في الوش أو اللسان أو الزور، أو صعوبة تنفس أو صفير", en: "Swelling of the face, tongue or throat, or trouble breathing or wheezing" },
      { ar: "دوار شديد أو طفح منتشر بعد لسعة أو دوا أو أكل", en: "Severe dizziness or a spreading rash after a sting, medicine or food" },
    ],
    steps: [
      { ar: "لو عنده قلم أدرينالين (EpiPen) موصوف له: احقنه في الفخذ الخارجي فورًا واتصل بالطوارئ.", en: "If they have a prescribed adrenaline auto-injector: use it in the outer thigh immediately and call emergency services." },
      { ar: "خلّيه نايم وارفع رجليه، ومتقومهوش فجأة.", en: "Lay them down with legs raised, and do not sit them up suddenly." },
      { ar: "لو التنفس وقف، ابدأ إنعاش قلبي.", en: "If breathing stops, start CPR." },
      { ar: "لللسعة العادية: شيل الإبرة بظهر ظفرك، اغسل، وحط كمادة باردة.", en: "For an ordinary sting: scrape out the stinger, wash, and apply a cold pack." },
    ],
    source: "MedlinePlus · Anaphylaxis",
    sourceUrl: "https://medlineplus.gov/ency/article/000844.htm",
    sourceReviewed: "2026-01-20",
  },
  {
    id: "sprain", ar: "التواء / شد عضلي", en: "Sprain / strain",
    keywords: ["التواء", "شد", "كاحل", "sprain", "strain", "ankle"],
    redFlags: [
      { ar: "تشوّه واضح في المفصل، أو مش قادر يحط وزن خالص، أو تنميل", en: "Obvious deformity, cannot bear weight at all, or numbness" },
    ],
    steps: [
      { ar: "راحة: وقف الحركة والرياضة على العضو المصاب.", en: "Rest: stop activity on the injured limb." },
      { ar: "تلج: كمادة باردة 15-20 دقيقة كل ساعتين، ملفوفة في قماش.", en: "Ice: cold pack for 15-20 minutes every 2 hours, wrapped in cloth." },
      { ar: "ضغط: رباط مرن مش محكم، وارفع العضو أعلى من القلب.", en: "Compress with an elastic bandage (not tight) and elevate above heart level." },
      { ar: "لو الألم أو التورم شديد أو ما تحسنش في يومين، اعرض على طبيب.", en: "If pain or swelling is severe or not improving in two days, see a doctor." },
    ],
    source: "MedlinePlus · Sprains",
    sourceUrl: "https://medlineplus.gov/ency/article/000041.htm",
    sourceReviewed: "2025-04-01",
  },
  {
    id: "fracture", ar: "كسر مشتبه", en: "Suspected fracture",
    keywords: ["كسر", "عضم", "fracture", "broken bone"],
    redFlags: [
      { ar: "العضم باين أو الجرح مفتوح فوق الكسر", en: "Bone is visible or there is an open wound over the break" },
      { ar: "تنميل أو شحوب أو برودة تحت مكان الكسر", en: "Numbness, pale or cold skin below the injury" },
    ],
    steps: [
      { ar: "متحاولش تعدّل العضم ولا ترجّعه لمكانه.", en: "Do not try to straighten or realign the bone." },
      { ar: "ثبّت العضو زي ما هو بجبيرة مؤقتة (مجلة، خشبة) واربط فوق وتحت الكسر.", en: "Splint the limb as it is (magazine, board), tying above and below the break." },
      { ar: "حط تلج ملفوف في قماش فوق الجبيرة لتخفيف الألم والتورم.", en: "Put a wrapped cold pack over the splint to reduce pain and swelling." },
      { ar: "لو الكسر في الرجل أو الحوض، متحركش الشخص واستنى الإسعاف.", en: "For a leg or pelvic fracture, do not move the person; wait for the ambulance." },
    ],
    source: "MedlinePlus · Broken bone",
    sourceUrl: "https://medlineplus.gov/ency/article/000001.htm",
    sourceReviewed: "2026-01-14",
  },
  {
    id: "chest-pain", ar: "ألم في الصدر", en: "Chest pain",
    keywords: ["صدر", "قلب", "ألم", "chest", "heart attack"],
    redFlags: [
      { ar: "ألم ضاغط في نص الصدر، أو بينتشر للدراع أو الفك أو الضهر، مع عرق أو غثيان أو ضيق نفس", en: "Pressing chest pain spreading to the arm, jaw or back, with sweating, nausea or breathlessness" },
    ],
    steps: [
      { ar: "اتصل بالطوارئ فورًا. متوصّلش الشخص بنفسك لو ممكن تستنى الإسعاف.", en: "Call emergency services immediately. Do not drive yourself if an ambulance can come." },
      { ar: "خلّيه في راحة تامة، نص جسمه مايل شوية، وفكّ الهدوم الضيقة.", en: "Keep them fully at rest, sitting slightly upright, and loosen tight clothing." },
      { ar: "لو عنده دوا للقلب موصوف له (زي حبة تحت اللسان)، ساعده ياخده.", en: "If they have prescribed heart medicine (such as a tablet under the tongue), help them take it." },
      { ar: "لو فقد الوعي ووقف التنفس، ابدأ إنعاش قلبي فورًا.", en: "If they become unresponsive and stop breathing, start CPR immediately." },
    ],
    source: "MedlinePlus · Heart attack first aid",
    sourceUrl: "https://medlineplus.gov/ency/article/000063.htm",
    sourceReviewed: "2024-10-07",
  },
  {
    id: "low-sugar", ar: "هبوط السكر", en: "Low blood sugar",
    keywords: ["سكر", "هبوط", "سكري", "hypoglycemia", "diabetes"],
    redFlags: [
      { ar: "فقد الوعي أو مش قادر يبلع أو بيتشنج", en: "Unconscious, unable to swallow, or seizing" },
    ],
    steps: [
      { ar: "لو واعي وقادر يبلع: ادّيه 15-20 جرام سكر سريع (نص كوباية عصير أو 3 ملاعق سكر في مية).", en: "If awake and able to swallow: give 15-20 g of fast sugar (half a glass of juice, or 3 spoons of sugar in water)." },
      { ar: "استنى 15 دقيقة وجرّب السكر تاني، وكرر لو لسه واطي.", en: "Wait 15 minutes, recheck blood sugar, and repeat if still low." },
      { ar: "بعد ما يتحسن، ادّيه أكل فيه نشويات عشان ما يهبطش تاني.", en: "Once better, give a starchy snack so it does not drop again." },
      { ar: "لو مش واعي: متحطش حاجة في بقّه، حطه على جنبه واتصل بالطوارئ.", en: "If unconscious: put nothing in the mouth, roll them on their side and call emergency services." },
    ],
    source: "MedlinePlus · Low blood sugar self-care",
    sourceUrl: "https://medlineplus.gov/ency/article/000085.htm",
    sourceReviewed: "2025-07-25",
  },
  {
    id: "asthma", ar: "نوبة ربو / ضيق نفس", en: "Asthma attack",
    keywords: ["ربو", "ضيق نفس", "صفير", "asthma", "breathless"],
    redFlags: [
      { ar: "مش قادر يكمل جملة، أو شفايفه بقت زرقة، أو البخاخ ما جابش نتيجة", en: "Cannot finish a sentence, lips turning blue, or the inhaler is not helping" },
    ],
    steps: [
      { ar: "خلّيه يقعد منتصب ويميل لقدام شوية، وفكّ الهدوم الضيقة.", en: "Sit them upright, leaning slightly forward, and loosen tight clothing." },
      { ar: "ساعده ياخد بخة من بخاخ التوسيع (الموسع) كل 30-60 ثانية لحد 10 بخات، بجهاز التنفس (spacer) لو موجود.", en: "Help them take a puff of their reliever inhaler every 30-60 seconds up to 10 puffs, ideally with a spacer." },
      { ar: "لو ما تحسنش بعد 10 دقايق أو زاد التعب، اتصل بالطوارئ.", en: "If no improvement after 10 minutes or they worsen, call emergency services." },
      { ar: "طمّنه وخلّيه يتنفس ببطء من أنفه، وابعد أي حاجة بتضايقه (دخان، عطر).", en: "Reassure them, encourage slow nose breathing, and remove triggers (smoke, perfume)." },
    ],
    source: "MedlinePlus · Breathing difficulties first aid",
    sourceUrl: "https://medlineplus.gov/ency/article/000007.htm",
    sourceReviewed: "2025-01-08",
  },
  {
    id: "heat-stroke", ar: "ضربة شمس / إنهاك حراري", en: "Heat stroke / heat exhaustion",
    keywords: ["شمس", "حرارة", "حر", "heat", "heatstroke"],
    redFlags: [
      { ar: "حرارة عالية + جلد سخن وجاف + تشوش أو فقدان وعي = ضربة شمس، طوارئ فورًا", en: "High temperature with hot dry skin and confusion or unconsciousness = heat stroke, an emergency" },
    ],
    steps: [
      { ar: "نقله لمكان بارد وظل فورًا، وفكّ الهدوم الزيادة.", en: "Move them to shade or a cool place and remove extra clothing." },
      { ar: "برّد الجسم: مية فاترة على الجلد، مروحة، وكمادات في الرقبة والإبط والفخذ.", en: "Cool the body: cool water on the skin, a fan, and cold packs at neck, armpits and groin." },
      { ar: "لو واعي: مية بشويش مع رشة ملح/أملاح تعويض.", en: "If conscious: sip water, with an oral rehydration solution if available." },
      { ar: "متكملش مجهود في نفس اليوم، ولو الأعراض ما راحتش في 30 دقيقة اطلب مساعدة.", en: "No more exertion that day, and seek help if symptoms do not ease within 30 minutes." },
    ],
    source: "MedlinePlus · Heat emergencies",
    sourceUrl: "https://medlineplus.gov/ency/article/000056.htm",
    sourceReviewed: "2025-10-14",
  },
];

export const CASE_BY_ID = new Map(FIRST_AID.map((item) => [item.id, item]));

/** أرقام الطوارئ: مصر أولًا، وبعدها أشهر الدول */
export const EMERGENCY_NUMBERS: { code: string; ar: string; en: string; number: string }[] = [
  { code: "EG", ar: "مصر — إسعاف", en: "Egypt — ambulance", number: "123" },
  { code: "EG", ar: "مصر — شرطة", en: "Egypt — police", number: "122" },
  { code: "EG", ar: "مصر — مطافئ", en: "Egypt — fire", number: "180" },
  { code: "SA", ar: "السعودية — إسعاف", en: "Saudi Arabia — ambulance", number: "997" },
  { code: "AE", ar: "الإمارات — إسعاف", en: "UAE — ambulance", number: "998" },
  { code: "KW", ar: "الكويت — طوارئ", en: "Kuwait — emergency", number: "112" },
  { code: "QA", ar: "قطر — إسعاف", en: "Qatar — ambulance", number: "999" },
  { code: "JO", ar: "الأردن — طوارئ", en: "Jordan — emergency", number: "911" },
  { code: "INT", ar: "أوروبا وأغلب الدول — طوارئ", en: "Europe and many countries — emergency", number: "112" },
  { code: "US", ar: "أمريكا — طوارئ", en: "US — emergency", number: "911" },
];
