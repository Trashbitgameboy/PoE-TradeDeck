/*
 * PoE TradeDeck – base classes and ascendancies for folder icons
 * (base classes carry base: true and come right before their ascendancies).
 * Names generated from GGG's official passive tree exports
 * (github.com/grindinggear/skilltree-export and poe2-skilltree-export).
 * Portraits are loaded at runtime from poe.ninja, not bundled:
 * https://assets.poe.ninja/<game>/classes/<img>.webp
 */
(() => {
  const imageUrl = (game, img) => `https://assets.poe.ninja/${game}/classes/${img}.webp`;
  const LIST = {
    poe1: [{"id": "Scion", "name": "Scion", "cls": "Scion", "img": "scion", "base": true}, {"id": "Ascendant", "name": "Ascendant", "cls": "Scion", "img": "ascendant"}, {"id": "Reliquarian", "name": "Reliquarian", "cls": "Scion", "img": "reliquarian"}, {"id": "Luminary", "name": "Luminary", "cls": "Scion", "img": "luminary"}, {"id": "Marauder", "name": "Marauder", "cls": "Marauder", "img": "marauder", "base": true}, {"id": "Juggernaut", "name": "Juggernaut", "cls": "Marauder", "img": "juggernaut"}, {"id": "Berserker", "name": "Berserker", "cls": "Marauder", "img": "berserker"}, {"id": "Chieftain", "name": "Chieftain", "cls": "Marauder", "img": "chieftain"}, {"id": "Ranger", "name": "Ranger", "cls": "Ranger", "img": "ranger", "base": true}, {"id": "Raider", "name": "Raider", "cls": "Ranger", "img": "warden"}, {"id": "Deadeye", "name": "Deadeye", "cls": "Ranger", "img": "deadeye"}, {"id": "Pathfinder", "name": "Pathfinder", "cls": "Ranger", "img": "pathfinder"}, {"id": "Witch", "name": "Witch", "cls": "Witch", "img": "witch", "base": true}, {"id": "Occultist", "name": "Occultist", "cls": "Witch", "img": "occultist"}, {"id": "Elementalist", "name": "Elementalist", "cls": "Witch", "img": "elementalist"}, {"id": "Necromancer", "name": "Necromancer", "cls": "Witch", "img": "necromancer"}, {"id": "Duelist", "name": "Duelist", "cls": "Duelist", "img": "duelist", "base": true}, {"id": "Slayer", "name": "Slayer", "cls": "Duelist", "img": "slayer"}, {"id": "Gladiator", "name": "Gladiator", "cls": "Duelist", "img": "gladiator"}, {"id": "Champion", "name": "Champion", "cls": "Duelist", "img": "champion"}, {"id": "Templar", "name": "Templar", "cls": "Templar", "img": "templar", "base": true}, {"id": "Inquisitor", "name": "Inquisitor", "cls": "Templar", "img": "inquisitor"}, {"id": "Hierophant", "name": "Hierophant", "cls": "Templar", "img": "hierophant"}, {"id": "Guardian", "name": "Guardian", "cls": "Templar", "img": "guardian"}, {"id": "Shadow", "name": "Shadow", "cls": "Shadow", "img": "shadow", "base": true}, {"id": "Assassin", "name": "Assassin", "cls": "Shadow", "img": "assassin"}, {"id": "Trickster", "name": "Trickster", "cls": "Shadow", "img": "trickster"}, {"id": "Saboteur", "name": "Saboteur", "cls": "Shadow", "img": "saboteur"}],
    poe2: [{"id": "Marauder", "name": "Marauder", "cls": "Marauder", "img": "marauder", "base": true}, {"id": "Witch", "name": "Witch", "cls": "Witch", "img": "witch", "base": true}, {"id": "Infernalist", "name": "Infernalist", "cls": "Witch", "img": "infernalist"}, {"id": "Blood Mage", "name": "Blood Mage", "cls": "Witch", "img": "blood-mage"}, {"id": "Lich", "name": "Lich", "cls": "Witch", "img": "lich"}, {"id": "Abyssal Lich", "name": "Abyssal Lich", "cls": "Witch", "img": "abyssal-lich"}, {"id": "Ranger", "name": "Ranger", "cls": "Ranger", "img": "ranger", "base": true}, {"id": "Deadeye", "name": "Deadeye", "cls": "Ranger", "img": "deadeye"}, {"id": "Pathfinder", "name": "Pathfinder", "cls": "Ranger", "img": "pathfinder"}, {"id": "Duelist", "name": "Duelist", "cls": "Duelist", "img": "duelist", "base": true}, {"id": "Master at Arms", "name": "Master at Arms", "cls": "Duelist", "img": "master-at-arms"}, {"id": "Knight", "name": "Knight", "cls": "Duelist", "img": "knight"}, {"id": "Shadow", "name": "Shadow", "cls": "Shadow", "img": "shadow", "base": true}, {"id": "Assassin", "name": "Assassin", "cls": "Shadow", "img": "assassin"}, {"id": "Infiltrator", "name": "Infiltrator", "cls": "Shadow", "img": "infiltrator"}, {"id": "Templar", "name": "Templar", "cls": "Templar", "img": "templar", "base": true}, {"id": "Warrior", "name": "Warrior", "cls": "Warrior", "img": "warrior", "base": true}, {"id": "Titan", "name": "Titan", "cls": "Warrior", "img": "titan"}, {"id": "Warbringer", "name": "Warbringer", "cls": "Warrior", "img": "warbringer"}, {"id": "Smith of Kitava", "name": "Smith of Kitava", "cls": "Warrior", "img": "smith-of-kitava"}, {"id": "Sorceress", "name": "Sorceress", "cls": "Sorceress", "img": "sorceress", "base": true}, {"id": "Stormweaver", "name": "Stormweaver", "cls": "Sorceress", "img": "stormweaver"}, {"id": "Chronomancer", "name": "Chronomancer", "cls": "Sorceress", "img": "chronomancer"}, {"id": "Disciple of Varashta", "name": "Disciple of Varashta", "cls": "Sorceress", "img": "disciple-of-varashta"}, {"id": "Huntress", "name": "Huntress", "cls": "Huntress", "img": "huntress", "base": true}, {"id": "Amazon", "name": "Amazon", "cls": "Huntress", "img": "amazon"}, {"id": "Spirit Walker", "name": "Spirit Walker", "cls": "Huntress", "img": "spirit-walker"}, {"id": "Ritualist", "name": "Ritualist", "cls": "Huntress", "img": "ritualist"}, {"id": "Mercenary", "name": "Mercenary", "cls": "Mercenary", "img": "mercenary", "base": true}, {"id": "Tactician", "name": "Tactician", "cls": "Mercenary", "img": "tactician"}, {"id": "Witchhunter", "name": "Witchhunter", "cls": "Mercenary", "img": "witchhunter"}, {"id": "Gemling Legionnaire", "name": "Gemling Legionnaire", "cls": "Mercenary", "img": "gemling-legionnaire"}, {"id": "Monk", "name": "Monk", "cls": "Monk", "img": "monk", "base": true}, {"id": "Martial Artist", "name": "Martial Artist", "cls": "Monk", "img": "martial-artist"}, {"id": "Invoker", "name": "Invoker", "cls": "Monk", "img": "invoker"}, {"id": "Acolyte of Chayula", "name": "Acolyte of Chayula", "cls": "Monk", "img": "acolyte-of-chayula"}, {"id": "Druid", "name": "Druid", "cls": "Druid", "img": "druid", "base": true}, {"id": "Oracle", "name": "Oracle", "cls": "Druid", "img": "oracle"}, {"id": "Shaman", "name": "Shaman", "cls": "Druid", "img": "shaman"}]
  };
  const CLASS_HUE = {
    Marauder: 8, Warrior: 8, Ranger: 110, Huntress: 110, Witch: 270, Sorceress: 220, Duelist: 35,
    Mercenary: 35, Templar: 50, Monk: 190, Shadow: 160, Scion: 0, Druid: 90
  };

  const find = (asc) => asc && (LIST[asc.game] || []).find((a) => a.id === asc.id);

  // Fallback when the portrait cannot load: class colour + initials.
  function emblem(node, a, size) {
    node.classList.add("emblem");
    node.style.setProperty("--hue", CLASS_HUE[a.cls] ?? 30);
    node.style.fontSize = `${Math.round(size * 0.42)}px`;
    node.textContent = a.name
      .split(/[\s-]+/)
      .filter((w) => !/^(of|at)$/i.test(w))
      .map((w) => w[0])
      .join("")
      .slice(0, 2);
  }

  // Round portrait for a folder: <span class="asc-icon"><img></span>.
  function icon(asc, size = 26) {
    const a = find(asc);
    const node = document.createElement("span");
    node.className = "asc-icon";
    node.title = a ? (a.base ? `${a.name} (Basisklasse)` : `${a.name} (${a.cls})`) : "Kein Bild";
    node.style.width = node.style.height = `${size}px`;
    if (a) {
      const img = Object.assign(document.createElement("img"), {
        src: imageUrl(asc.game, a.img),
        alt: "",
        loading: "lazy",
        referrerPolicy: "no-referrer"
      });
      img.onerror = () => {
        img.remove();
        emblem(node, a, size);
      };
      node.append(img);
    } else {
      node.classList.add("none");
      node.textContent = "📁";
      node.style.fontSize = `${Math.round(size * 0.55)}px`;
    }
    return node;
  }

  globalThis.TDAsc = { LIST, imageUrl, find, icon };
})();
