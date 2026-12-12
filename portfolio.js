(() => {
  const get = id => document.getElementById(id);
  const viewer = get("gallery-viewer");
  const select = get("gallery-album");
  const stage = get("gallery-expand");
  const image = get("gallery-image");
  const caption = get("gallery-caption");
  const position = get("gallery-position");
  const strip = get("gallery-strip");
  const play = get("gallery-play");
  const dialog = get("gallery-dialog");
  const dialogImage = dialog.querySelector("img");
  const dialogCaption = dialog.querySelector("p");
  const albumGrid = get("gallery-albums");
  const photoGrid = get("gallery-photo-grid");
  const photos = get("gallery-photos");
  const photoHeading = get("gallery-photo-heading");
  const gridToggle = get("gallery-grid-toggle");
  const more = get("gallery-more");
  const clips = get("gallery-clips");
  const albums = portfolioCatalog.filter(album => album.images.length);
  const newBandIds = new Set(["scotts", "larz-kristerz", "framed"]);
  const pageSize = 10;
  let active = null;
  let index = 0;
  let timer = null;
  let stripStart = -1;

  function mediaUrl(path) {
    return "assets/portfolio/" + path.split("/").map(encodeURIComponent).join("/");
  }

  function countText(count) {
    return count.toLocaleString("sv-SE") + (count === 1 ? " bild" : " bilder");
  }

  function photoTitle(photo) {
    const title = (photo.album ?? active).title;
    return photo.section ? title + " · " + photo.section : title;
  }

  function preview(photo) {
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.src = mediaUrl(photo.src);
    return img;
  }

  function thumbnail(photo, photoIndex, openLarge = false) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "gallery-thumb";
    button.dataset.index = photoIndex;
    button.setAttribute("aria-label", "Bild " + (photoIndex + 1) + ", " + photoTitle(photo));
    button.append(preview(photo));
    button.addEventListener("click", () => {
      stop();
      // Keep the selected thumbnail in place when it has keyboard focus.
      show(photoIndex, !openLarge);
      if (openLarge) openDialog();
    });
    return button;
  }

  function setCurrent(container) {
    for (const button of container.children) {
      if (Number(button.dataset.index) === index) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    }
  }

  function updateDialog() {
    const photo = active.images[index];
    dialogImage.src = image.src;
    dialogImage.alt = photoTitle(photo);
    dialogCaption.textContent = caption.textContent + " · " + position.textContent;
  }

  function show(next, keepStrip = false) {
    const count = active.images.length;
    index = (next + count) % count;
    const photo = active.images[index];
    const title = photoTitle(photo);
    image.alt = title;
    image.src = mediaUrl(photo.src);
    caption.textContent = title;
    position.textContent = (index + 1) + " / " + count;

    const stripCount = 5;
    const start = Math.max(0, Math.min(index - 2, count - stripCount));
    if (start !== stripStart && !keepStrip) {
      strip.replaceChildren(...active.images.slice(start, start + stripCount)
        .map((item, offset) => thumbnail(item, start + offset)));
      stripStart = start;
    }
    setCurrent(strip);
    setCurrent(photos);
    if (dialog.open) updateDialog();
  }

  function stop() {
    if (timer === null) return;
    clearInterval(timer);
    timer = null;
    play.setAttribute("aria-pressed", "false");
    play.textContent = "▷ Starta bildspel";
  }

  function move(step) {
    stop();
    show(index + step);
  }

  function loadMore() {
    const start = photos.childElementCount;
    const batch = active.images.slice(start, start + pageSize);
    photos.append(...batch.map((photo, offset) => thumbnail(photo, start + offset, true)));
    const remaining = active.images.length - photos.childElementCount;
    more.hidden = remaining === 0;
    more.textContent = "Visa " + Math.min(pageSize, remaining) + " bilder till";
    setCurrent(photos);
  }

  function setGridOpen(open) {
    photoGrid.hidden = !open;
    gridToggle.setAttribute("aria-expanded", String(open));
    gridToggle.textContent = open ? "Dölj bilder" : "Visa bilder";
    if (open && !photos.childElementCount) loadMore();
  }

  function showAlbumPhotos() {
    viewer.classList.add("gallery-viewer--album-open");
    setGridOpen(true);
    photoHeading.focus({ preventScroll: true });
    photoGrid.scrollIntoView();
  }

  function choose(album) {
    stop();
    active = album;
    select.value = album.id;
    stripStart = -1;
    photos.replaceChildren();
    setGridOpen(false);
    photoHeading.textContent = album.title;
    get("gallery-total").textContent = countText(album.images.length);

    for (const button of [...viewer.querySelectorAll(".gallery-arrow"), ...dialog.querySelectorAll(".gallery-arrow"), play]) {
      button.disabled = album.images.length < 2;
    }
    for (const card of albumGrid.children) {
      if (card.dataset.album === album.id) card.setAttribute("aria-current", "true");
      else card.removeAttribute("aria-current");
    }

    clips.hidden = !album.videos?.length;
    clips.open = false;
    const clipList = clips.querySelector("ul");
    clipList.replaceChildren();
    if (album.videos?.length) {
      clips.querySelector("summary").textContent = "Videoklipp (" + album.videos.length + ")";
      album.videos.forEach((source, offset) => {
        const li = document.createElement("li");
        const link = document.createElement("a");
        link.href = mediaUrl(source);
        link.textContent = "Spela klipp " + (offset + 1);
        li.append(link);
        clipList.append(li);
      });
    }
    show(0);
  }

  function openDialog() {
    stop();
    updateDialog();
    dialog.showModal();
  }

  function updateHash() {
    if (!location.hash || location.hash === "#album") {
      stop();
      active = null;
      viewer.hidden = true;
      viewer.classList.remove("gallery-viewer--album-open");
      photos.replaceChildren();
      setGridOpen(false);
      select.value = "";
      for (const card of albumGrid.children) card.removeAttribute("aria-current");
      if (location.hash) get("album").scrollIntoView();
      return;
    }

    let id;
    try {
      id = decodeURIComponent(location.hash.slice(1));
    } catch {
      return;
    }
    const selected = albums.find(album => album.id === id);
    if (selected) {
      viewer.hidden = false;
      if (selected !== active) choose(selected);
      showAlbumPhotos();
    }
  }

  function addSwipe(surface) {
    let origin = null;
    let swiped = false;
    surface.addEventListener("pointerdown", event => {
      origin = event.pointerType === "touch" ? event.clientX : null;
      swiped = false;
    });
    surface.addEventListener("pointercancel", () => { origin = null; });
    surface.addEventListener("pointerup", event => {
      if (origin === null) return;
      const distance = event.clientX - origin;
      origin = null;
      if (Math.abs(distance) < 50) return;
      swiped = true;
      move(distance > 0 ? -1 : 1);
    });
    surface.addEventListener("click", event => {
      if (!swiped || event.detail === 0) return;
      swiped = false;
      event.stopImmediatePropagation();
    }, true);
  }

  const menuButton = get("menuBtn");
  const mobileNav = get("mobileNav");
  menuButton.addEventListener("click", () => {
    const open = menuButton.getAttribute("aria-expanded") === "false";
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "St\u00e4ng meny" : "\u00d6ppna meny");
    menuButton.classList.toggle("is-open", open);
    mobileNav.classList.toggle("is-open", open);
    mobileNav.setAttribute("aria-hidden", String(!open));
  });

  if (!albums.length) return;

  select.add(new Option("Välj ett album", ""));
  for (const album of albums) {
    select.add(new Option(album.title, album.id));
    const card = document.createElement("a");
    card.className = "gallery-album-card";
    card.dataset.album = album.id;
    card.href = "#" + encodeURIComponent(album.id);
    const title = document.createElement("strong");
    title.textContent = album.title;
    const count = document.createElement("span");
    count.textContent = countText(album.images.length);
    card.append(preview(album.images[0]), title, count);
    if (newBandIds.has(album.id)) {
      card.classList.add("gallery-album-card--new");
      const badge = document.createElement("span");
      badge.className = "gallery-album-card__badge";
      badge.textContent = "Nytt band";
      card.append(badge);
    }
    card.addEventListener("click", () => {
      if (location.hash === card.hash) showAlbumPhotos();
    });
    albumGrid.append(card);
  }

  updateHash();
  window.addEventListener("hashchange", updateHash);
  select.addEventListener("change", () => {
    const selected = albums.find(album => album.id === select.value);
    if (!selected) return;
    viewer.hidden = false;
    choose(selected);
    history.replaceState(null, "", "#" + encodeURIComponent(active.id));
    showAlbumPhotos();
  });
  get("gallery-prev").addEventListener("click", () => move(-1));
  get("gallery-next").addEventListener("click", () => move(1));
  play.addEventListener("click", () => {
    if (timer !== null) {
      stop();
      return;
    }
    timer = setInterval(() => { if (image.complete) show(index + 1); }, 5000);
    play.setAttribute("aria-pressed", "true");
    play.textContent = "Ⅱ Pausa bildspel";
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  stage.addEventListener("click", openDialog);
  image.addEventListener("error", () => { image.alt = "Bilden kunde inte laddas · " + caption.textContent; });
  dialog.querySelector(".gallery-dialog__close").addEventListener("click", () => dialog.close());
  dialog.querySelector(".gallery-arrow--prev").addEventListener("click", () => move(-1));
  dialog.querySelector(".gallery-arrow--next").addEventListener("click", () => move(1));
  for (const surface of [stage, dialog.querySelector(".gallery-dialog__stage")]) addSwipe(surface);

  for (const surface of [viewer.querySelector(".gallery-frame"), dialog]) {
    surface.addEventListener("keydown", event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    });
  }

  gridToggle.addEventListener("click", () => setGridOpen(photoGrid.hidden));
  more.addEventListener("click", () => {
    const start = photos.childElementCount;
    loadMore();
    photos.children[start]?.focus();
  });
})();
