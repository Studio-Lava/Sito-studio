const posts = new Map(Object.entries(JSON.parse(document.getElementById("dati-caroselli").textContent)));
const dialog = document.getElementById('lettore');
const heading = dialog.querySelector('h2');
const published = dialog.querySelector('#lettore-data time');
const picture = document.getElementById('slide-img');
const statusText = document.getElementById('slide-status');
const previous = dialog.querySelector('.prev');
const next = dialog.querySelector('.next');
const instagram = dialog.querySelector('.reader-ig');
let post;
let slideIndex = 0;
let trigger;

function showSlide(index) {
  if (index < 0 || index >= post.slides.length) return;
  slideIndex = index;
  const slide = post.slides[index];
  picture.src = slide.src;
  picture.alt = slide.title;
  statusText.textContent = (index + 1) + ' di ' + post.slides.length;
  previous.disabled = index === 0;
  next.disabled = index === post.slides.length - 1;
  if (next.disabled && document.activeElement === next) previous.focus();
  if (previous.disabled && document.activeElement === previous) next.focus();
}

for (const button of document.querySelectorAll('[data-read]')) {
  button.addEventListener('click', () => {
    trigger = button;
    post = posts.get(button.dataset.read);
    heading.textContent = post.title;
    published.dateTime = post.date;
    const day = post.display.replace(/^1 /, '1° ');
    published.textContent = (/^(8|11) /.test(day) ? 'l’' : 'il ') + day;
    instagram.href = post.post;
    showSlide(0);
    dialog.showModal();
  });
}
previous.addEventListener('click', () => showSlide(slideIndex - 1));
next.addEventListener('click', () => showSlide(slideIndex + 1));
dialog.querySelector('.close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => trigger?.focus());
dialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    showSlide(slideIndex + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});
let touchStart;
picture.addEventListener('touchstart', event => {
  if (event.touches.length === 1) touchStart = [event.touches[0].clientX, event.touches[0].clientY];
}, { passive: true });
picture.addEventListener('touchend', event => {
  if (!touchStart) return;
  const dx = event.changedTouches[0].clientX - touchStart[0];
  const dy = event.changedTouches[0].clientY - touchStart[1];
  touchStart = null;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) showSlide(slideIndex + (dx < 0 ? 1 : -1));
}, { passive: true });
picture.addEventListener('touchcancel', () => { touchStart = null; });
