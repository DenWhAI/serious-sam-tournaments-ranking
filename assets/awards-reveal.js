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
        const rank = selected && leaders.includes(c) ? open.indexOf(c)+1 : ranked.findIndex(r => r.score === c.score)+1;
        c.badge.textContent = visible ? rank : c.letter;
        c.votes.hidden = !visible;
        c.votes.textContent = visible ? voteText+c.score : '';
        if (win) c.votes.insertAdjacentHTML('afterbegin', trophy);
        c.el.classList.toggle('award-muted', shown > 0 && !visible);
        c.el.classList.toggle('award-winner', win);
        c.el.classList.toggle('award-current', c === changed);
        grid.append(c.el);
      }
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
          ], {duration:420,easing:'cubic-bezier(.2,.8,.2,1)'});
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
