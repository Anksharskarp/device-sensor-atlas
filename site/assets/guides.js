const index = document.querySelector('#guide-index');
const search = index.querySelector('input');
const groups = [...index.querySelectorAll('section')];
const wide = matchMedia('(min-width: 48.01rem)');

function layout() {
  index.open = wide.matches;
}
wide.addEventListener('change', layout);
layout();

function filter() {
  const words = search.value.trim().toLowerCase().split(/\s+/);
  let count = 0;
  for (const group of groups) {
    const links = group.querySelectorAll('a');
    let shown = 0;
    for (const link of links) {
      const terms = link.textContent.toLowerCase() + ' ' + link.dataset.terms;
      link.hidden = !words.every(word => terms.includes(word));
      if (!link.hidden) shown++;
    }
    group.hidden = shown === 0;
    count += shown;
  }
  index.querySelector('[role=status]').textContent = count ? '' : 'No matching guide';
}
search.hidden = false;
search.oninput = filter;
filter();
index.onkeydown = event => {
  if (event.key !== 'Escape') return;
  if (search.value) {
    event.preventDefault();
    search.value = '';
    filter();
    search.focus();
  } else if (!wide.matches) {
    index.open = false;
    index.querySelector('summary').focus();
  }
};

for (const block of document.querySelectorAll('.guide pre')) {
  const code = block.querySelector('code');
  if (!code || !navigator.clipboard) continue;
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = 'Copy';
  let reset;
  copy.onclick = async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(code.textContent);
      copy.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = document.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent = 'Text selected';
    }
    reset = setTimeout(() => { copy.textContent = 'Copy'; }, 1800);
  };
  const wrapper = document.createElement('div');
  wrapper.className = 'snippet';
  block.replaceWith(wrapper);
  wrapper.append(copy, block);
}
