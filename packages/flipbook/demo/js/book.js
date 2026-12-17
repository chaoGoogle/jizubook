(() => {
  const bookEl = document.getElementById('book');
  const curEl = document.getElementById('cur');
  const totalEl = document.getElementById('total');
  const thumbsEl = document.getElementById('thumbs');
  const toolbarEl = document.querySelector('.toolbar');
  if (!bookEl || !curEl || !totalEl || !thumbsEl || !toolbarEl) return;

  const pageNodes = Array.from(bookEl.querySelectorAll('.page'));

  const book = new window.OpenLeaf.FlipBook(bookEl, {
    width: 480,
    height: 640,
    minWidth: 260,
    maxWidth: 960,
    minHeight: 340,
    maxHeight: 1280,
    showCover: true,
    softCover: true,
    autoCenter: true,
    fitToContainer: true,
    peelCorner: true,
    flippingTime: 1000,
    keyboard: true,
    wheel: true,
    wheelTarget: document.querySelector('.stage'),
    hashSync: true,
    fadeIn: true,
  });

  const buttons = {
    first: toolbarEl.querySelector('[data-act="first"]'),
    prev: toolbarEl.querySelector('[data-act="prev"]'),
    next: toolbarEl.querySelector('[data-act="next"]'),
    last: toolbarEl.querySelector('[data-act="last"]'),
  };

  const thumbEls = [];
  let activeThumbIdx = -1;

  const frag = document.createDocumentFragment();
  pageNodes.forEach((p, i) => {
    const t = document.createElement('button');
    t.type = 'button';
    t.className = `thumb${p.classList.contains('page-cover') ? ' cover' : ''}`;
    t.textContent = String(i + 1);
    t.setAttribute('aria-label', `跳转到第 ${i + 1} 页`);
    t.addEventListener('click', () => book.flip(i));
    thumbEls.push(t);
    frag.appendChild(t);
  });
  thumbsEl.appendChild(frag);

  const updateUI = (page, total) => {
    curEl.textContent = String(page + 1);
    totalEl.textContent = String(total);

    if (buttons.first) buttons.first.disabled = page === 0;
    if (buttons.prev) buttons.prev.disabled = page === 0;
    if (buttons.next) buttons.next.disabled = page >= total - 1;
    if (buttons.last) buttons.last.disabled = page >= total - 1;

    if (activeThumbIdx !== page) {
      if (activeThumbIdx >= 0) thumbEls[activeThumbIdx]?.classList.remove('active');
      thumbEls[page]?.classList.add('active');
      activeThumbIdx = page;
    }
  };

  book.on('ready', (e) => updateUI(e.page, e.pageCount));
  book.on('flip', (e) => updateUI(e.page, e.pageCount));

  toolbarEl.addEventListener('click', (e) => {
    const b = e.target?.closest?.('button');
    if (!b) return;
    switch (b.dataset.act) {
      case 'first':
        book.first();
        break;
      case 'prev':
        book.prev();
        break;
      case 'next':
        book.next();
        break;
      case 'last':
        book.last();
        break;
      case 'thumbs':
        thumbsEl.classList.toggle('show');
        break;
      case 'full':
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.()?.catch(() => {});
        } else {
          document.exitFullscreen?.()?.catch(() => {});
        }
        break;
    }
  });

  document.addEventListener('fullscreenchange', () => {
    book.update();
  });

  // 目录跳转（data-go 为 1-based 页码）
  bookEl.addEventListener(
    'click',
    (e) => {
      const li = e.target?.closest?.('[data-go]');
      if (!li) return;
      e.stopPropagation();
      const targetPage = Number.parseInt(li.dataset.go, 10) - 1;
      if (Number.isFinite(targetPage)) {
        book.flip(targetPage);
      }
    },
    true
  );
})();
