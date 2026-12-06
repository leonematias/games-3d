// Links work without JavaScript. Fit whole books on the shelf and offer
// arrow buttons when there are more books than fit, alongside swipe and Tab.
const books = document.querySelector('#books');
const prev = document.querySelector('#prev');
const next = document.querySelector('#next');

function updateArrows() {
  prev.hidden = books.scrollLeft < 1;
  next.hidden = books.scrollLeft + books.clientWidth >= books.scrollWidth - 1;
}

new ResizeObserver(() => {
  const cover = books.querySelector('.cover');
  if (!cover) return;
  const slots = Math.max(1, Math.floor(books.clientWidth / (cover.offsetWidth + 48)));
  books.style.setProperty('--slots', Math.min(slots, books.children.length));
  updateArrows();
}).observe(books);

function turn(direction) {
  books.scrollBy({
    left: direction * books.firstElementChild.offsetWidth,
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
  });
}

prev.onclick = () => turn(-1);
next.onclick = () => turn(1);
books.addEventListener('scroll', updateArrows);
