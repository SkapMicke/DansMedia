(() => {
  const bands = homepageBands.filter(band => band.images.length);
  if (!bands.length) {
    console.error("Inga bandbilder hittades för startsidans bildspel.");
    return;
  }

  const shuffle = items => {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  const imageUrl = path => "assets/portfolio/" + path.split("/").map(encodeURIComponent).join("/");
  const chooseImage = band => band.images[Math.floor(Math.random() * band.images.length)];
  const heroPhoto = document.getElementById("home-hero-photo");
  const heroBand = document.getElementById("home-hero-band");
  const controls = document.getElementById("home-slideshow-controls");
  const toggle = document.getElementById("home-slideshow-toggle");
  const next = document.getElementById("home-slideshow-next");
  const refresh = document.getElementById("home-albums-refresh");
  const cards = [...document.querySelectorAll(".home-album")];
  const heroOrder = shuffle(bands);
  const cardOrder = shuffle(bands);
  let heroIndex = 0;
  let cardIndex = 0;
  let requestId = 0;
  let changes = 0;
  let playing = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function showNextHero() {
    const band = heroOrder[heroIndex];
    heroIndex = (heroIndex + 1) % heroOrder.length;
    const src = imageUrl(chooseImage(band));
    const request = ++requestId;
    const image = new Image();
    image.onload = () => {
      if (request !== requestId) return;
      heroPhoto.src = src;
      heroPhoto.alt = band.title + " i portfolion";
      heroBand.textContent = band.title;
    };
    image.onerror = () => console.error("Kunde inte läsa in bildspelsbilden:", src);
    image.src = src;
  }

  function showAlbums() {
    cards.forEach((card, index) => {
      const band = cardOrder[(cardIndex + index) % cardOrder.length];
      const image = card.querySelector("img");
      card.href = "portfolio.html#" + encodeURIComponent(band.id);
      image.src = imageUrl(chooseImage(band));
      image.alt = band.title + " i portfolion";
      card.querySelector(".home-album__caption span").textContent = band.title;
    });
    cardIndex = (cardIndex + cards.length) % cardOrder.length;
  }

  function updateToggle() {
    toggle.textContent = playing ? "Pausa bildspel" : "Starta bildspel";
    toggle.setAttribute("aria-pressed", String(!playing));
  }

  controls.hidden = false;
  refresh.hidden = false;
  updateToggle();
  showNextHero();
  showAlbums();
  toggle.addEventListener("click", () => {
    playing = !playing;
    updateToggle();
  });
  next.addEventListener("click", showNextHero);
  refresh.addEventListener("click", showAlbums);
  window.setInterval(() => {
    if (!playing || document.hidden) return;
    showNextHero();
    changes++;
    if (changes % 3 === 0 && !document.querySelector(".home-albums").contains(document.activeElement)) showAlbums();
  }, 9000);
})();
