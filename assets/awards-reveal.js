(() => {
  'use strict';
  // Simple Poll, 01.01.2027. Reactions in ballot order, including one bot vote per option.
  const polls = {
    n01: [14,5,8,2,1],
    n02: [3,9,8,4,6],
    n03: [14,3,2,2,8],
    n04: [3,8,6,3,4,5],
    n05: [13,3,3,3,2],
    n06: [7,15,1,2,3],
    n07: [14,4,1,1,6],
    n08: [14,1,12,3,3],
    n09: [2,13,2,3,3,2],
    n10: [3,2,2,5,1,14],
    n11: [16,2,6],
    n12: [9,1,1,4,13],
    n13: [4,2,7,1,10,10]
  };
  const ru = document.documentElement.lang === 'ru';
  const undoText = ru ? 'Отменить последний шаг' : 'Undo last step';
  const chooseText = ru ? 'Выбрать победителя' : 'Choose winner';
  const voteText = ru ? 'Голосов: ' : 'Votes: ';
  const winnerText = ru ? 'Победитель' : 'Winner';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const trophy = '<svg class="award-trophy" viewBox="0 0 32 32" role="img" aria-label="'+winnerText+'"><path fill="currentColor" d="M7 3h18v3h6c0 8-4 11-10 12q-1 2-3.5 3v4H22l2 4H8l2-4h4.5v-4Q12 20 11 18C5 17 1 14 1 6h6zm0 6H4q.5 4 5 6zm18 0-2 6q4.5-2 5-6z" fill-rule="evenodd"/><path fill="#402708" d="m16 6 1.5 3 3.5.5-2.5 2.5.6 3.5-3.1-1.7-3.1 1.7.6-3.5L11 9.5l3.5-.5Z"/></svg>';

  // Credit the nominated sides, including losing opponents. One credit per category.
  const entrants = {
    n01: ['Nekoranger','SeriousAle','Alezanco','Dima','Overlord'],
    n02: ['Clow','Fora','Rukimichimoshi','Almol','TURMS'],
    n03: ['Fora','Happiness','Peredoz','Telepuzik','Kaiden'],
    n04: ['Rokunin Telepuzik Chocolate','LIKBEZ KANE','KANE','Clow Fora','LIKBEZ Fora Denger','Denger LIKBEZ'],
    n05: ['Fora','Supersniper Chlorozom','Almol','Rokunin','Chocolate'],
    n06: ['Denger KANE LIKBEZ','Clow Fora','Rukimichimoshi TAHK Almol','Clow Alezanco Silver Supersniper Chlorozom','Nekoranger Chocolate'],
    n08: ['LIKBEZ','Chlorozom','Nekoranger','Rokunin','Overlord'],
    n09: ['Clow Kleer Rukimichimoshi Supersniper Chlorozom',
      'Rukimichimoshi Krieger Tawre Clow KANE Fora TAHK Solomon PACUL Kleer Supersniper LIKBEZ Almol Chlorozom Denger',
      'KANE Unreal Ghost Rukimichimoshi Tawre Clow Supersniper Silver Dragonfly Alezanco',
      'LIKBEZ Denger Nekoranger Rokunin Chocolate Solomon Baltica Rufous',
      'Rukimichimoshi Nekoranger SeriousAle TAHK Almol','KANE Denger'],
    n10: ['KANE Tawre','Rukimichimoshi Nekoranger','Clow TAHK','Rokunin Telepuzik','Overlord Bio-mechanoid','Clow Fora'],
    n11: ['Clow Alezanco Silver','Almol TAHK Peredoz','Supersniper Chlorozom'],
    n12: ['Clow','Denger','Rukimichimoshi','LIKBEZ','Tawre'],
    n13: ['SeriousAle','Almol','Nekoranger','Rokunin','Kaiden','TURMS']
  };
  let tieWinner = null;
  const summary = document.getElementById('award-summary');
  const toggle = summary.querySelector('button');
  const results = summary.querySelector('.award-results');
  toggle.onclick = () => {
    results.hidden = !results.hidden;
    toggle.setAttribute('aria-expanded', String(!results.hidden));
    toggle.textContent = results.hidden ? (ru?'Показать всех номинантов':'Show all nominees') : (ru?'Скрыть всех номинантов':'Hide all nominees');
    if (!results.hidden) updateResults();
  };

  const finals = document.createElement('div');
  finals.id = 'award-finals';
  finals.className = 'award-results';
  finals.hidden = true;
  const finalButton = document.createElement('button');
  finalButton.type = 'button';
  finalButton.setAttribute('aria-controls', finals.id);
  const showFinals = ru ? 'Показать итоги по номинациям' : 'Show results by category';
  finalButton.textContent = showFinals;
  finalButton.setAttribute('aria-expanded', 'false');
  summary.prepend(finalButton, finals);
  finalButton.onclick = () => {
    finals.hidden = !finals.hidden;
    finalButton.setAttribute('aria-expanded', String(!finals.hidden));
    finalButton.textContent = finals.hidden ? showFinals : (ru ? 'Скрыть итоги по номинациям' : 'Hide results by category');
    renderFinals();
  };


  const nav = document.querySelector('aside nav');
  const stats = document.createElement('div');
  stats.className = 'stats-label';
  stats.textContent = ru ? 'Статистика' : 'Statistics';
  nav.append(stats);
  for (const [button,id] of [[finalButton,'category-results'],[toggle,'all-nominees']]) {
    button.id = id;
    const link = document.createElement('a');
    link.href = '#'+id;
    link.textContent = button.textContent;
    nav.append(link);
    function openTable() {
      if (button.getAttribute('aria-expanded') !== 'true') button.click();
    }
    link.addEventListener('click', e => {
      if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) openTable();
    });
    function followHash() {
      if (location.hash !== link.hash) return;
      openTable();
      button.scrollIntoView({block:'start',behavior:reduce.matches?'instant':'smooth'});
    }
    addEventListener('hashchange',followHash);
    if (location.hash === link.hash) requestAnimationFrame(followHash);
  }

  const compact = document.createElement('button');
  compact.className = 'award-compact';
  compact.type = 'button';
  const collapseLabel = ru ? 'Свернуть' : 'Collapse';
  compact.textContent = collapseLabel;
  compact.setAttribute('aria-expanded','true');
  compact.setAttribute('aria-controls',Object.keys(polls).join(' '));
  document.body.append(compact);
  let bookmark;
  compact.onclick = () => {
    const line = innerWidth <= 900 ? nav.getBoundingClientRect().height + 12 : 28;
    const top = el => el.getBoundingClientRect().top;
    const current = Object.keys(polls).map(id => document.getElementById(id))
      .filter(el => top(el) <= line+95).pop();
    let anchor = top(summary) <= line+95
      ? [summary,finalButton,toggle].filter(el => top(el) <= line+95).pop()
      : current && (top(current) >= line-8 ? current :
          [...current.querySelectorAll('article')].find(el => el.getBoundingClientRect().bottom > line) || current);
    const restoring = bookmark && Math.abs(scrollY-bookmark.scroll) < 3;
    if (restoring) anchor = bookmark.anchor;
    const y = restoring ? bookmark.y : anchor && top(anchor);
    document.querySelectorAll('.grid article').forEach(el => el.getAnimations().forEach(a => a.cancel()));
    const folded = document.body.classList.toggle('awards-folded');
    compact.textContent = folded ? (ru ? 'Развернуть' : 'Expand') : collapseLabel;
    compact.setAttribute('aria-expanded',String(!folded));
    document.body.style.paddingBottom = '';
    if (anchor) {
      const target = !restoring && anchor.matches('article') ? Math.max(y,line) : y;
      const extra = Math.ceil(top(anchor)-target+innerHeight-document.body.getBoundingClientRect().bottom);
      if (extra > 0) document.body.style.paddingBottom = extra+'px';
      window.scrollTo({top:scrollY+top(anchor)-target,behavior:'instant'});
      bookmark = folded ? {anchor,y,scroll:scrollY} : null;
    }
  };
  function renderFinals() {
    if (finals.hidden) return;
    const table = document.createElement('table');
    const head = table.createTHead().insertRow();
    for (const label of (ru ? ['Номинация','Победитель','Голоса'] : ['Category','Winner','Votes'])) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = label;
      head.append(th);
    }
    const percent = new Intl.NumberFormat(ru ? 'ru-RU' : 'en-US', {maximumFractionDigits:1});
    const body = table.createTBody();
    function link(cell, id, name) {
      const a = document.createElement('a');
      a.href = '#'+id;
      a.textContent = name;
      cell.append(a);
    }
    for (const [id,reactions] of Object.entries(polls)) {
      const scores = reactions.map(n => n-1);
      const total = scores.reduce((a,b) => a+b,0);
      const high = Math.max(...scores);
      const leaders = scores.map((n,i) => n === high ? 'ABCDEF'[i] : '').filter(Boolean);
      const pending = leaders.length > 1 && !tieWinner;
      const winners = leaders.length > 1 && tieWinner ? [tieWinner] : leaders;
      const row = body.insertRow();
      link(row.insertCell(),id,document.querySelector('#'+id+' h2').textContent);
      const names = row.insertCell();
      winners.forEach((letter,i) => {
        const card = 'c'+id.slice(1)+letter;
        const title = document.querySelector('#'+card+' h3').cloneNode(true);
        title.querySelectorAll('svg,img,i').forEach(el => el.remove());
        if (i) names.append(' / ');
        link(names,card,title.textContent.trim());
      });
      if (pending) names.append(ru ? ' · Ничья' : ' · Tie');
      const votes = row.insertCell();
      votes.textContent = (pending && ru ? 'по ' : '') + high + ' (' + percent.format(high*100/total) + '%)' + (pending && !ru ? ' each' : '');
    }
    finals.replaceChildren(table);
  }

  function updateResults() {
    renderFinals();
    if (results.hidden) return;
    const wins = new Map();
    for (const [id, groups] of Object.entries(entrants)) {
      const votes = polls[id];
      const top = Math.max(...votes);
      const tied = votes.filter(v => v === top).length > 1;
      groups.forEach((group,i) => {
        const letter = 'ABCDEF'[i];
        const won = tied ? tieWinner === letter : votes[i] === top;
        for (const name of new Set(group.split(' '))) {
          if (!wins.has(name)) wins.set(name,[]);
          if (won) wins.get(name).push(id);
        }
      });
    }
    results.replaceChildren();
    const note = document.createElement('p');
    note.textContent = ru ? 'Победа за матч засчитывается всем его участникам. «Лучший ивент» исключён.' : 'All participants share a match award. Best event is excluded.';
    results.append(note);
    if (!tieWinner) {
      const pending = document.createElement('a');
      pending.href = '#n13';
      pending.textContent = ru ? 'Kaiden и TURMS делят 1–2-е места. Победа пока не засчитана.' : 'Kaiden and TURMS are tied for first. This award is pending.';
      results.append(pending);
    }
    const table = document.createElement('table');
    table.innerHTML = '<thead><tr><th>'+(ru?'Игрок':'Player')+'</th><th>'+(ru?'Победы':'Wins')+'</th><th>'+(ru?'Выигранные номинации':'Awards won')+'</th></tr></thead>';
    const body = table.createTBody();
    for (const [name, ids] of [...wins].sort(([a,x],[b,y]) => y.length-x.length || a.localeCompare(b,'en'))) {
      const row = body.insertRow();
      row.insertCell().textContent = name;
      row.insertCell().textContent = ids.length;
      const titles = row.insertCell();
      for (const id of ids) {
        const link = document.createElement('a');
        link.href = '#'+id;
        link.textContent = document.querySelector('#'+id+' h2').textContent;
        if (titles.childNodes.length) titles.append(' · ');
        titles.append(link);
      }
    }
    results.append(table);
  }

  for (const [id, reactions] of Object.entries(polls)) {
    const section = document.getElementById(id);
    const grid = section.querySelector('.grid');
    const cards = reactions.map((count,i) => {
      const letter = 'ABCDEF'[i];
      const el = grid.querySelector('#c'+id.slice(1)+letter);
      const badge = el.querySelector('header > b');
      const votes = document.createElement('span');
      votes.className = 'award-votes';
      votes.hidden = true;
      el.querySelector('header').append(votes);
      return {el, badge, votes, letter, score:count-1, name:el.querySelector('h3').textContent.trim()};
    });
    const ranked = [...cards].sort((a,b) => b.score-a.score);
    const leaders = ranked.filter(c => c.score === ranked[0].score);
    let shown = 0, selected = null;
    const heading = section.querySelector('h2');
    const row = document.createElement('div');
    row.className = 'award-heading';
    heading.before(row);
    row.append(heading);
    const bar = document.createElement('div');
    bar.className = 'award-actions';
    bar.innerHTML = '<button type="button" class="award-undo" disabled aria-label="'+undoText+'" title="'+undoText+'"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M9 3 3 9l6 6M3 9h11a6 6 0 0 1 0 12H9"/></svg></button><button type="button" class="award-reveal">'+(ru?'Раскрыть':'Reveal')+'</button><button type="button" hidden>'+chooseText+'</button><span class="award-status" role="status"></span>';
    row.append(bar);
    const [undo, reveal, choose, status] = bar.children;

    function render(changed) {
      const before = cards.map(c => c.el.getBoundingClientRect());
      const open = ranked.slice(cards.length-shown);
      if (selected) open.unshift(...open.splice(open.indexOf(selected),1));
      const order = open.concat(cards.filter(c => !open.includes(c)));
      for (const c of order) {
        c.motion?.cancel();
        const visible = open.includes(c);
        const win = visible && (selected ? c === selected : leaders.length === 1 && c === leaders[0]);
        const first = ranked.findIndex(r => r.score === c.score)+1;
        const last = first + ranked.filter(r => r.score === c.score).length - 1;
        const rank = selected && leaders.includes(c) ? open.indexOf(c)+1 :
          first === last ? first : first+'-'+last;
        c.badge.classList.toggle('shared-place', visible && typeof rank === 'string');
        c.badge.textContent = visible ? rank : c.letter;
        c.votes.hidden = !visible;
        c.votes.textContent = visible ? voteText+c.score : '';
        if (win) c.votes.insertAdjacentHTML('afterbegin', trophy);
        c.el.classList.toggle('award-muted', shown > 0 && !visible);
        c.el.classList.toggle('award-winner', win);
        c.el.classList.toggle('award-current', c === changed);
        grid.append(c.el);
      }
      if (leaders.length > 1) { tieWinner = selected?.letter; updateResults(); }
      undo.disabled = shown === 0;
      reveal.disabled = shown === cards.length;
      choose.hidden = !reveal.disabled || leaders.length < 2 || !!selected;
      status.textContent = changed ? [changed.name,changed.badge.textContent,changed.votes.textContent,selected ? winnerText : ''].join(' ') : undoText+' · '+shown+'/'+cards.length;
      if (reveal.disabled && !choose.hidden && changed) choose.focus({preventScroll:true});
      if (!reduce.matches && grid.animate) {
        const after = cards.map(c => c.el.getBoundingClientRect());
        cards.forEach((c,i) => {
          const x = before[i].left-after[i].left, y = before[i].top-after[i].top;
          if (x || y) c.motion = c.el.animate([
            {transform:'translate('+x+'px,'+y+'px)'}, {transform:'none'}
          ], {duration:changed && !selected ? 1000 : 420,easing:'cubic-bezier(.2,.8,.2,1)'});
        });
      }
    }
    reveal.onclick = () => {
      if (shown < cards.length) render(ranked[cards.length - ++shown]);
    };
    undo.onclick = () => {
      if (selected) selected = null;
      else if (shown) shown--;
      render(null);
    };
    choose.onclick = () => {
      const dialog = document.createElement('dialog');
      dialog.className = 'award-choice';
      dialog.setAttribute('aria-label',chooseText);
      const title = document.createElement('strong');
      title.textContent = chooseText;
      dialog.append(title);
      for (const c of leaders) {
        const option = document.createElement('button');
        option.textContent = c.name+' · '+c.score;
        option.onclick = () => {
          dialog.close();
          selected = c;
          render(c);
          undo.focus({preventScroll:true});
        };
        dialog.append(option);
      }
      const cancel = document.createElement('button');
      cancel.textContent = ru ? 'Отмена' : 'Cancel';
      cancel.onclick = () => dialog.close();
      dialog.append(cancel);
      dialog.onclose = () => dialog.remove();
      document.body.append(dialog);
      dialog.showModal();
    };
  }
})();
