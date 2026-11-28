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
  } catch (e) {}
})()
