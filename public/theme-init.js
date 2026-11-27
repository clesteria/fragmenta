;(function () {
  try {
    var pref = localStorage.getItem('fragmenta_theme_v1')
    var root = document.documentElement

    var normalizeHex = function (raw) {
      if (typeof raw !== 'string') return null
      var m = /^#?([0-9a-fA-F]{6})$/.exec(raw.trim())
      return m ? '#' + m[1].toLowerCase() : null
    }

    if (pref === 'custom') {
      var rawCustom = localStorage.getItem('fragmenta_custom_theme_v1')
      if (rawCustom) {
        var palette = JSON.parse(rawCustom)
        var base00 = palette ? normalizeHex(palette.base00) : null
        if (palette && base00) {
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
            var normalizedColor = normalizeHex(palette[k])
            if (normalizedColor) {
              root.style.setProperty('--b16-' + k.slice(4), normalizedColor)
            }
          }
          var calcLum = function (hex) {
            var m = /^#([0-9a-f]{6})$/.exec(hex)
            if (!m) return 0
            var r = parseInt(m[1].slice(0, 2), 16) / 255
            var g = parseInt(m[1].slice(2, 4), 16) / 255
            var b = parseInt(m[1].slice(4, 6), 16) / 255
            return 0.2126 * r + 0.7152 * g + 0.0722 * b
          }
          var isCustomDark = calcLum(base00) < 0.5
          root.classList.toggle('dark', isCustomDark)
          root.dataset.theme = isCustomDark ? 'dark' : 'light'
          root.dataset.themeCustom = 'true'
          var base0D = normalizeHex(palette.base0D)
          if (base0D) {
            root.style.setProperty(
              '--th-on-accent',
              calcLum(base0D) > 0.55 ? '#181a1f' : '#ffffff',
            )
          }
          var base0A = normalizeHex(palette.base0A)
          if (base0A) {
            root.style.setProperty(
              '--th-on-warning',
              calcLum(base0A) > 0.55 ? '#181a1f' : '#ffffff',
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
