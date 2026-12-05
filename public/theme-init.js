;(function () {
  try {
    var pref = localStorage.getItem('fragmenta_theme_v1')
    var root = document.documentElement

    var isDark =
      pref === 'dark' ||
      (pref !== 'light' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches)
    if (isDark) {
      root.classList.add('dark')
      root.dataset.theme = 'dark'
    } else {
      root.dataset.theme = 'light'
    }

    var accent = localStorage.getItem('fragmenta_accent_v1')
    var validAccents = {
      red: true,
      amber: true,
      green: true,
      blue: true,
      purple: true,
      gray: true,
    }
    root.dataset.accent = validAccents[accent] ? accent : 'red'
  } catch (e) {}
})()
