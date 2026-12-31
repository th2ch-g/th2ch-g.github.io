export function setupDeferredImages(): void {
  const images = document.querySelectorAll<HTMLImageElement>('.masonry img[data-src], article img[data-post-src]');
  if (!images.length) return;
  const load = (image: HTMLImageElement) => {
    const source = image.dataset.postSrc || image.dataset.src;
    if (!source) return;
    image.loading = 'eager';
    if (image.dataset.srcset) {
      image.addEventListener('error', () => image.removeAttribute('srcset'), { once: true });
      image.srcset = image.dataset.srcset;
      delete image.dataset.srcset;
    }
    image.src = source;
    delete image.dataset.src;
    delete image.dataset.postSrc;
  };

  if (!('IntersectionObserver' in window)) {
    images.forEach(load);
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      load(entry.target as HTMLImageElement);
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '300px 0px' });
  images.forEach((image) => observer.observe(image));
  window.addEventListener('beforeprint', () => {
    observer.disconnect();
    images.forEach(load);
  });
}
