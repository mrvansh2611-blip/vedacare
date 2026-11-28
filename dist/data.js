const A='/assets/';
const doctors=[
{id:'meera',name:'Dr. Meera Joshi',degree:'BAMS, MD (Ayurveda)',specialty:'Ayurvedic medicine & lifestyle',years:14,fee:650,photo:A+'meera.webp',bio:'Her practice focuses on daily routines, food traditions and integrating Ayurveda with ongoing medical care.'},
{id:'arjun',name:'Dr. Arjun Mehta',degree:'MBBS, MD (Medicine)',specialty:'Internal medicine & metabolic health',years:11,fee:750,photo:A+'arjun.webp',bio:'His clinical interests include metabolic health, medication safety and helping people understand their treatment choices.'},
{id:'kavya',name:'Dr. Kavya Nair',degree:'MBBS, MD (General Medicine)',specialty:'Allergy & primary care',years:9,fee:600,photo:A+'kavya.webp',bio:'Her primary care interests include respiratory allergies, seasonal triggers and practical symptom management.'}
];
const blogCats=['Ayurvedic Lifestyle','Pharma & Medicine Updates','Herbal Remedies','Diet & Immunity','Allergy Care'];
const diseaseCats=['Ayurveda','Pharma / Allopathy','Chronic Conditions','Allergies & Immunity','Skin & Digestion'];
const covers=[A+'blog-herbs.webp',A+'blog-medicine.webp',A+'blog-tea.webp',A+'blog-allergy.webp'];
const nccih=['NCCIH · Ayurvedic medicine','https://www.nccih.nih.gov/health/ayurvedic-medicine-in-depth'];
const rhinitis=['NHS · Allergic rhinitis','https://www.nhs.uk/conditions/allergic-rhinitis/'];
const seedBlogs=[
{id:'herbs-and-seasonal-immunity',title:'Ayurvedic Herbs & Seasonal Immunity',category:'Herbal Remedies',tags:['Tulsi','Ginger','Diet & Immunity','Ayurveda'],cover:covers[0],author:'Dr. Meera Joshi',doctor:'meera',date:'2026-11-24',summary:'A closer look at tulsi, ginger and the place of everyday herbs in a seasonal wellness routine.',body:`## A tradition in the kitchen
A cup of ginger tea or a few fresh tulsi leaves can mark the change of a season in many Indian households. In Ayurveda, cooking with herbs is part of a wider routine that also includes meals, rest and movement.
## What does “immunity” mean here?
An enjoyable food tradition and a proven treatment answer different questions. Clinical research on many Ayurvedic preparations is limited. Evidence does not establish that tulsi tea prevents seasonal infections.
## Food and supplements
A small amount of a herb in a recipe differs from a concentrated extract. Before adding a supplement, bring its ingredient list to your clinician or pharmacist, especially if you use prescribed medicines or are pregnant.
## A practical starting point
Choose a familiar, tolerated ingredient and enjoy it as part of a regular meal. Keep track of symptoms that persist or recur and discuss them at your next consultation.`,sources:[nccih]},
{id:'understanding-antibiotic-resistance',title:'Understanding Antibiotic Resistance',category:'Pharma & Medicine Updates',tags:['Antibiotics','Medicine safety','Pharma'],cover:covers[1],author:'Dr. Arjun Mehta',doctor:'arjun',date:'2026-11-21',summary:'When antibiotics help, how resistance develops, and what safe use looks like in daily life.',body:`## When antibiotics help
Antibiotics treat certain bacterial infections. Colds and flu are caused by viruses, so taking an antibiotic for them can expose you to side effects without helping you recover.
## How resistance develops
Bacteria can acquire ways to survive medicines that previously killed them. These resistant bacteria can spread. The person taking the medicine does not become resistant.
## Using a prescription safely
Follow the dose, timing and duration on your own prescription. Ask a pharmacist what to do about a missed dose. Avoid sharing antibiotics or keeping leftover tablets for a future illness.
## Questions for your appointment
Ask what your clinician thinks is causing the illness, when improvement is expected, and which symptoms mean you should return. Tell them about previous drug allergies before starting treatment.`,sources:[['CDC · Antibiotic use','https://www.cdc.gov/antibiotic-use/about/index.html']]},
{id:'morning-dinacharya',title:'5 Morning Dinacharya Habits for Gut Health',category:'Ayurvedic Lifestyle',tags:['Morning routine','Digestion','Diet & Immunity'],cover:covers[2],author:'Dr. Meera Joshi',doctor:'meera',date:'2026-11-18',summary:'Build a gentler start to your day with five adaptable practices from the Ayurvedic daily routine.',body:`## A rhythm you can repeat
Dinacharya is the Ayurvedic idea of a daily routine. Use these five habits as prompts for a more comfortable morning. Adapt each to your schedule and any advice from your care team.
## 1. Start at a familiar time
Choose a waking time you can keep most days. Leave enough time for breakfast without rushing.
## 2. Drink something you tolerate
Water is a simple choice. Pick a comfortable temperature and follow any fluid limits your clinician has advised.
## 3. Make space for movement
A gentle walk or a few minutes of comfortable stretching can fit between waking and breakfast. Work within your own activity limits.
## 4. Sit down for breakfast
Choose familiar foods, eat at a comfortable pace and notice which meals leave you comfortable. There is no single breakfast that suits everyone.
## 5. Notice recurring patterns
Keep a short record of meals and symptoms if discomfort keeps returning. Take it to your appointment so your clinician can explore the pattern with you.`,sources:[nccih]},
{id:'pollen-and-dust-allergies',title:'Living Well with Pollen & Dust Allergies',category:'Allergy Care',tags:['Sneezing','Pollen','Dust mites','Allergies'],cover:covers[3],author:'Dr. Kavya Nair',doctor:'kavya',date:'2026-11-15',summary:'Spot the patterns behind a runny nose and itchy eyes, and plan around your most common triggers.',body:`## Find the pattern
Note when symptoms begin. A runny nose after gardening may point to pollen. Symptoms around bedding or during cleaning may suggest a different trigger. A diary can help a clinician interpret your experience.
## Reduce exposure
On days when pollen bothers you, try changing clothes after outdoor activity. Regularly cleaning bedding and using a damp cloth for dust may help reduce exposure indoors.
## Talk about treatment
A pharmacist or clinician can discuss antihistamines, saline sprays or nasal steroid sprays. Some medicines cause drowsiness. Check before driving and ask about products that suit your age and medical history.
## When to seek advice
Arrange an assessment if symptoms disrupt sleep, affect your daily activities, or occur with worsening asthma. Bring your list of treatments so your clinician can check how they are being used.`,sources:[rhinitis]}
];
const seedDiseases=[
{id:'allergic-rhinitis',title:'Allergic Rhinitis',category:'Allergies & Immunity',groups:['Pharma / Allopathy'],icon:'flower',doctor:'kavya',author:doctors[2].name,overview:'An allergic response in the nose can cause sneezing, congestion and itchy eyes after contact with pollen, dust mites or animal dander.',causes:'Airborne allergens trigger inflammation in the nasal lining. A family history of allergy can increase susceptibility. Sinusitis can also cause congestion, but often follows a respiratory infection.',traditional:'An Ayurvedic consultation may explore seasonal changes and daily routines alongside the clinical history. These observations do not identify a specific allergen.',symptoms:'Sneezing, Runny nose, Itchy eyes, Nasal congestion',precautions:'Discuss medicines with a pharmacist if pregnant, treating a child or taking other medicines. Seek urgent help for sudden breathing difficulty or swelling of the throat.',herbal:'Identify and reduce exposure to personal triggers. Discuss any herbal or intranasal preparations before use, as fragrant products may irritate sensitive airways.',medical:'A clinician may suggest an antihistamine or a nasal steroid spray. Persistent symptoms, facial pain or worsening asthma warrant review.',sources:[rhinitis,['NHS · Sinusitis','https://www.nhs.uk/conditions/sinusitis-sinus-infection/']]},
{id:'amlapitta-acid-reflux',title:'Amlapitta / Acid Reflux',category:'Skin & Digestion',groups:['Ayurveda'],icon:'cup',doctor:'meera',author:doctors[0].name,overview:'Reflux occurs when stomach contents travel back towards the throat. Heartburn and a sour taste are common, particularly after meals.',causes:'Reflux can be influenced by meal size, lying down after eating, pregnancy and some medicines. Individual food triggers vary.',traditional:'Amlapitta describes a traditional Ayurvedic pattern involving burning and sour sensations. A clinician assesses reflux and other possible causes separately.',symptoms:'Heartburn, Sour taste, Bloating, Hoarseness',precautions:'Seek assessment for difficulty swallowing, unexplained weight loss or frequent symptoms. Sudden severe chest pain needs emergency assessment.',herbal:'Keep a meal and symptom diary. Smaller meals and leaving time between dinner and bedtime can help. Ask about herbal products before combining them with medicines.',medical:'A pharmacist can advise about antacids or alginates. Frequent symptoms may need evaluation and a prescribed acid-suppressing medicine.',sources:[['NHS · Heartburn and acid reflux','https://www.nhs.uk/conditions/heartburn-and-acid-reflux/']]},
{id:'type-2-diabetes',title:'Type 2 Diabetes',category:'Chronic Conditions',groups:['Pharma / Allopathy'],icon:'drop',doctor:'arjun',author:doctors[1].name,overview:'Type 2 diabetes develops when insulin is less effective or the body produces too little. Blood tests can detect it even before symptoms appear.',causes:'Insulin resistance and changes in insulin production raise blood glucose. Family history, age and other factors affect individual risk.',traditional:'An Ayurvedic lifestyle discussion may consider eating routines, movement and sleep. Blood testing remains essential for diagnosis and monitoring.',symptoms:'Thirst, Frequent urination, Fatigue, Blurred vision',precautions:'Some glucose-lowering medicines can cause low blood sugar. Check supplements with your diabetes team and follow your personal sick-day plan when unwell.',herbal:'Build an eating and activity routine with your care team. Evidence for Ayurvedic products in diabetes is limited. Continue prescribed treatment and discuss any proposed supplement.',medical:'Care may include dietary support, medicines and regular HbA1c, kidney, eye and foot checks. Treatment choices depend on individual needs and other conditions.',sources:[['NHS · Type 2 diabetes','https://www.nhs.uk/conditions/type-2-diabetes/'],nccih]}
];
