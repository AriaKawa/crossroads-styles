const choices = new Map(Object.entries({
  hibit: "Pixel V2", original: "Pixel V1", classic: "Blocks", sunny: "Sunny",
  diorama: "Diorama", neon: "Neon", paper: "Paper"
}));
const key = "crossroads-hibit-v2-look";
const url = new URL(location.href);
let selected = url.searchParams.get("look");
try { selected ??= localStorage.getItem(key); } catch {}
if (!choices.has(selected)) selected = "hibit";
const released = look => look === "hibit" || look === "original";
const gallery = released(selected) && url.searchParams.get("mode") !== "rat-city";
document.documentElement.dataset.look = selected;
function persist(look) {
  try { localStorage.setItem(key, look); } catch {}
}
persist(selected);
if (gallery && selected === "hibit") {
  for (const [selector, slot] of [
    [".loading-soil","field"], [".loading-crops img","crops"],
    [".farmer-body img:first-child","farmer-body"], [".farmer-hoe","farmer-tool"]
  ]) document.querySelector(selector).src = "./hibit-art/ui/ui-loading-" + slot + ".png";
}
const css = document.createElement("link");
css.rel = "stylesheet";
css.href = new URL(gallery ? "index-DG9VSxnS.css" : "index-CmUO5xAq.css", import.meta.url);
await new Promise((resolve, reject) => {
  css.onload = resolve; css.onerror = reject; document.head.append(css);
});
if (gallery) {
  const {switchGalleryArt} = await import("./pixel-release.js?v=original-rules-1");
  const label = document.createElement("label");
  label.className = "gallery-look";
  const select = document.createElement("select");
  select.setAttribute("aria-label", "Game artwork");
  for (const [id,name] of choices) select.add(new Option(name,id,false,id === selected));
  label.append(select);
  document.body.append(label);
  select.addEventListener("change", async () => {
    const next = select.value;
    const url = new URL(location.href);
    url.searchParams.set("look", next);
    if (!released(next)) { location.assign(url); return; }
    select.disabled = true;
    try {
      await switchGalleryArt(next);
      selected = next;
      persist(next);
      history.replaceState(null, "", url);
    } catch (error) {
      select.value = selected;
      console.error(error);
    } finally { select.disabled = false; }
  });
} else {
  await import("./index-BmmlhHan.js?v=original-rules-1");
}
