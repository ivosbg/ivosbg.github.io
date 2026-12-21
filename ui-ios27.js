/* Extra display options in the settings sheet, and Escape to close vehicle details. */
(function () {
  'use strict';
  var dialog = document.getElementById('featuresDialog');
  var before = dialog && dialog.querySelector('.favorites-heading');
  if (!before) return;
  var title = document.getElementById('featuresTitle');
  var options = [
    ['ux-large', ['Larger text', 'Bigger vehicle list and details.'], ['По-голям текст', 'По-голям списък и детайли.']],
    ['ux-solid', ['Less transparency', 'Solid panels that are easier to read.'], ['По-малко прозрачност', 'Плътни панели за по-лесно четене.']],
    ['ux-nolegend', ['Hide map legend', 'More room for the map.'], ['Скрий легендата', 'Повече място за картата.']]
  ];
  var rows = options.map(function (o) {
    var key = 'sofia-motion-' + o[0];
    var row = document.createElement('section');
    row.className = 'feature-setting';
    row.innerHTML = '<div><strong></strong><small></small></div><button class="feature-action" type="button"></button>';
    var button = row.querySelector('button');
    var on = false;
    try { on = localStorage.getItem(key) === '1'; } catch (_) {}
    function render() {
      var bg = /[А-Яа-я]/.test(title.textContent);
      var text = bg ? o[2] : o[1];
      row.querySelector('strong').textContent = text[0];
      row.querySelector('small').textContent = text[1];
      button.textContent = on ? (bg ? 'Вкл.' : 'On') : (bg ? 'Изкл.' : 'Off');
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('is-active', on);
      document.documentElement.classList.toggle(o[0], on);
    }
    button.addEventListener('click', function () {
      on = !on;
      try { localStorage.setItem(key, on ? '1' : '0'); } catch (_) {}
      render();
    });
    before.parentNode.insertBefore(row, before);
    render();
    return render;
  });
  new MutationObserver(function () { rows.forEach(function (r) { r(); }); })
    .observe(title, { childList: true, characterData: true, subtree: true });
  document.addEventListener('keydown', function (e) {
    var card = document.getElementById('vehicleCard');
    if (e.key === 'Escape' && card && !card.classList.contains('hidden') && !document.querySelector('dialog[open]')) {
      document.getElementById('closeCard').click();
    }
  });
})();
