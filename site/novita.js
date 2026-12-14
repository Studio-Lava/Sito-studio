'use strict';
(() => {
function validArticle(article) {
  const permalink = /^https:\/\/(?:www\.)?instagram\.com\/(?:studio_lava_cdl\/)?p\/[A-Za-z0-9_-]+\/?$/;
  const imagePath = /^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:webp|png|jpe?g|avif)$/i;
  return article && typeof article.key === 'string' && /^ig-[0-9]+$/.test(article.key)
    && ['title', 'summary', 'category', 'date', 'display', 'post'].every(field => typeof article[field] === 'string')
    && article.title.trim() && /^\d{4}-\d{2}-\d{2}$/.test(article.date) && permalink.test(article.post)
    && Array.isArray(article.slides) && article.slides.length >= 2 && article.slides.length <= 20
    && article.slides.every(slide => slide && typeof slide.title === 'string'
        && typeof slide.src === 'string' && imagePath.test(slide.src));
}

// Un articolo con testo redazionale precede il carosello sullo stesso argomento.
// I dati del lettore restano disponibili anche quando la cache contiene meno notizie.
const grid = document.querySelector('.stories');
const known = new Set(grid.dataset.note.split(','));
const codes = new Set(grid.dataset.post.split(','));
const archive = !!document.querySelector('#cerca');
const packed = document.getElementById('dati-caroselli');
const additions = JSON.parse(document.getElementById('dati-studio').textContent);
const incoming = Object.values(JSON.parse(packed.textContent));
const models = document.getElementById('social').content.querySelectorAll('article');
const fragment = document.createDocumentFragment();

for (const [index, post] of incoming.entries()) {
  if (!validArticle(post) || known.has(post.key) || document.getElementById(post.key)) continue;
  const code = post.post.split('/').filter(Boolean).pop();
  if (codes.has(code)) continue;
  if (!archive && fragment.children.length >= 3) break;
  known.add(post.key);
  codes.add(code);
  additions[post.key] = post;

  const item = (models[index] || models[0]).cloneNode(true);
  item.removeAttribute('class');
  item.id = post.key;
  item.tabIndex = -1;
  item.dataset.date = post.date;
  item.dataset.timestamp = typeof post.timestamp === 'string' ? post.timestamp : '';
  const meta = item.querySelector('.meta');
  meta.className = 'date';
  meta.querySelector('span').textContent = post.category;
  const time = meta.querySelector('time');
  time.dateTime = post.date;
  time.textContent = post.display;
  const headline = document.createElement('button');
  headline.type = 'button';
  headline.setAttribute('aria-haspopup','dialog');
  headline.textContent = post.title;
  headline.dataset.read = post.key;
  item.querySelector('.story-title').replaceChildren(headline);
  item.querySelector('p').textContent = post.summary;
  const cover = item.querySelector('.jacket');
  cover.dataset.read = post.key;
  cover.setAttribute('aria-label','Sfoglia il carosello · '+post.title);
  cover.querySelector('img').src = post.slides[0].src;
  item.querySelector('a.textlink').href = post.post;
  fragment.append(item);
}
if (fragment.children.length) {
  // Stesso ordine del programma di sincronizzazione, anche per più uscite nella stessa giornata.
  const desc = (a,b) => a===b ? 0 : (a>b ? -1 : 1);
  const sorted = [...fragment.children,...grid.children].sort((a,b)=>
    desc(a.dataset.date,b.dataset.date) || desc(a.dataset.timestamp,b.dataset.timestamp) || desc(a.id,b.id));
  grid.replaceChildren(...sorted);
  if (!archive) sorted.slice(3).forEach(card=>card.hidden=true);
}
packed.textContent = JSON.stringify(additions);
})();
