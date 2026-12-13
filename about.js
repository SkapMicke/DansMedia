(() => {
  const slides = [...document.querySelectorAll(".aboutSonyHero__slides img")];
  const toggle = document.getElementById("about-slideshow-toggle");
  const bands = portfolioCatalog.filter(album =>
    !["alingsascountryfest2026", "livefoto", "promo", "ovrigt"].includes(album.id) &&
    album.images.some(image => image.display)
  );
  if (!bands.length) {
    console.error("Inga bandbilder hittades för bildspelet på Om mig.");
    return;
  }

  for (let i = bands.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bands[i], bands[j]] = [bands[j], bands[i]];
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let playing = !reducedMotion.matches;
  let active = 0;
  let nextBand = 0;
  let requestId = 0;

  function updateToggle() {
    toggle.textContent = playing ? "Pausa bildspel" : "Starta bildspel";
  }

  function nextSlide() {
    const band = bands[nextBand];
    nextBand = (nextBand + 1) % bands.length;
    const images = band.images.filter(image => image.display);
    const src = images[Math.floor(Math.random() * images.length)].display;
    const request = ++requestId;
    const image = new Image();
    image.onload = () => {
      if (request !== requestId || !playing) return;
      const next = 1 - active;
      slides[next].src = src;
      slides[next].classList.add("is-visible");
      slides[active].classList.remove("is-visible");
      active = next;
    };
    image.onerror = () => console.error("Kunde inte läsa in bakgrundsbilden:", src);
    image.src = src;
  }

  toggle.hidden = false;
  updateToggle();
  toggle.addEventListener("click", () => {
    playing = !playing;
    if (!playing) requestId++;
    updateToggle();
  });
  reducedMotion.addEventListener("change", event => {
    if (!event.matches) return;
    playing = false;
    requestId++;
    updateToggle();
  });
  window.setInterval(() => {
    if (playing) nextSlide();
  }, 9000);
})();
