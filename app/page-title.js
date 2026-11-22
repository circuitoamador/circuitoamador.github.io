(() => {
  const titles = {
    "": "Início",
    artilharia: "Artilharia",
    atleta: "Perfil do atleta",
    atletas: "Jogadores",
    cards: "Cartões",
    cartoes: "Cartões",
    competicao: "Competição",
    "competicao-legado": "Histórico da competição",
    competicoes: "Competições",
    equipe: "Perfil da equipe",
    equipes: "Equipes",
    explore: "Estatísticas",
    "index-amistosos": "Amistosos",
    partida: "Partida",
    "preferencias-notificacoes": "Preferências de notificações",
    ranking: "Ranking",
    "ranking-app": "Ranking",
    "sobre-privacidade": "Sobre e privacidade",
  };

  function updateTitle() {
    const route = window.location.pathname.split("/")[2] || "";
    const title = titles[route];
    const expected = title ? `${title} | Circuito Amador Web` : "Circuito Amador Web";
    if (document.title !== expected) document.title = expected;
  }

  for (const method of ["pushState", "replaceState"]) {
    const original = window.history[method];
    window.history[method] = function (...args) {
      const result = original.apply(this, args);
      updateTitle();
      return result;
    };
  }

  window.addEventListener("popstate", updateTitle);
  new MutationObserver(updateTitle).observe(document.head, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  updateTitle();
})();
