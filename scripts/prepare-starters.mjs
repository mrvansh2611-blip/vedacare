// Prepare the initial MedQora library and its one-time database migration.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const path = new URL('../public/starter-drafts.json', import.meta.url);
const existing = JSON.parse(readFileSync(path, 'utf8')).articles;
const cold = {
  type:'blogs',slug:'common-cold-symptoms-and-self-care',status:'draft',
  title:'Common Cold: Symptoms, Self-Care and When to Get Help',
  category:'Respiratory Health',author:'MedQora Health Library',
  summary:'Learn the usual signs of a common cold, simple ways to feel more comfortable, and the symptoms that need medical attention.',
  body:`## What is a common cold?\nA common cold is a viral infection of the upper respiratory tract. Symptoms often build over a couple of days and most people begin to feel better within one to two weeks. Flu and COVID-19 can resemble a cold, so consider testing and prompt advice if you are at higher risk of severe illness.\n## Typical symptoms\nA blocked or runny nose, sneezing, sore throat, cough, hoarse voice and tiredness are common. Some people also have a mild fever, aches or pressure around the face and ears. Symptoms alone cannot always tell you which respiratory virus is responsible.\n## What may help at home\nRest and drink enough fluids. Saline nasal drops or spray and a clean humidifier may ease congestion. Honey may soothe a cough in adults and children aged at least one year; never give honey to a baby under one. A pharmacist can advise on suitable symptom medicines, especially for children, pregnancy or when you take other medicines. Check labels to avoid taking the same ingredient twice. Antibiotics do not treat a cold virus.\n## When to get medical help\nSeek medical care for trouble breathing, dehydration, fever lasting more than four days, symptoms lasting more than ten days without improvement, or symptoms that improve then return or worsen. Contact a clinician promptly if a chronic condition worsens or you are at higher risk from flu or COVID-19. Get urgent help for severe or concerning symptoms.\n## Reduce spread\nWash your hands often, cover coughs and sneezes with a tissue, and avoid close contact with others while unwell. This article is general health education and cannot diagnose an illness or replace advice for your situation.`,
  cover:'/assets/blog-tea.webp',coverAlt:'Warm tea with ginger and herbs on a table',
  tags:['Common cold','Cough','Sore throat','Self-care'],symptoms:'Runny nose, Sneezing, Sore throat, Cough',
  overview:'',causes:'',diagnosis:'',medical:'',prevention:'',precautions:'',traditional:'',herbal:'',reviewedBy:'',reviewedOn:'',
  sources:[['CDC - Manage Common Cold','https://www.cdc.gov/common-cold/treatment/'],['NHS - Common cold','https://www.nhs.uk/conditions/common-cold/']]
};
const covers = {
  'herbs-and-seasonal-immunity':['/assets/blog-herbs.webp','Fresh herbs and an amber bottle on a table'],
  'understanding-antibiotic-resistance':['/assets/blog-medicine.webp','Capsules and a medicine bottle on a table'],
  'morning-dinacharya':['/assets/blog-tea.webp','Herbal tea with ginger on a table'],
  'pollen-and-dust-allergies':['/assets/blog-allergy.webp','Sunlit meadow grasses during pollen season'],
  'allergic-rhinitis':['/assets/blog-allergy.webp','Sunlit meadow grasses during pollen season'],
  'amlapitta-acid-reflux':['/assets/blog-tea.webp','Herbal tea on a table'],
  'type-2-diabetes':['/assets/blog-medicine.webp','Medicine capsules and packaging on a table']
};
const articles = [cold,...existing.filter(a=>a.slug!==cold.slug)].map(a=>{
  const [cover,coverAlt] = covers[a.slug] || [a.cover,a.coverAlt];
  return {...a,status:'draft',author:'MedQora Health Library',cover,coverAlt,
    sources:a.sources.map(([label,url])=>[label.replaceAll('Â·','-'),url])};
});
writeFileSync(path, JSON.stringify({version:1,articles},null,2)+'\n');
const quote = value => "'"+String(value).replaceAll("'","''")+"'";
const time = '2026-11-29T11:30:00.000Z';
const rows = articles.map((draft,index)=>{
  const item={...draft,status:'published'};
  const id=createHash('sha256').update('medqora-launch-'+item.type+'-'+item.slug).digest('hex').slice(0,32);
  const at=new Date(Date.parse(time)-index*60000).toISOString();
  const search=[item.title,item.category,item.summary,item.body,item.symptoms,item.overview,item.causes,item.medical,...item.tags].join(' ').toLowerCase();
  return `INSERT OR IGNORE INTO articles(id,type,slug,status,title,category,search_text,data,created_at,updated_at,published_at,revision) VALUES (${[id,item.type,item.slug,item.status,item.title,item.category,search,JSON.stringify(item),at,at,at].map(quote).join(',')},1);`;
});
writeFileSync(new URL('../drizzle/0001_health_library.sql',import.meta.url),rows.join('\n')+'\n');
console.log(`Prepared ${articles.length} source-linked launch entries.`);
