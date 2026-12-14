// Keep the original media elements and listeners; only arrange the stills.
window.styleProjectBody = (article, item) => {
  article.dataset.detailProject = item.id;
  const photos = Array.from(article.children).filter(node =>
    node.tagName === 'IMG' && item.photos.includes(node.getAttribute('src')));
  if (photos.length) {
    const sequence = document.createElement('div');
    sequence.className = 'body-stills';
    photos[0].before(sequence);
    for (const photo of photos) sequence.append(photo);
    // The opening frame stays large. Supporting production photographs sit together.
    if (['red-tape', 'chargelink'].includes(item.id) && photos.length === 3) {
      sequence.classList.add('body-stills--paired');
      photos.slice(1).forEach(photo => { photo.sizes = '(max-width:700px) 100vw, 48vw'; });
    }
    if (item.id === 'le-mecene') sequence.classList.add('body-stills--cinema');
  }
  if (item.recognition) {
    const note = Array.from(article.children).find(node =>
      node.tagName === 'P' && node.textContent === item.recognition);
    note?.classList.add('body-recognition');
  }
};
