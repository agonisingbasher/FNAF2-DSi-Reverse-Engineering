(() => {
  "use strict";
  const releases = {
    "v19.8": {
      partSize: [9360000, 9360000, 9360000, 7926912],
      digest: "63f46ceaa0516ab57383bb0c6ebcd95b91706783751c4765ea1992e4753ad7c8",
      name: "FNAF2-V19.8-DSi-NORMAL.nds",
      dir: "updates/v19.8-interface"
    },
    "v19.9": {
      partSize: [9360000, 9360000, 9360000, 9360000, 5215744],
      digest: "26109c3ea951237f53c4bb064f7fc7a536c2845581f96cf736fbbed79337f559",
      name: "FNAF2-V19.9-DSi-NORMAL.nds",
      dir: "updates/v19.9-features-26109c3e"
    }
  };
  const messages = {
    pt: ["Preparando o .nds…", "Arquivo verificado. Download iniciado.", "Não consegui preparar o arquivo. Tente novamente."],
    en: ["Preparing the .nds…", "File verified. Download started.", "The file could not be prepared. Please try again."],
    es: ["Preparando el .nds…", "Archivo verificado. Descarga iniciada.", "No se pudo preparar el archivo. Inténtalo de nuevo."],
    fr: ["Préparation du fichier .nds…", "Fichier vérifié. Téléchargement lancé.", "Impossible de préparer le fichier. Réessayez."]
  };
  const pending = new Map();
  async function playerFile({partSize, digest, dir}) {
    const rom = new Uint8Array(partSize.reduce((a, b) => a + b, 0));
    await Promise.all(partSize.map(async (size, i) => {
      const part = new URL(`${dir}/player.${i + 1}.bin`, document.baseURI);
      const response = await fetch(part);
      if (!response.ok) throw new Error(`Download part ${i + 1}:${response.status}`);
      const data = await response.arrayBuffer();
      if (data.byteLength !== size) throw new Error(`Size of part ${i + 1}`);
      rom.set(new Uint8Array(data), partSize.slice(0, i).reduce((a, b) => a + b, 0));
    }));
    const actual = [...new Uint8Array(await crypto.subtle.digest("SHA-256", rom))]
      .map(byte => byte.toString(16).padStart(2, "0")).join("");
    if (actual !== digest) throw new Error("ROM checksum");
    return new Blob([rom], {type:"application/octet-stream"});
  }
  document.querySelectorAll("[data-player-rom]").forEach(link => {
    link.addEventListener("click", async event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const version = link.getAttribute("data-player-rom") || "v19.8";
      const release = releases[version];
      if (!release) return;
      event.preventDefault();
      if (link.getAttribute("aria-busy") === "true") return;
      const language = (document.documentElement.lang || "pt").split("-")[0];
      const copy = messages[language] || messages.en;
      let status = link.nextElementSibling;
      if (!status || !status.hasAttribute("data-player-status")) {
        status = document.createElement("small");
        status.setAttribute("data-player-status", "");
        status.setAttribute("role", "status");
        link.after(status);
      }
      status.textContent = copy[0];
      link.setAttribute("aria-busy", "true");
      const job = pending.get(version) || playerFile(release);
      pending.set(version, job);
      try {
        const file = await job;
        const url = URL.createObjectURL(file);
        const save = document.createElement("a");
        save.href = url;
        save.download = release.name;
        document.body.append(save);
        save.click();
        save.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        status.textContent = copy[1];
      } catch (error) {
        console.error(error);
        status.textContent = copy[2];
      } finally {
        if (pending.get(version) === job) pending.delete(version);
        link.removeAttribute("aria-busy");
      }
    });
  });
})();
