/* Al-Rimal Duel — curated card pool.
 *
 * Curation rules (good-faith, not a fatwa):
 *  - No deities, demigods, "god cards", or anything given divine status (tawhid).
 *  - No shirk: no worship, invocation of the dead/saints, idols, altars, talismans.
 *  - No magic, sorcery, curses, fortune-telling, astrology, occult symbols.
 *  - No demons, devils, jinn, undead/necromancy, angels or prophets.
 *  - No alcohol, gambling, interest/riba, pork, dogs, or sexualized imagery.
 *  - No crosses, pentagrams, trinity motifs, or religious figures.
 *  - Art is abstract silhouette emblems only, no faces.
 *  - "Spell/Trap" renamed "Technique/Response"; "Graveyard" renamed "Archive".
 *  - No sacrifice/tribute costs: every monster is called by its own condition.
 */
(function (root) {
  'use strict';

  var ART = {
    warrior:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 8 84 21v27c0 19-14 33-34 41C30 81 16 67 16 48V21z"/><path class="cut" d="M62 22c6 4 10 8 10 8s-6 3-11 3c-1 7-1 17 1 26-3 2-7 2-10 0 2-9 2-19 1-26-5 0-11-3-11-3s4-4 10-8c3-2 7-2 10 0z"/></svg>',
    beast:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M14 66c0-10 8-18 19-18h13l9-9 4 5-5 8h7c9 0 16 7 16 16v5H66v11h-8V73H38v11h-8V73h-8z"/><path d="M20 46c-4-5-7-11-6-15 4 1 9 4 12 8z"/><path d="M78 48c4-4 8-6 10-5 0 4-2 8-6 11z"/></svg>',
    machine:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M44 8h12l2 10 8 3 9-6 8 8-6 9 3 8 10 2v12l-10 2-3 8 6 9-8 8-9-6-8 3-2 10H44l-2-10-8-3-9 6-8-8 6-9-3-8-10-2V42l10-2 3-8-6-9 8-8 9 6 8-3z"/><circle class="cut" cx="50" cy="50" r="12"/></svg>',
    plant:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M46 92h8V52h-8z"/><path d="M50 50c-4-12-14-20-26-22 4 12 12 20 22 24z"/><path d="M50 50c4-12 14-20 26-22-4 12-12 20-22 24z"/><path d="M50 52c-2-14 2-26 10-34 4 12 2 26-6 36z"/><path d="M50 52c2-14-2-26-10-34-4 12-2 26 6 36z"/></svg>',
    rock:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M10 80 30 32l20 12 12-22 28 58z"/><path class="cut" d="M40 64l11-7 7 11-11 7z"/></svg>',
    aqua:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M6 62c8-8 14-8 22 0s14 8 22 0 14-8 22 0 12 8 18 2v11c-6 6-10 6-18 0s-14-8-22 0-14 8-22 0-14-8-22 0z"/><path d="M38 40c8-7 21-7 28 2-7 9-20 9-28 2z"/><path d="M66 42l16-9-3 16z"/></svg>',
    bird:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 54c-6-12-20-20-38-18 10 6 18 14 24 26 4 8 10 12 14 12s10-4 14-12c6-12 14-20 24-26-18-2-32 6-38 18z"/><path d="M46 66h8l-4 18z"/></svg>',
    dino:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M18 76c0-8 6-14 14-14h20c4 0 6-4 6-10V32c0-9 4-15 10-15s10 6 10 15v14c0 8 4 12 8 16 3 3 4 6 4 10v8h-8V70H44v10h-8V70h-8v10h-8z"/></svg>',
    insect:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 28c10 0 18 8 18 20 0 16-8 26-18 26S32 64 32 48c0-12 8-20 18-20z"/><path d="M50 28V16m0 0-8-8m8 8 8-8" stroke="currentColor" stroke-width="4" fill="none"/><path d="M32 48H14m18 12H16m52-12h18M68 60h16" stroke="currentColor" stroke-width="4" fill="none"/></svg>',
    thunder:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M56 4 22 56h20l-6 40 38-58H52z"/></svg>',
    pyro:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6c8 14 22 22 22 40 0 8-4 14-8 18 0-8-4-12-8-16 2 10-2 18-8 24-4 4-8 8-8 14-8-6-14-16-14-28C26 36 42 30 50 6z"/></svg>',
    reptile:
      '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M14 64c0-6 5-10 12-10h26l10-8 6 4-6 8h8c6 0 10 4 10 10s-4 10-10 10H64l14 14H66L50 78H26c-7 0-12-4-12-14z"/></svg>'
  };

  var CARDS = {
    /* ---------------- Normal monsters ---------------- */
    'desert-scout': {
      name: 'كشّاف الصحراء', type: 'monster', race: 'Warrior', attribute: 'EARTH',
      level: 3, atk: 1200, def: 800, art: 'warrior', upgrade: 'saber-captain',
      text: 'دليل لا يَكلّ، يعرف كل كثيب وبئر جفّت. ترقية: استدعِ قائد السيف من يدك فوق هذه البطاقة.'
    },
    'steppe-rider': {
      name: 'فارس السهوب', type: 'monster', race: 'Warrior', attribute: 'WIND',
      level: 4, atk: 1600, def: 1000, art: 'warrior',
      text: 'سريع في السهول المفتوحة، لا يتأخر عن الصف.'
    },
    'iron-sentry': {
      name: 'حارس الحديد', type: 'monster', race: 'Machine', attribute: 'EARTH',
      level: 4, atk: 1000, def: 1800, art: 'machine', upgrade: 'steel-colossus',
      text: 'حارس صامت لا يغادر موقعه. ترقية: استدعِ عملاق الفولاذ من يدك فوق هذه البطاقة.'
    },
    'palm-guardian': {
      name: 'حامي النخيل', type: 'monster', race: 'Plant', attribute: 'EARTH',
      level: 3, atk: 800, def: 1600, art: 'plant', upgrade: 'cedar-giant',
      text: 'راسخ الجذور، يقف في وجه ريح الصحراء. ترقية: استدعِ عملاق الأرز من يدك فوق هذه البطاقة.'
    },
    'river-turtle': {
      name: 'سلحفاة النهر', type: 'monster', race: 'Aqua', attribute: 'WATER',
      level: 3, atk: 900, def: 1500, art: 'aqua',
      text: 'تحمل سكينة التيار على ظهرها.'
    },
    'sand-golem': {
      name: 'غول الرمل', type: 'monster', race: 'Rock', attribute: 'EARTH',
      level: 4, atk: 1500, def: 1300, art: 'rock', cargoEffect: 'cargoDraw', upgrade: 'mountain-titan',
      text: 'صُوِّر من صبر الصحراء نفسه. شحن: أنفق الحِمل لتسحب بطاقة. ترقية: استدعِ عملاق الجبل من يدك فوق هذه البطاقة.'
    },
    'copper-falcon': {
      name: 'صقر النحاس', type: 'monster', race: 'Winged Beast', attribute: 'WIND',
      level: 3, atk: 1300, def: 900, art: 'bird', upgrade: 'storm-roc',
      text: 'ظلّه يعلّم أهل الطريق الساعة. ترقية: استدعِ طائر العاصفة من يدك فوق هذه البطاقة.'
    },
    'canyon-ram': {
      name: 'كبش الوادي', type: 'monster', race: 'Beast', attribute: 'EARTH',
      level: 4, atk: 1400, def: 1200, art: 'beast', cargoEffect: 'cargoDestroyDefense', upgrade: 'grand-dune-wyrm',
      text: 'ثابت القدم على أضيق حافة. شحن: أنفق الحِمل لتدمير أقوى وحش في وضع الدفاع. ترقية: استدعِ تنّين الكثبان الأعظم من يدك فوق هذه البطاقة.'
    },
    'granite-tortoise': {
      name: 'سلحفاة الجرانيت', type: 'monster', race: 'Rock', attribute: 'EARTH',
      level: 4, atk: 0, def: 2000, art: 'rock', cargoEffect: 'cargoHeal',
      text: 'جدار يمشي، على مهل. شحن: أنفق الحِمل لتستعيد 800 نقطة حياة.'
    },
    'bronze-ox': {
      name: 'ثور البرونز', type: 'monster', race: 'Beast', attribute: 'EARTH',
      level: 4, atk: 1700, def: 1000, art: 'beast', cargoEffect: 'cargoBurn',
      text: 'راسخ وقوي، لا يُزحزَح. شحن: أنفق الحِمل لتلحق 500 ضرر.'
    },
    'harbor-crane': {
      name: 'كركي الميناء', type: 'monster', race: 'Winged Beast', attribute: 'WATER',
      level: 3, atk: 1000, def: 1400, art: 'bird',
      text: 'يراقب الأرصفة واقفًا على ساق واحدة.'
    },
    'dune-lizard': {
      name: 'ضبّ الكثيب', type: 'monster', race: 'Reptile', attribute: 'EARTH',
      level: 3, atk: 1100, def: 1100, art: 'reptile',
      text: 'يختبئ تحت الرمل حتى يمرّ الحر.'
    },
    'reed-warden': {
      name: 'حارس القصب', type: 'monster', race: 'Plant', attribute: 'WATER',
      level: 2, atk: 700, def: 1200, art: 'plant',
      text: 'الخازن الهادئ للأهوار.'
    },
    'beacon-beetle': {
      name: 'جُعل المِنارة', type: 'monster', race: 'Insect', attribute: 'LIGHT',
      level: 2, atk: 600, def: 1000, art: 'insect',
      text: 'صدفته تتوهّج هدوءًا عند الغروب.'
    },
    'spark-hare': {
      name: 'أرنب الشرارة', type: 'monster', race: 'Beast', attribute: 'LIGHT',
      level: 2, atk: 800, def: 600, art: 'beast',
      text: 'أسرع من أن تدركه العاصفة.'
    },
    'storm-kite': {
      name: 'حدأة العاصفة', type: 'monster', race: 'Winged Beast', attribute: 'WIND',
      level: 4, atk: 1500, def: 1200, art: 'bird',
      text: 'تركب الريح قبل أن يصل المطر.'
    },
    'kiln-golem': {
      name: 'غول الأتون', type: 'monster', race: 'Machine', attribute: 'FIRE',
      level: 3, atk: 1200, def: 1000, art: 'machine',
      text: 'طُبِع في الأتون، وبرُد في الرمل.'
    },

    /* ---------------- Effect monsters ---------------- */
    'caravan-guide': {
      name: 'دليل القافلة', type: 'monster', race: 'Warrior', attribute: 'EARTH',
      level: 4, atk: 1300, def: 1000, art: 'warrior', effect: 'draw1',
      text: 'عند إنزال هذه البطاقة: اسحب بطاقة واحدة.'
    },
    'field-medic': {
      name: 'مسعِف الميدان', type: 'monster', race: 'Warrior', attribute: 'LIGHT',
      level: 3, atk: 900, def: 1200, art: 'warrior', effect: 'heal500',
      text: 'عند إنزال هذه البطاقة: استعد 500 نقطة حياة.'
    },
    'saber-captain': {
      name: 'قائد السيف', type: 'monster', race: 'Warrior', attribute: 'FIRE',
      level: 4, atk: 1500, def: 1200, art: 'warrior', effect: 'attackBoost500',
      text: 'تزداد قوته 500 هجوم عندما يهاجم.'
    },
    'silent-archer': {
      name: 'الرامي الصامت', type: 'monster', race: 'Warrior', attribute: 'WIND',
      level: 3, atk: 1000, def: 1200, art: 'warrior', effect: 'pierce',
      text: 'نافذ: الضرر الزائد في المعركة ضد وحش في وضع الدفاع يُلحق بخصمك.'
    },
    'shield-bearer': {
      name: 'حامل الدرع', type: 'monster', race: 'Warrior', attribute: 'EARTH',
      level: 3, atk: 600, def: 1900, art: 'warrior', effect: 'teamDef300',
      text: 'وحوشك الأخرى تكسب 300 دفاع.'
    },
    'salvage-crane': {
      name: 'كركي الإنقاذ', type: 'monster', race: 'Machine', attribute: 'WATER',
      level: 4, atk: 1100, def: 1600, art: 'machine', effect: 'drawOnDestroy',
      text: 'عند تدمير هذه البطاقة في المعركة: اسحب بطاقة واحدة.'
    },
    'thorn-vines': {
      name: 'عرائش الشوك', type: 'monster', race: 'Plant', attribute: 'EARTH',
      level: 3, atk: 700, def: 1500, art: 'plant', effect: 'weakenAttacker500',
      text: 'عند مهاجمته، يخسر الوحش المهاجم 500 هجوم في حساب الضرر.'
    },
    'ember-smith': {
      name: 'حدّاد الجمر', type: 'monster', race: 'Pyro', attribute: 'FIRE',
      level: 3, atk: 1100, def: 900, art: 'pyro', effect: 'burn300',
      text: 'عند إنزال هذه البطاقة: ألحق 300 ضرر بخصمك.'
    },
    'tidal-ram': {
      name: 'كبش المدّ', type: 'monster', race: 'Beast', attribute: 'WATER',
      level: 4, atk: 1600, def: 1200, art: 'beast', effect: 'ramToDefense',
      text: 'عند إنزال هذه البطاقة: غيّر وحشًا للخصم إلى وضع الدفاع.'
    },

    /* ---------------- Boss monsters ---------------- */
    'steel-colossus': {
      name: 'عملاق الفولاذ', type: 'monster', race: 'Machine', attribute: 'EARTH',
      level: 5, atk: 2200, def: 1800, art: 'machine',
      text: 'مسبك يمشي من حديد مبرشم.'
    },
    'cedar-giant': {
      name: 'عملاق الأرز', type: 'monster', race: 'Plant', attribute: 'EARTH',
      level: 5, atk: 2000, def: 2200, art: 'plant',
      text: 'أقدم من الطرق حوله.'
    },
    'storm-roc': {
      name: 'طائر العاصفة', type: 'monster', race: 'Winged Beast', attribute: 'WIND',
      level: 5, atk: 2100, def: 1600, art: 'bird', effect: 'destroyDefender',
      text: 'عند إنزاله: دمّر وحشًا واحدًا للخصم في وضع الدفاع.'
    },
    'sunforge-champion': {
      name: 'بطل مشكاة الشمس', type: 'monster', race: 'Warrior', attribute: 'FIRE',
      level: 6, atk: 2300, def: 1900, art: 'warrior', effect: 'teamBoost300',
      text: 'عند إنزاله: تكسب وحوشك 300 هجوم حتى نهاية الدور.'
    },
    'mountain-titan': {
      name: 'عملاق الجبل', type: 'monster', race: 'Rock', attribute: 'EARTH',
      level: 7, atk: 2700, def: 2400, art: 'rock', effect: 'pierce',
      text: 'نافذ: الضرر الزائد في المعركة ضد وحش في وضع الدفاع يُلحق بخصمك.'
    },
    'ironclad-fortress': {
      name: 'حصن الدروع', type: 'monster', race: 'Machine', attribute: 'EARTH',
      level: 8, atk: 2500, def: 3000, art: 'machine', effect: 'indestructible',
      text: 'لا يمكن تدميره في المعركة.'
    },
    'grand-dune-wyrm': {
      name: 'تنّين الكثبان الأعظم', type: 'monster', race: 'Reptile', attribute: 'EARTH',
      level: 7, atk: 2600, def: 2100, art: 'dino', effect: 'burn500',
      text: 'عند إنزاله: ألحق 500 ضرر بخصمك.'
    },

    /* ---------------- Technique cards ---------------- */
    'swift-wind': {
      name: 'ريح سريعة', type: 'technique', art: 'bird', target: 'own',
      effect: 'buffAtk600',
      text: 'استهدف وحشًا واحدًا لك: يكسب 600 هجوم حتى نهاية الدور.'
    },
    'honed-blade': {
      name: 'نصل مصقول', type: 'technique', art: 'warrior', target: 'own',
      effect: 'buffAtk1000',
      text: 'استهدف وحشًا واحدًا لك: يكسب 1000 هجوم حتى نهاية الدور.'
    },
    'iron-guard': {
      name: 'درع الحديد', type: 'technique', art: 'machine', target: 'own',
      effect: 'buffDef800',
      text: 'استهدف وحشًا واحدًا لك: يكسب 800 دفاع ويُغيَّر إلى وضع الدفاع.'
    },
    'rally-cry': {
      name: 'صيحة الحشد', type: 'technique', art: 'warrior', target: null,
      effect: 'teamBuff300',
      text: 'تكسب وحوشك 300 هجوم حتى نهاية الدور.'
    },
    'supply-caravan': {
      name: 'قافلة الإمداد', type: 'technique', art: 'beast', target: null,
      effect: 'draw2',
      text: 'اسحب بطاقتين.'
    },
    'field-repair': {
      name: 'إصلاح الميدان', type: 'technique', art: 'machine', target: null,
      effect: 'heal800',
      text: 'استعد 800 نقطة حياة.'
    },
    'break-formation': {
      name: 'كسر التشكيل', type: 'technique', art: 'warrior', target: 'enemyDefense',
      effect: 'destroyDefense',
      text: 'دمّر وحشًا واحدًا للخصم في وضع الدفاع.'
    },
    'open-road': {
      name: 'الطريق المفتوح', type: 'technique', art: 'beast', target: null,
      effect: 'directAttack',
      text: 'تستطيع وحوشك مهاجمة الخصم مباشرة هذا الدور، حتى لو كان لديه وحوش.'
    },
    'restock': {
      name: 'إعادة التجهيز', type: 'technique', art: 'beast', target: null,
      effect: 'restock',
      text: 'أعِد بطاقتين من الأرشيف إلى رفّك، ثم اسحب بطاقة واحدة.'
    },
    'sandstorm': {
      name: 'عاصفة الرمل', type: 'technique', art: 'rock', target: null,
      effect: 'weakenEnemy500',
      text: 'وحوش الخصم تخسر 500 هجوم ودفاع حتى نهاية الدور.'
    },
    'regroup': {
      name: 'إعادة التجمع', type: 'technique', art: 'warrior', target: 'own',
      effect: 'returnDraw2',
      text: 'أعِد وحشًا واحدًا لك إلى يدك؛ ثم اسحب بطاقتين.'
    },

    /* ---------------- Response cards ---------------- */
    'shield-wall': {
      name: 'جدار الدروع', type: 'response', art: 'warrior', effect: 'negateAttack',
      text: 'عندما يعلن وحش للخصم هجومًا: ألغِ الهجوم وأنهِ دور المعركة.'
    },
    'counter-strike': {
      name: 'الضربة المضادة', type: 'response', art: 'warrior', effect: 'destroyAttacker',
      text: 'عندما يعلن وحش للخصم هجومًا: دمّر الوحش المهاجم.'
    },
    'warning-cry': {
      name: 'صيحة التحذير', type: 'response', art: 'bird', effect: 'destroyBigSummon',
      text: 'عندما ينزل خصمك وحشًا بقوة 1800 هجوم أو أكثر: دمّره.'
    },
    'mirror-shield': {
      name: 'الدرع المرآة', type: 'response', art: 'machine', effect: 'reflectDamage',
      text: 'عندما كنت ستتلقى ضرر معركة: ألغِه وألحقه بخصمك بدلًا منك.'
    },
    'supply-drop': {
      name: 'إسقاط الإمداد', type: 'response', art: 'beast', effect: 'drawOnOwnDestroy',
      text: 'عندما يُدمَّر وحش لك في المعركة: اسحب بطاقة واحدة.'
    },
    'ambush': {
      name: 'كمين', type: 'response', art: 'reptile', effect: 'weakenAttacker800',
      text: 'عندما يهجم وحش للخصم: يخسر 800 هجوم في حساب الضرر.'
    },
    'rapid-response': {
      name: 'ردّ سريع', type: 'response', art: 'machine', effect: 'negateTechnique',
      text: 'عندما يفعّل خصمك تقنية: ألغِها.'
    },
    /* ---------------- Beacon monsters ----------------
     * Called from the hand by spending three beacon marks, in addition to the
     * normal deployment and at any point of the owner's turn. Their stats are
     * pushed a little, because the marks are the real cost. */
    'lamp-keeper': {
      name: 'حارس المصابيح', type: 'monster', race: 'Warrior', attribute: 'LIGHT',
      level: 4, atk: 1900, def: 1400, art: 'warrior', beacon: true,
      text: 'يُبقي مصابيح الطريق مضيئة طوال الليل. نداء المِنارة: استدعِه بـ3 علامات.'
    },
    'signal-tower': {
      name: 'برج الإشارة', type: 'monster', race: 'Machine', attribute: 'LIGHT',
      level: 5, atk: 2200, def: 1700, art: 'machine', beacon: true,
      text: 'شعاعه يحمل مسيرة يوم كامل في كل اتجاه. نداء المِنارة: استدعِه بـ3 علامات.'
    },
    'road-marshal': {
      name: 'مقدَّم الطريق', type: 'monster', race: 'Warrior', attribute: 'EARTH',
      level: 5, atk: 2300, def: 1600, art: 'warrior', beacon: true,
      text: 'يجوب طريق التجارة ويجيب كل إشارة. نداء المِنارة: استدعِه بـ3 علامات.'
    },
    /* ---------------- Extra Deck monsters ----------------
     * Called by a condition on the board, never paid for. Nothing is sent to
     * the Archive to bring one out; the condition simply has to be true. */
    'sandstorm-behemoth': {
      name: 'بهيموت العاصفة', type: 'extra', race: 'Beast', attribute: 'EARTH',
      level: 6, atk: 2400, def: 2000, art: 'beast', call: 'twoEarth',
      text: 'استدعِه عندما تتحكم بوحشين أرضيين أو أكثر.'
    },
    'twin-dune-serpent': {
      name: 'أفعى الكثيبين', type: 'extra', race: 'Reptile', attribute: 'EARTH',
      level: 6, atk: 2300, def: 1800, art: 'reptile', call: 'outnumbered',
      text: 'استدعِه عندما يتحكم خصمك بوحوش أكثر منك.'
    },
    'siege-colossus': {
      name: 'عملاق الحصار', type: 'extra', race: 'Machine', attribute: 'EARTH',
      level: 7, atk: 2600, def: 2200, art: 'machine', call: 'fewCards',
      text: 'استدعِه عندما تكون لديك بطاقتان أو أقل في يدك.'
    },
    'ridge-lancer': {
      name: 'حامل رمح الحيد', type: 'extra', race: 'Warrior', attribute: 'EARTH',
      level: 6, atk: 2500, def: 1900, art: 'warrior', call: 'noFoeMonsters',
      text: 'استدعِه عندما لا يتحكم خصمك بأي وحش.'
    }
  };

  /* 40-card starter deck, used by both sides. */
  var DECK = [
    'desert-scout', 'desert-scout',
    'lamp-keeper', 'lamp-keeper',
    'sand-golem', 'sand-golem',
    'bronze-ox', 'bronze-ox',
    'copper-falcon', 'copper-falcon',
    'caravan-guide', 'caravan-guide',
    'canyon-ram', 'canyon-ram',
    'field-medic', 'field-medic',
    'granite-tortoise',
    'saber-captain',
    'silent-archer',
    'shield-bearer',
    'ember-smith',
    'tidal-ram',
    'steel-colossus',
    'cedar-giant',
    'mountain-titan',
    'swift-wind',
    'honed-blade',
    'iron-guard',
    'supply-caravan',
    'field-repair',
    'break-formation',
    'open-road',
    'sandstorm',
    'shield-wall',
    'counter-strike',
    'warning-cry',
    'mirror-shield',
    'supply-drop',
    'ambush',
    'rapid-response'
  ];

  /* Four extra deck monsters per side, always available, never shuffled -- their
   * conditions decide when they come out. */
  var EXTRA_DECK = ['sandstorm-behemoth', 'twin-dune-serpent', 'siege-colossus', 'ridge-lancer'];

  /* Every card you may put in a deck. The Extra Deck cards are the four calls. */
  var POOL = Object.keys(CARDS).filter(function (id) { return !CARDS[id].token; }).sort();
  EXTRA_DECK.forEach(function (id) { if (CARDS[id]) CARDS[id].extra = true; });

  var API = { ART: ART, CARDS: CARDS, DECK: DECK, EXTRA_DECK: EXTRA_DECK, POOL: POOL };
  root.RimalCards = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
