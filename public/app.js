import { animate, hover, inView } from '/vendor/motion.js';
const main = document.querySelector('#main');
const modal = document.querySelector('#modal');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const slugify = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const covers = ['/assets/blog-herbs.webp','/assets/blog-medicine.webp','/assets/blog-tea.webp','/assets/blog-allergy.webp'];
const categories = ['General Health','Chronic Conditions','Allergies & Immunity','Skin & Digestion','Respiratory Health','Heart Health','Mental Wellbeing','Ayurvedic Lifestyle','Medicine & Safety','Nutrition'];
let auth = { user:null, mode:'local', configured:true }, dirty = false, currentArticle = null, renderVersion = 0;
let activeUrl = location.pathname + location.search + location.hash;
const date = value => value ? new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}) : 'Unpublished';
const link = (text, href, cls = '') => `<a class="${cls}" href="${esc(href)}">${esc(text)}</a>`;
const brand = () => '<a class="brand" href="/" aria-label="MedQora home"><span class="brand-mark"><img src="/assets/medqora-logo.png" alt=""></span><span>MedQora</span></a>';
const button = (text, action, cls = 'btn', attributes = '') => `<button type="button" class="${cls}" data-action="${action}" ${attributes}>${esc(text)}</button>`;
const badge = (text, cls = 'sage') => `<span class="badge ${cls}">${esc(text)}</span>`;
const urlFor = item => `/${item.type}/${item.slug}`;
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let intersectionObserver, cancelCardHover, animationSequence = 0;
function animateVisibleContent() {
  intersectionObserver?.();
  const cards = [...main.querySelectorAll('.article-grid > article, .med-service-card, .med-about-layout > div, .med-section-header, .med-future > div, .future-note, .article-reader > .sources, .article-reader > .prose, .guide-layout > .prose > section')];
  if (prefersReducedMotion.matches || !('IntersectionObserver' in window)) {
    cards.forEach(node => node.classList.add('motion-reveal','motion-visible'));
    return;
  }
  cards.forEach(node => node.classList.add('motion-reveal'));
  intersectionObserver = inView(cards, element => {
    element.classList.add('motion-visible');
    return () => element.classList.remove('motion-visible');
  }, { amount:0.08, margin:'0px 0px -32px 0px' });
}
function animatePageEntry() {
  const title = main.querySelector('.page-title h1, .article-title h1, .about-page h1, .med-hero h1');
  if (!title || prefersReducedMotion.matches) return;
  animate(title,{opacity:[0,1],y:[10,0]},{duration:.72,ease:[.22,1,.36,1]});
}
function animateCardHover() {
  cancelCardHover?.();
  if (prefersReducedMotion.matches || matchMedia('(hover: none)').matches) return;
  const cards = main.querySelectorAll('.blog-card, .condition, .med-service-card, .med-round-cta');
  cancelCardHover = hover(cards, element => {
    const image = element.querySelector('.cover img, .guide-cover img');
    const controls = image
      ? animate([[element,{y:-6,scale:1.025,boxShadow:'0 18px 42px #1b43321b'},{duration:.24,ease:[.22,1,.36,1]}],[image,{scale:1.055},{duration:.34,ease:[.22,1,.36,1]}]])
      : animate(element,{y:-6,scale:1.035,boxShadow:'0 22px 48px #0848b72b'},{duration:.28,ease:[.22,1,.36,1]});
    return () => {
      controls.stop();
      if (image) animate(image,{scale:1},{duration:.22,ease:[.22,1,.36,1]});
      animate(element,{y:0,scale:1,boxShadow:'0 0px 0px #0848b700'},{duration:.22,ease:[.22,1,.36,1]});
    };
  });
}
async function api(path, options = {}) {
  const response = await fetch(path, { credentials:'same-origin', ...options, headers: { ...(options.body ? {'Content-Type':'application/json'} : {}), ...options.headers } });
  let data;
  try { data = await response.json(); } catch { throw new Error('The backend is unavailable. Start the MedQora server and try again.'); }
  if (!response.ok) { const error = new Error(data.error || 'Request failed.'); error.status = response.status; throw error; }
  return data;
}
function toast(text) { const node = document.querySelector('#notice'); node.textContent = text; node.classList.add('visible'); clearTimeout(toast.timer); toast.timer = setTimeout(() => node.classList.remove('visible'),4000); }
function chrome() {
  const path = location.pathname;
  document.querySelector('#header').innerHTML = `<div class="shell nav">${brand()}<nav id="navlinks" aria-label="Main navigation">${[['Home','/'],['Health articles','/blogs'],['Disease guides','/diseases'],['Search','/search']].map(([title,href]) => `<a href="${href}" ${path===href || (href!=='/' && path.startsWith(href)) ? 'aria-current="page"':''}>${title}</a>`).join('')}</nav><div class="account">${auth.user?link('Dashboard','/dashboard','btn small'):''}${auth.user?button('Sign out','logout','text-btn'):''}<button class="mobile-menu" data-action="menu" aria-label="Toggle navigation" aria-controls="navlinks" aria-expanded="false">☰</button></div></div>`;
  document.querySelector('#footer').innerHTML = `<div class="shell foot">${brand()}<span>Understand your health, one article at a time.</span><div>${link('Articles','/blogs')}${link('Disease guides','/diseases')}${link('About','/about')}</div></div><p class="shell medical-note">For health education. Articles do not replace individual medical advice, diagnosis or treatment.</p><p class="shell copyright">&copy; ${new Date().getFullYear()} MedQora. All rights reserved.</p>`;
}
function search(value = '', type = '', category = '') {
  return `<form id="search-form" class="searchbox" role="search"><input type="hidden" name="type" value="${esc(type)}"><input type="hidden" name="category" value="${esc(category)}"><input name="q" type="search" maxlength="180" aria-label="Search diseases, symptoms or health topics" placeholder="Search diseases, symptoms or health topics…" value="${esc(value)}"><button type="submit">Search</button></form>`;
}
function card(item) {
  const disease = item.type === 'diseases';
  const visual = disease && item.cover ? `<div class="guide-cover"><img src="${esc(item.cover)}" loading="lazy" alt="${esc(item.coverAlt || '')}"></div>` : '';
  return `<article class="${disease?'condition':'blog-card'}">${visual}${!disease?`<a class="cover" href="${urlFor(item)}" tabindex="-1" aria-hidden="true"><img src="${esc(item.cover || covers[0])}" loading="lazy" alt=""></a>`:''}<div class="${disease?'':'card-body'}"><div class="meta">${badge(item.category)}<span>${disease?'Disease guide':Math.max(1,Math.ceil([item.body,...(item.sections||[]).map(s=>s.text)].join(' ').split(/\s+/).length/190))+' min read'}</span></div><h3>${link(item.title,urlFor(item))}</h3><p class="excerpt">${esc(item.summary || item.overview)}</p>${disease?`<div class="sym-tags">${item.symptoms.split(/[,\n]/).filter(Boolean).slice(0,3).map(s=>`<span>${esc(s.trim())}</span>`).join('')}</div>`:''}<div class="card-foot"><span class="byline">${esc(item.author)}</span>${link(disease?'Read guide':'Read article',urlFor(item),'read')}</div></div></article>`;
}
const empty = (title, description = 'New articles will appear here when they are published.') => `<div class="empty span2"><h3>${esc(title)}</h3><p>${esc(description)}</p>${auth.user?link('Open publishing dashboard','/dashboard','btn'):''}</div>`;
function dnaRibbon() {
  const points = Array.from({length:49},(_,i)=>{
    const x=i*25, phase=i*.43;
    return {x,upper:75+Math.sin(phase)*43,lower:75-Math.sin(phase)*43,depth:(Math.cos(phase)+1)/2};
  });
  const curve = side => points.map((p,i)=>`${i?'L':'M'}${p.x.toFixed(1)} ${p[side].toFixed(1)}`).join(' ');
  const rungs = points.filter((_,i)=>i%2===0).map((p,i)=>`<g class="med-dna-rung" style="--dna-index:${i}"><path d="M${p.x} ${p.upper.toFixed(1)}V${p.lower.toFixed(1)}" stroke="#738ba4" stroke-opacity="${(.2+p.depth*.28).toFixed(2)}" stroke-width="2"/><circle cx="${p.x}" cy="${p.upper.toFixed(1)}" r="${(3.5+p.depth*2).toFixed(1)}" fill="#0c58bd" fill-opacity="${(.46+p.depth*.4).toFixed(2)}"/><circle cx="${p.x}" cy="${p.lower.toFixed(1)}" r="${(3.5+(1-p.depth)*2).toFixed(1)}" fill="#21a879" fill-opacity="${(.46+(1-p.depth)*.4).toFixed(2)}"/></g>`).join('');
  return `<div class="med-dna-ribbon"><div class="med-dna-caption"><span>THE SCIENCE OF YOU</span><strong>Health, at every scale.</strong><small>Understand your body. Explore your health.</small></div><button class="med-dna-toggle" type="button" aria-label="Pause DNA animation" aria-pressed="false">Pause motion</button><svg aria-hidden="true" viewBox="0 0 1200 150" preserveAspectRatio="xMidYMid slice" focusable="false"><defs><linearGradient id="med-dna-blue" x1="0" x2="1"><stop stop-color="#0b4fbb" stop-opacity=".16"/><stop offset=".5" stop-color="#0b4fbb" stop-opacity=".8"/><stop offset="1" stop-color="#0b4fbb" stop-opacity=".16"/></linearGradient><linearGradient id="med-dna-green" x1="0" x2="1"><stop stop-color="#16a46a" stop-opacity=".16"/><stop offset=".5" stop-color="#16a46a" stop-opacity=".8"/><stop offset="1" stop-color="#16a46a" stop-opacity=".16"/></linearGradient></defs><g class="med-dna-track"><path d="${curve('upper')}" fill="none" stroke="url(#med-dna-blue)" stroke-width="4" stroke-linecap="round"/><path d="${curve('lower')}" fill="none" stroke="url(#med-dna-green)" stroke-width="4" stroke-linecap="round"/>${rungs}</g></svg></div>`;
}
let cleanupDna;
function animateDna() {
  cleanupDna?.();
  const ribbon = main.querySelector('.med-dna-ribbon');
  if (!ribbon) return;
  const paths = ribbon.querySelectorAll('.med-dna-track > path');
  const rungs = [...ribbon.querySelectorAll('.med-dna-rung')].map(g => ({g, line:g.querySelector('path'), dots:g.querySelectorAll('circle')}));
  const toggle = ribbon.querySelector('.med-dna-toggle');
  const controller = new AbortController();
  const options = {signal:controller.signal};
  let frame, phase=0, last=0, visible=true, paused=false, targetX=0, targetY=0, x=0, y=0;
  const draw = () => {
    const strand = (i, side) => {
      const angle=i*.43+phase+x*.9;
      const depth=Math.cos(angle)*side;
      return {x:i*25, y:75+Math.sin(angle)*side*(43+y*8), depth};
    };
    for (let side=0;side<2;side++) {
      const points=Array.from({length:193},(_,i)=>strand(i/4,side ? -1 : 1));
      paths[side].setAttribute('d',points.map((p,i)=>`${i?'L':'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '));
    }
    rungs.forEach(({g,line,dots},i)=>{
      const a=strand(i*2,1), b=strand(i*2,-1);
      line.setAttribute('d',`M${a.x} ${a.y}L${b.x} ${b.y}`);
      line.setAttribute('stroke-opacity',String(.22+Math.abs(a.depth)*.28));
      [a,b].forEach((p,j)=>{
        dots[j].setAttribute('cy',p.y.toFixed(1));
        dots[j].setAttribute('r',(4.5+p.depth*1.7).toFixed(1));
        dots[j].setAttribute('fill-opacity',(.7+p.depth*.28).toFixed(2));
      });
    });
    ribbon.style.setProperty('--dna-shift',`${x*12}px`);
    ribbon.style.setProperty('--dna-lift',`${y*5}px`);
  };
  const running = () => visible && !document.hidden && !paused && !prefersReducedMotion.matches;
  const tick = now => {
    if (!running()) { frame=null; return; }
    const dt=Math.min((now-last)/1000,.04); last=now;
    phase+=dt*(.85+Math.abs(targetX)*.6);
    x+=(targetX-x)*.065; y+=(targetY-y)*.065;
    draw(); frame=requestAnimationFrame(tick);
  };
  const sync = () => {
    if (frame) cancelAnimationFrame(frame);
    frame=null; last=performance.now();
    ribbon.classList.toggle('dna-still',paused || prefersReducedMotion.matches);
    toggle.hidden=prefersReducedMotion.matches;
    if (running()) frame=requestAnimationFrame(tick);
  };
  ribbon.addEventListener('pointermove',e=>{
    if (prefersReducedMotion.matches || paused) return;
    const rect=ribbon.getBoundingClientRect();
    targetX=(e.clientX-rect.left)/rect.width*2-1;
    targetY=(e.clientY-rect.top)/rect.height*2-1;
  },options);
  ribbon.addEventListener('pointerleave',()=>{targetX=0;targetY=0;},options);
  toggle.addEventListener('click',()=>{
    paused=!paused; toggle.textContent=paused?'Play motion':'Pause motion';
    toggle.setAttribute('aria-label',paused?'Play DNA animation':'Pause DNA animation');
    toggle.setAttribute('aria-pressed',String(paused)); sync();
  },options);
  document.addEventListener('visibilitychange',sync,options);
  prefersReducedMotion.addEventListener('change',sync,options);
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();});
  observer.observe(ribbon);
  draw(); sync();
  cleanupDna=()=>{cancelAnimationFrame(frame);controller.abort();observer.disconnect();};
}
const heading = (title, href, label) => `<div class="section-head"><h2>${title}</h2>${href?link(label,href,'section-link'):''}</div>`;
async function home() {
  const [blogs,diseases] = await Promise.all([api('/api/content?type=blogs&limit=6'),api('/api/content?type=diseases&limit=3')]);
  const serviceTiles=[
    ['01','Everyday health','Clear answers to common health questions.','/blogs','journal'],
    ['02','Disease guides','Symptoms, causes and care in one place.','/diseases','leaf'],
    ['03','Medicine & safety','Understand treatments and use medicines safely.','/blogs?category=Medicine+%26+Safety','shield'],
    ['04','Ayurvedic perspectives','Explore traditional practices with context.','/blogs?category=Ayurvedic+Lifestyle','flower']
  ];
  const glyphs={journal:'<path d="M4 4h16v16H4zM8 8h8M8 12h8M8 16h5"/>',leaf:'<path d="M20 4C9 2 3 7 5 15c3 7 15 5 15-11ZM3 21 15 9"/>',shield:'<path d="m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM8 12l3 3 5-6"/>',flower:'<path d="M12 12c-7-9 5-13 3-4 9-5 12 6 3 6 5 8-5 12-7 4-8 6-12-5-4-6-8-6 0-11 5 0Z"/>'};
  const tileIcon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`;
  return `<section class="med-hero"><div class="med-grid-lines" aria-hidden="true"></div><div class="shell"><div class="med-topline med-topline-illustrated"><div class="med-corner-art med-corner-body"><img src="/assets/tagline-anatomy.png" alt="" width="1290" height="1222" decoding="async"><span>THE MEDQORA HEALTH JOURNAL</span></div><p class="med-tagline"><strong>Understand health. <span>Live informed.</span></strong></p><div class="med-corner-art med-corner-wellbeing"><img src="/assets/tagline-wellbeing.png" alt="" width="1536" height="1024" decoding="async"><span>Health, with context and care</span></div></div>${dnaRibbon()}<div class="med-hero-layout"><div class="med-hero-copy"><span class="med-kicker"><i></i> YOUR GUIDE TO EVERYDAY HEALTH</span><h1>We are committed to your <em>health and wellbeing.</em></h1><p>Explore clear, source-linked articles and disease guides that help you understand your symptoms and make more informed decisions about your care.</p><div class="med-hero-actions">${link('Explore disease guides','/diseases','med-round-cta')}<span>Browse a growing library of health information</span></div><div class="med-hero-search">${search()}</div></div><div class="med-service-panel"><div class="med-service-heading"><span>EXPLORE THE JOURNAL</span><p>Find clear information for the questions on your mind.</p></div><div class="med-service-grid">${serviceTiles.map(([num,title,description,href,iconName],index)=>`<a class="med-service-card med-service-card-${index+1}" href="${href}"><span class="med-service-num">${num}</span><span class="med-service-icon">${tileIcon(iconName)}</span><span class="med-service-copy"><strong>${title}</strong><small>${description}</small></span><span class="med-service-mark" aria-hidden="true">↗</span></a>`).join('')}</div><div class="med-service-foot"><span>A thoughtful starting point for better-informed conversations.</span>${link('ALL TOPICS','/blogs','med-outline-link')}</div></div></div><div class="med-hero-foot"><span>TRUSTED HEALTH INFORMATION, AT YOUR PACE</span><span>Read · Learn · Ask your care team</span></div></div></section><section class="med-about-band"><div class="shell med-about-layout"><div><span class="med-kicker med-kicker-light">A LITTLE MORE CLARITY, EVERY DAY</span><h2>Explore your health with <em>curiosity and confidence.</em></h2></div><div class="med-about-copy"><p>Health information should be clear, thoughtful and transparent. MedQora brings everyday health topics and structured disease guides together, with references to help you keep learning.</p>${link('How we approach health information','/about','med-outline-link-light')}</div><span class="med-about-orbit" aria-hidden="true"></span></div></section><section class="shell med-editorial-section"><div class="med-section-header"><div><span class="med-kicker">THE HEALTH JOURNAL</span><h2>Ideas for a healthier day.</h2></div>${link('VIEW ALL ARTICLES','/blogs','med-outline-link')}</div><div class="article-grid med-article-grid">${blogs.items.length?blogs.items.map(card).join(''):empty('Our journal is getting ready')}</div></section><section class="med-conditions-section"><div class="shell med-editorial-section"><div class="med-section-header"><div><span class="med-kicker">START WITH WHAT YOU FEEL</span><h2>Understand the condition.</h2></div>${link('ALL DISEASE GUIDES','/diseases','med-outline-link')}</div><div class="article-grid med-article-grid">${diseases.items.length?diseases.items.map(card).join(''):empty('A growing health library')}</div></div></section><section class="shell med-future"><div><span class="med-kicker">LOOKING AHEAD</span><h2>Consultations, in a future chapter.</h2><p>For now, MedQora is focused on helping you learn through health articles and disease guides.</p></div>${link('Explore the journal','/blogs','btn')}</section>`;
}
function pagination(data, url) {
  if (data.pages <= 1) return '';
  const href = page => { const value = new URL(url,location.origin); value.searchParams.set('page',page); return value.pathname+value.search; };
  return `<nav class="pagination" aria-label="Results pages">${data.page>1?link('Previous',href(data.page-1),'btn'):''}<span>Page ${data.page} of ${data.pages}</span>${data.page<data.pages?link('Next',href(data.page+1),'btn'):''}</nav>`;
}
async function listing(type = '') {
  const params = new URLSearchParams(location.search); if (type) params.set('type',type); else params.delete('type');
  const data = await api('/api/content?'+params);
  const category = params.get('category') || '';
  const catHref = value => { const p = new URLSearchParams(params); p.delete('page'); p.delete('type'); value?p.set('category',value):p.delete('category'); return location.pathname+'?'+p; };
  return `<section class="shell inner"><div class="crumb">${link('Home','/')} / ${type==='diseases'?'Disease guides':type?'Articles':'Search'}</div><div class="page-title"><span class="eyebrow">THE HEALTH LIBRARY</span><h1>${type==='diseases'?'Diseases, symptoms & care':type?'Health articles':'Search the journal'}</h1><p>${type==='diseases'?'Understand common conditions, from causes and symptoms to diagnosis and treatment.':'Explore health, medicine, nutrition and Ayurvedic perspectives.'}</p></div>${search(params.get('q')||'',type,category)}<div class="pills" aria-label="Categories">${['',...data.categories].map(c=>`<a class="category-pill ${category===c?'selected':''}" href="${esc(catHref(c))}" ${category===c?'aria-current="true"':''}>${esc(c||'All topics')}</a>`).join('')}</div><p class="result-count">${data.total} ${data.total===1?'result':'results'}</p><div class="article-grid">${data.items.length?data.items.map(card).join(''):empty('No articles found',params.get('q')||category?'Try a different topic or clear your filters.':'Published content will appear here.')}</div>${pagination(data,location.href)}</section>`;
}
function markdown(value = '') {
  const output = []; let list = false;
  for (const line of value.split('\n')) {
    const isList = line.startsWith('- ');
    if (list && !isList) { output.push('</ul>'); list = false; }
    if (!line.trim()) continue;
    if (isList && !list) { output.push('<ul>'); list = true; }
    const tag = isList?'li':line.startsWith('## ')?'h2':'p';
    output.push(`<${tag}>${esc(line.replace(/^(## |- )/,'')).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*]+)\*/g,'<em>$1</em>')}</${tag}>`);
  }
  if (list) output.push('</ul>');
  return output.join('');
}
function articleSections(item) {
  const result=[];
  if(item.type==='blogs' && item.body){
    let section={title:'About',text:''};
    for(const line of item.body.split('\n')){
      if(line.startsWith('## ')){if(section.text.trim())result.push(section);section={title:line.slice(3),text:''};}
      else section.text+=line+'\n';
    }
    if(section.text.trim())result.push(section);
  }
  if(item.type==='diseases'){
    for(const [key,title] of [['overview','About this condition'],['symptoms','Symptoms'],['causes','Causes & risk factors'],['diagnosis','Diagnosis'],['medical','Treatment & management'],['prevention','Prevention & daily care'],['precautions','When to seek medical help'],['traditional','Ayurvedic perspective'],['herbal','Herbs & complementary care']]){
      if(item[key])result.push({title,text:key==='symptoms'?item[key].split(/[,\n]/).filter(Boolean).map(t=>'- '+t.trim()).join('\n'):item[key]});
    }
  }
  return [...result,...(item.sections||[]).filter(s=>s.text?.trim())];
}
function articleMarkup(item, preview = false) {
  const sections=articleSections(item), sources=item.sources||[];
  const minutes=Math.max(1,Math.ceil(sections.map(s=>s.text).join(' ').split(/\s+/).length/190));
  const prefix=preview?'preview-section-':'read-section-';
  return `<article class="shell inner article-reader reader-experience" ${preview?'':`data-article-id="${esc(item.id)}"`}>
    ${preview?'<div class="demo-note">Preview - your changes are not published yet.</div>':`<div class="reading-progress" aria-hidden="true"><span></span></div><div class="crumb">${link('Home','/')} / ${link(item.type==='blogs'?'Articles':'Disease guides','/'+item.type)}</div>`}
    <header class="article-title">${badge(item.category)}<h1>${esc(item.title)}</h1><p>${esc(item.summary)}</p><div class="detail-meta"><span>By ${esc(item.author)}</span><span>${item.publishedAt?'Published '+date(item.publishedAt):'Draft'}</span><span>${minutes} min read</span>${item.reviewedBy?`<span>Reviewed by ${esc(item.reviewedBy)}${item.reviewedOn?' ? '+date(item.reviewedOn):''}</span>`:''}</div></header>
    ${item.cover?`<figure class="reader-cover"><img class="article-banner" src="${esc(item.cover)}" alt="${esc(item.coverAlt||'')}" width="1400" height="700"></figure>`:''}
    ${!preview?`<div class="reader-tools"><span>Make yourself comfortable.</span><div>${button('Larger text','reader-size','btn small','aria-pressed="false"')}${button('Copy link','copy','btn small')}${button('Print','reader-print','btn small')}</div></div>`:''}
    <div class="reader-layout"><aside class="toc panel reader-toc"><strong>In this article</strong>${sections.map((s,i)=>link(s.title,'#'+prefix+i)).join('')}${link('Sources & further reading','#'+prefix+'sources')}</aside><div class="reader-body prose">${sections.map((s,i)=>`<section id="${prefix+i}" class="reader-section"><span class="reader-section-number">${String(i+1).padStart(2,'0')}</span><h2>${esc(s.title)}</h2>${markdown(s.text)}</section>`).join('')}<section class="sources reader-section" id="${prefix}sources"><h2>Sources & further reading</h2>${sources.length?`<ol>${sources.map(([label,url])=>`<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} &nearr;</a></li>`).join('')}</ol>`:'<p>Add sources before publishing.</p>'}</section><p class="medical-note">For health education. Speak with a qualified healthcare professional about your symptoms or treatment.</p></div></div>
    ${!preview?`<div class="reader-end"><h2>Keep exploring your health.</h2>${link('Explore the health library','/search','btn primary')}</div>`:''}</article>`;
}
let cleanupReader;
function setupReader(){
  cleanupReader?.();
  const reader=main.querySelector('[data-article-id]'); if(!reader)return;
  const bar=reader.querySelector('.reading-progress span');
  const update=()=>{const top=reader.getBoundingClientRect().top+scrollY;const length=Math.max(1,reader.offsetHeight-innerHeight);bar.style.transform=`scaleX(${Math.max(0,Math.min(1,(scrollY-top)/length))})`;};
  addEventListener('scroll',update,{passive:true});addEventListener('resize',update);update();
  cleanupReader=()=>{removeEventListener('scroll',update);removeEventListener('resize',update);};
  if(!auth.user){
    try{
      const key='medqora-open-'+reader.dataset.articleId+'-'+new Date().toISOString().slice(0,10);
      let eventId=sessionStorage.getItem(key);if(!eventId){eventId=crypto.randomUUID();sessionStorage.setItem(key,eventId);}
      api('/api/opens',{method:'POST',body:JSON.stringify({articleId:reader.dataset.articleId,eventId})}).catch(()=>{});
    }catch{/* Reading remains available if storage is blocked. */}
  }
}
const field = (label, name, value='', opts='') => `<label>${label}<input name="${name}" value="${esc(value)}" ${opts}></label>`;
const area = (label, name, value='', rows=4, hint='') => `<label class="span2">${label}${hint?`<small>${hint}</small>`:''}<textarea name="${name}" rows="${rows}" maxlength="${name==='body'?60000:name==='summary'?600:6000}">${esc(value)}</textarea></label>`;
function login() {
  return `<div class="shell inner"><section class="login-panel"><div class="login-art"><div><span class="eyebrow light">MEDQORA</span><h2>Your publishing desk.</h2></div></div><div class="login-form"><h1>Welcome back</h1><p>Manage health articles, disease guides and editorial drafts.</p>${auth.mode==='sites'?`<p>Sign in with the site owner's authorised account.</p><a class="btn primary" href="/signin-with-chatgpt?return_to=%2Fdashboard" target="_top">Sign in with ChatGPT</a>`:!auth.configured?'<div class="demo-note"><div><h3>Create your admin account</h3><p>In the MedQora project terminal, run <code>npm run admin</code> to choose your email and password. Then reload this page.</p></div></div>':`<form id="login-form">${field('Email address','email','','type="email" required autocomplete="username" maxlength="254"')}${field('Password','password','','type="password" required autocomplete="current-password" maxlength="256"')}<p class="form-error" role="alert"></p><button class="btn primary" type="submit">Sign in</button></form>`}</div></section></div>`;
}
async function dashboard() {
  if (!auth.user) return login();
  const params = new URLSearchParams(location.search);
  const [data,stats] = await Promise.all([api('/api/admin/content?'+params),api('/api/admin/analytics')]);
  return `<section class="shell inner dash"><div class="page-title"><span class="eyebrow">PUBLISHING DESK</span><h1>Your health library</h1><p>Write, add pictures, preview and publish. New posts appear on the homepage and in search automatically.</p></div>${analyticsMarkup(stats)}<div class="dashboard-actions">${link('Write an article','/dashboard/new?type=blogs','btn primary')}${link('Create a disease guide','/dashboard/new?type=diseases','btn')}${link('Export all content','/api/admin/export','btn')}<label class="btn import-label">Import starter drafts<input type="file" id="import-content" accept="application/json,.json" hidden></label></div><form id="admin-filter" class="admin-filter">${field('Search content','q',params.get('q')||'','type="search" maxlength="180"')}<label>Status<select name="status">${['','draft','published'].map(s=>`<option value="${s}" ${params.get('status')===s?'selected':''}>${s||'All statuses'}</option>`).join('')}</select></label><button class="btn" type="submit">Filter</button></form><p class="result-count">${data.total} entries · ${esc(auth.user.email)}</p><div class="panel manage">${data.items.length?data.items.map(item=>`<div class="manage-row"><div>${badge(item.status,item.status==='draft'?'gold':'sage')}<h3>${link(item.title,'/dashboard/edit/'+item.id)}</h3><small>${item.type==='blogs'?'Article':'Disease guide'} · ${esc(item.category)} · Updated ${date(item.updatedAt)}</small></div><div class="form-actions">${item.status==='published'?link('View',urlFor(item),'btn small'):''}${link('Edit','/dashboard/edit/'+item.id,'btn small')}${button('Delete','delete','text-btn danger',`data-id="${item.id}" data-revision="${item.revision}" data-title="${esc(item.title)}"`)}</div></div>`).join(''):empty('Your next article starts here','Write your first article, or download and import the existing starter drafts below.')}</div>${pagination(data,location.href)}<p class="editor-help">${link('Download existing starter drafts','/starter-drafts.json','read')} — seven original sample articles and guides, saved as drafts for your review.</p></section>`;
}
function analyticsMarkup(stats){
  const days=Array.from({length:30},(_,i)=>{const day=new Date(Date.now()-(29-i)*86400000).toISOString().slice(0,10);return {day,opens:stats.daily.find(d=>d.day===day)?.opens||0};});
  const peak=Math.max(1,...days.map(d=>d.opens));
  return `<section class="publisher-stats" aria-label="Readership overview"><div class="stat-grid"><div><span>Article opens / last 30 days</span><strong>${stats.opens}</strong></div><div><span>Published posts</span><strong>${stats.published}</strong></div><div><span>Drafts in progress</span><strong>${stats.drafts}</strong></div></div><div class="stats-detail"><div><h2>Your readership</h2><p>Daily article opens / UTC</p><div class="stats-bars" role="img" aria-label="Daily opens over the last 30 days: ${days.map(d=>d.day+': '+d.opens).join(', ')}">${days.map(d=>`<div title="${d.day}: ${d.opens} opens"><svg viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden="true"><rect x="1" y="${100-Math.max(2,d.opens/peak*100)}" width="8" height="${Math.max(2,d.opens/peak*100)}" rx="2"/></svg></div>`).join('')}</div><small>${days[0].day} to ${days.at(-1).day}</small></div><div><h2>Most opened articles</h2>${stats.top.length?`<ol class="top-posts">${stats.top.map(a=>`<li>${link(a.title,urlFor(a))}<strong>${a.opens}</strong></li>`).join('')}</ol>`:'<p>Your first reader visits will appear here.</p>'}</div></div><p class="editor-help">Opens are counted once per article per browser tab session each day. These are not unique people. Signed-in admin visits are excluded. No reader names, search terms or IP addresses are stored in analytics. Data is retained for 90 days.</p></section>`;
}
function sectionEditor(section={title:'',text:''}){
  return `<div class="section-editor"><div class="section-editor-head"><label>Section heading<input data-section-title value="${esc(section.title)}" maxlength="120" placeholder="e.g. Symptoms or Allergies"></label><div class="section-controls">${button('Up','section-up','btn small','aria-label="Move section up"')}${button('Down','section-down','btn small','aria-label="Move section down"')}${button('Remove','section-remove','text-btn')}</div></div><label>Section text<textarea data-section-text rows="6" maxlength="12000" placeholder="Write in plain language. Start a line with - for a bullet point.">${esc(section.text)}</textarea></label></div>`;
}
function sourceEditor(source=['','']){return `<div class="source-editor"><label>Source name<input data-source-title value="${esc(source[0])}" maxlength="160" placeholder="e.g. NHS"></label><label>Link<input data-source-url type="url" value="${esc(source[1])}" maxlength="2000" placeholder="https://..."></label>${button('Remove','source-remove','text-btn')}</div>`;}
function editor(item) {
  const disease=item.type==='diseases';
  const sections=disease?(item.sections||[]):articleSections(item);
  if(!item.id && !sections.length)sections.push(...['About','Symptoms','Allergies & sensitivities','When to seek medical help'].map(title=>({title,text:''})));
  return `<section class="shell inner dash editor-page"><div class="crumb">${link('Dashboard','/dashboard')} / ${item.id?'Edit':'New'} ${disease?'disease guide':'article'}</div><div class="page-title"><span class="eyebrow">YOUR PUBLISHING DESK</span><h1>${item.id?'Edit your post':'Share something useful.'}</h1><p>Write your sections, add an image, preview, then publish. No coding needed.</p></div><form id="editor-form" class="panel form-grid"><input type="hidden" name="type" value="${item.type}"><div class="span2 editor-state">${badge(item.status||'draft',item.status==='published'?'sage':'gold')}<span id="save-status" role="status">${item.updatedAt?'Last saved '+date(item.updatedAt):'Not saved yet'}</span></div><h2 class="span2 editor-step">01 / The essentials</h2>${field('Article title','title',item.title,'required maxlength="160" placeholder="What is your article about?"')}${field('Author','author',item.author||'MedQora Health Library','required maxlength="100"')}${field('Category','category',item.category||'General Health','required maxlength="80" list="category-list"')}<datalist id="category-list">${categories.map(c=>`<option value="${c}">`).join('')}</datalist>${field('Search keywords (comma separated)','tags',(item.tags||[]).join(', '),'maxlength="1200" placeholder="e.g. cancer, symptoms, screening"')}${area('Short introduction','summary',item.summary,3,'This appears on your homepage card and above the article. Required to publish.')}<details class="span2 editor-advanced"><summary>Article link settings (filled automatically)</summary>${field('URL slug','slug',item.slug,'required maxlength="160" pattern="[a-z0-9]+(-[a-z0-9]+)*"')}<p id="slug-help">/${item.type}/<span id="slug-preview">${esc(item.slug||'your-article-title')}</span></p></details><h2 class="span2 editor-step">02 / Choose your cover</h2><div class="span2 upload-panel"><img id="cover-preview" src="${esc(item.cover||covers[0])}" alt="Cover preview"><div><label class="btn">Upload a picture<input id="cover-upload" type="file" accept="image/png,image/jpeg,image/webp"></label><p>PNG, JPG or WebP, up to 15 MB. Large photos are resized automatically.</p><p id="upload-status" role="status"></p></div></div><input type="hidden" name="cover" value="${esc(item.cover||covers[0])}">${field('Describe the picture for readers using a screen reader','coverAlt',item.coverAlt,'maxlength="200"')}<div class="presets"><strong>Or choose a library picture</strong><div>${covers.map((cover,i)=>`<button type="button" class="preset" data-action="cover" data-value="${cover}" aria-label="Cover option ${i+1}" aria-pressed="${(item.cover||covers[0])===cover}"><img src="${cover}" alt=""></button>`).join('')}</div></div><h2 class="span2 editor-step">03 / Tell the story</h2><p class="span2 editor-help">Each section becomes a heading in the article and its contents menu. Rename, reorder or remove sections. Empty sections are hidden from readers.</p>${disease?`${field('Symptoms (comma separated)','symptoms',item.symptoms,'maxlength="4000"')}${[['overview','About this condition'],['causes','Causes & risk factors'],['diagnosis','Diagnosis'],['medical','Treatment & management'],['prevention','Prevention'],['precautions','When to seek medical help'],['traditional','Ayurvedic perspective (optional)'],['herbal','Complementary care (optional)']].map(([key,label])=>area(label,key,item[key],4)).join('')}`:''}<div id="section-list" class="span2">${sections.map(sectionEditor).join('')}</div><div class="span2">${button('+ Add a section','section-add','btn')}</div><h2 class="span2 editor-step">04 / Sources & review</h2><p class="span2 editor-help">Add at least one reliable source before publishing. Only name a reviewer who has actually reviewed this article.</p><div id="source-list" class="span2">${(item.sources?.length?item.sources:[['','']]).map(sourceEditor).join('')}</div><div class="span2">${button('+ Add a source','source-add','btn')}</div>${field('Reviewed by (optional)','reviewedBy',item.reviewedBy,'maxlength="100"')}${field('Review date (optional)','reviewedOn',item.reviewedOn,'type="date"')}<div class="form-error span2" role="alert" tabindex="-1"></div><div class="form-actions span2 editor-actions"><button class="btn" type="submit" name="intent" value="draft">${item.status==='published'?'Unpublish & save draft':'Save draft'}</button>${button('Preview article','preview','btn')}<button class="btn primary" type="submit" name="intent" value="published">${item.status==='published'?'Update published article':'Publish article'}</button>${link('Back to dashboard','/dashboard','text-btn')}</div></form></section>`;
}
function readEditor() {
  const form=document.querySelector('#editor-form');
  const data=Object.fromEntries(new FormData(form));
  return {...data,body:'',tags:data.tags.split(',').map(t=>t.trim()).filter(Boolean),sections:[...form.querySelectorAll('.section-editor')].map(el=>({title:el.querySelector('[data-section-title]').value.trim(),text:el.querySelector('[data-section-text]').value.trim()})).filter(s=>s.title||s.text),sources:[...form.querySelectorAll('.source-editor')].map(el=>[el.querySelector('[data-source-title]').value.trim(),el.querySelector('[data-source-url]').value.trim()]).filter(s=>s[0]||s[1]),revision:currentArticle?.revision,status:currentArticle?.status||'draft'};
}
async function render() {
  const version = ++renderVersion;
  chrome(); main.setAttribute('aria-busy','true');
  const path = location.pathname.replace(/\/$/,'')||'/'; let html, title;
  try {
    if (path==='/') { html=await home(); title='Health Articles & Disease Guides'; }
    else if (['/blogs','/diseases','/search'].includes(path)) { html=await listing(path==='/search'?'':path.slice(1)); title=path==='/diseases'?'Disease Guides':'Health Articles'; }
    else if (/^\/(blogs|diseases)\/[a-z0-9-]+$/.test(path)) { const article=await api('/api/content'+path); html=articleMarkup(article); title=article.title; }
    else if (path==='/login') { auth=await api('/api/session'); if(auth.user){navigate('/dashboard',true);return;} html=login(); title='Admin Login'; }
    else if (path==='/dashboard') { auth=await api('/api/session'); html=await dashboard(); title='Publishing Dashboard'; }
    else if (path==='/dashboard/new'||/^\/dashboard\/edit\/[a-f0-9-]+$/.test(path)) {
      auth=await api('/api/session');
      if(!auth.user){html=login(); title='Admin Login';}
      else { currentArticle=path==='/dashboard/new'?{type:new URLSearchParams(location.search).get('type')==='diseases'?'diseases':'blogs',status:'draft'}:await api('/api/admin/content/'+path.split('/').pop()); html=editor(currentArticle); title='Article Editor'; }
    } else if (path==='/about'||path==='/consult') { title='About MedQora'; html=`<section class="shell inner prose about-page"><span class="eyebrow">ABOUT MEDQORA</span><h1>A place to understand your health.</h1><p>MedQora brings together health articles and structured disease guides. Explore symptoms, causes, diagnosis, treatment and prevention, with references for further reading.</p><h2>Our editorial approach</h2><p>Articles identify their author and link to their sources. When a medical review has been completed, its reviewer and date appear on the article.</p><h2>Consultations are planned for later</h2><p>Appointment booking is not available yet. The current website is a health education library.</p>${link('Browse the library','/blogs','btn primary')}</section>`; }
    else {title='Page not found'; html='<section class="shell inner"><h1>Page not found</h1><p>The address may have changed or this article may be unpublished.</p>'+link('Browse articles','/blogs','btn')+'</section>';}
    if(version!==renderVersion)return;
    main.innerHTML=html; document.title=title+' | MedQora'; chrome(); animateVisibleContent(); animatePageEntry(); animateCardHover(); animateDna(); setupReader();
    if(location.hash) requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView());
  } catch(error) { if(version!==renderVersion)return; main.innerHTML=`<section class="shell inner"><h1>${error.status===404?'Article not found':'Unable to load this page'}</h1><p role="alert">${esc(error.message)}</p>${button('Try again','retry','btn')}${link('Back to articles','/blogs','btn')}</section>`; }
  finally { if(version===renderVersion) main.removeAttribute('aria-busy'); }
}
function mayLeave() { return !dirty || confirm('You have unsaved changes. Leave without saving?'); }
function navigate(path, replace = false) { if(!mayLeave())return; dirty=false; modal.close(); history[replace?'replaceState':'pushState']({},'',path); activeUrl=location.pathname+location.search+location.hash; render(); window.scrollTo(0,0); main.focus({preventScroll:true}); }
function showModal(content) { modal.innerHTML=`${button('Close','close','btn modal-close')}${content}`; modal.showModal(); }
document.addEventListener('input', event => {
  const form=event.target.closest('#editor-form'); if(!form)return;
  dirty=true; document.querySelector('#save-status').textContent='Unsaved changes';
  if(event.target.name==='title' && !currentArticle.id && !form.elements.slug.dataset.manual) form.elements.slug.value=slugify(event.target.value);
  if(event.target.name==='slug') form.elements.slug.dataset.manual='true';
  document.querySelector('#slug-preview').textContent=form.elements.slug.value||'your-article-title';
});
document.addEventListener('click', async event => {
  const element=event.target.closest('[data-action],a'); if(!element)return;
  const action=element.dataset.action;
  if(!action){if(element.target||element.hasAttribute('download')||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||element.origin!==location.origin||element.getAttribute('href').startsWith('#')||element.pathname.startsWith('/api/')||/\.[a-z]+$/.test(element.pathname))return;event.preventDefault();navigate(element.pathname+element.search+element.hash);return;}
  try {
    if(action==='menu'){const open=document.querySelector('#navlinks').classList.toggle('open'); element.setAttribute('aria-expanded',open);}
    if(action==='retry')render();
    if(action==='reader-size'){const large=main.querySelector('.reader-experience').classList.toggle('reader-large');element.setAttribute('aria-pressed',String(large));element.textContent=large?'Standard text':'Larger text';}
    if(action==='reader-print')window.print();
    if(action?.startsWith('section-') || action?.startsWith('source-')){
      const list=document.querySelector(action.startsWith('section-')?'#section-list':'#source-list');
      const row=element.closest('.section-editor,.source-editor');
      if(action==='section-add'){if(list.children.length>=24)throw new Error('Use up to 24 sections.');list.insertAdjacentHTML('beforeend',sectionEditor());list.lastElementChild.querySelector('input').focus();}
      if(action==='source-add'){if(list.children.length>=20)throw new Error('Use up to 20 sources.');list.insertAdjacentHTML('beforeend',sourceEditor());list.lastElementChild.querySelector('input').focus();}
      if(action.endsWith('-remove')){if(![...row.querySelectorAll('input,textarea')].some(el=>el.value.trim()) || confirm('Remove this section or source? Unsaved text in it will be lost.'))row.remove();}
      if(action==='section-up' && row.previousElementSibling)list.insertBefore(row,row.previousElementSibling);
      if(action==='section-down' && row.nextElementSibling)list.insertBefore(row.nextElementSibling,row);
      dirty=true;document.querySelector('#save-status').textContent='Unsaved changes';
    }
    if(action==='close')modal.close();
    if(action==='copy'){try{await navigator.clipboard.writeText(location.href);toast('Article link copied');}catch{showModal('<h2>Share article</h2>'+field('Article URL','url',location.href,'readonly'));}}
    if(action==='logout'){if(!mayLeave())return;dirty=false;if(auth.mode==='sites'){location.href='/signout-with-chatgpt?return_to=%2F';return;}await api('/api/logout',{method:'POST',body:'{}'});auth.user=null;navigate('/');}
    if(action==='cover'){document.querySelector('[name="cover"]').value=element.dataset.value;document.querySelector('#cover-preview').src=element.dataset.value;document.querySelectorAll('.preset').forEach(b=>b.setAttribute('aria-pressed',b===element));dirty=true;document.querySelector('#save-status').textContent='Unsaved changes';}
    if(action==='format'){const input=document.querySelector('[name="body"]'),value=element.dataset.value,text=input.value.slice(input.selectionStart,input.selectionEnd)||'Text';input.setRangeText(value==='**'?value+text+value:'\n'+value+text,input.selectionStart,input.selectionEnd,'select');input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();}
    if(action==='preview'){const item={...currentArticle,...readEditor()};item.sources=item.sources.filter(([,url])=>{try{return new URL(url).protocol==='https:';}catch{return false;}});showModal(articleMarkup(item,true));}
    if(action==='delete')showModal(`<h2>Delete this entry?</h2><p>“${esc(element.dataset.title)}” will be permanently removed. You can unpublish it in the editor instead.</p><div class="form-actions">${button('Keep entry','close','btn')}${button('Delete permanently','confirm-delete','btn delete-btn',`data-id="${element.dataset.id}" data-revision="${element.dataset.revision}"`)}</div>`);
    if(action==='confirm-delete'){element.disabled=true;try{await api('/api/admin/content/'+element.dataset.id,{method:'DELETE',body:JSON.stringify({revision:Number(element.dataset.revision)})});modal.close();toast('Entry deleted');render();}finally{element.disabled=false;}}
  }catch(error){toast(error.message);}
});
document.addEventListener('submit', async event => {
  event.preventDefault(); const form=event.target, data=Object.fromEntries(new FormData(form));
  if(form.id==='search-form'){const params=new URLSearchParams();if(data.q)params.set('q',data.q);if(data.category)params.set('category',data.category);navigate((data.type?'/'+data.type:'/search')+'?'+params);return;}
  if(form.id==='admin-filter'){const params=new URLSearchParams();if(data.q)params.set('q',data.q);if(data.status)params.set('status',data.status);navigate('/dashboard?'+params);return;}
  const errorNode=form.querySelector('.form-error'); if(errorNode)errorNode.textContent='';
  const buttons=[...form.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
  try {
    if(form.id==='login-form'){await api('/api/login',{method:'POST',body:JSON.stringify(data)});auth=await api('/api/session');navigate('/dashboard');}
    if(form.id==='editor-form'){
      const article=readEditor();article.status=event.submitter?.value||'draft';
      const saved=await api('/api/admin/content'+(currentArticle.id?'/'+currentArticle.id:''),{method:currentArticle.id?'PUT':'POST',body:JSON.stringify(article)});
      dirty=false;currentArticle=saved;toast(article.status==='published'?'Published successfully':'Draft saved');navigate('/dashboard/edit/'+saved.id,true);
    }
  }catch(error){if(errorNode){errorNode.textContent=error.message;errorNode.focus();}else toast(error.message);}
  finally{buttons.forEach(b=>b.disabled=false);}
});
document.addEventListener('change', async event => {
  if(event.target.id==='cover-upload'){
    const file=event.target.files[0];if(!file)return;
    const form=event.target.closest('form'), status=form.querySelector('#upload-status');
    const controls=[...form.querySelectorAll('button,input[type="file"]')];controls.forEach(el=>el.disabled=true);
    status.textContent='Preparing and uploading your image...';
    try{
      if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>15000000)throw new Error('Choose a PNG, JPG or WebP image under 15 MB.');
      const bitmap=await createImageBitmap(file);const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.82));
      if(!blob||blob.size>1500000)throw new Error('This image is too detailed. Try a smaller picture.');
      const response=await fetch('/api/admin/media',{method:'POST',credentials:'same-origin',headers:{'Content-Type':blob.type},body:blob});
      const result=await response.json();if(!response.ok)throw new Error(result.error||'Image upload failed.');
      if(!form.isConnected)return;
      form.elements.cover.value=result.url;form.querySelector('#cover-preview').src=result.url;dirty=true;form.querySelector('#save-status').textContent='Unsaved changes';status.textContent='Image ready. Save or publish the article to use it.';
    }catch(error){status.textContent=error.message;}finally{controls.forEach(el=>el.disabled=false);event.target.value='';}
    return;
  }
  if(event.target.id!=='import-content')return;
  const file=event.target.files[0];if(!file)return;
  try {
    if(file.size>2000000)throw new Error('Choose a JSON export smaller than 2 MB.');
    const data=JSON.parse(await file.text());if(!Array.isArray(data.articles)||data.articles.length>100)throw new Error('Choose a MedQora export with up to 100 entries.');
    if(!confirm(`Import ${data.articles.length} entries as drafts? Existing entries will not be replaced.`))return;
    let imported=0;const failures=[];
    for(const article of data.articles){try{await api('/api/admin/content',{method:'POST',body:JSON.stringify({...article,status:'draft'})});imported++;}catch(error){failures.push(`${article.title}: ${error.message}`);}}
    await render();showModal(`<h2>Import complete</h2><p>${imported} drafts imported.</p>${failures.length?'<ul>'+failures.map(f=>`<li>${esc(f)}</li>`).join('')+'</ul>':''}`);
  }catch(error){toast(error.message);}
  finally{event.target.value='';}
});
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
window.addEventListener('popstate',()=>{if(!mayLeave()){history.pushState({},'',activeUrl);return;}dirty=false;activeUrl=location.pathname+location.search+location.hash;modal.close();render();});
window.addEventListener('error',event=>{const img=event.target;if(img?.tagName==='IMG'&&img.getAttribute('src')!==covers[0])img.src=covers[0];},true);
prefersReducedMotion.addEventListener('change',()=>{animateVisibleContent();animateCardHover();});
try{auth=await api('/api/session');await render();}catch(error){main.innerHTML=`<section class="shell inner"><h1>Start the MedQora backend</h1><p>${esc(error.message)}</p><p>Run <code>npm start</code> in the MedQora project folder.</p>${button('Try again','reload','btn')}</section>`;document.querySelector('[data-action="reload"]').addEventListener('click',()=>location.reload());}
