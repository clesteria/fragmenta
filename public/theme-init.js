;(function () {
  try {
    var pref = localStorage.getItem('fragmenta_theme_v1')
    var root = document.documentElement

    if (pref === 'custom') {
      var rawCustom = localStorage.getItem('fragmenta_custom_theme_v1')
      if (rawCustom) {
        var palette = JSON.parse(rawCustom)
        if (palette && typeof palette.base00 === 'string') {
          var keys = [
            'base00',
            'base01',
            'base02',
            'base03',
            'base04',
            'base05',
            'base06',
            'base07',
            'base08',
            'base09',
            'base0A',
            'base0B',
            'base0C',
            'base0D',
            'base0E',
            'base0F',
          ]
          for (var i = 0; i < keys.length; i++) {
            var k = keys[i]
            if (typeof palette[k] === 'string') {
              root.style.setProperty('--b16-' + k.slice(4), palette[k])
            }
          }
          var calcLum = function (hex) {
            var m = /^#?([0-9a-fA-F]{6})$/.exec(hex)
            if (!m) return 0
            var r = parseInt(m[1].slice(0, 2), 16) / 255
            var g = parseInt(m[1].slice(2, 4), 16) / 255
            var b = parseInt(m[1].slice(4, 6), 16) / 255
            return 0.2126 * r + 0.7152 * g + 0.0722 * b
          }
          var isCustomDark = calcLum(palette.base00) < 0.5
          root.classList.toggle('dark', isCustomDark)
          root.dataset.theme = isCustomDark ? 'dark' : 'light'
          root.dataset.themeCustom = 'true'
          if (typeof palette.base0D === 'string') {
            root.style.setProperty(
              '--th-on-accent',
              calcLum(palette.base0D) > 0.55 ? '#181a1f' : '#ffffff',
            )
          }
          if (typeof palette.base0A === 'string') {
            root.style.setProperty(
              '--th-on-warning',
              calcLum(palette.base0A) > 0.55 ? '#181a1f' : '#ffffff',
            )
          }
          return
        }
      }
    }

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
