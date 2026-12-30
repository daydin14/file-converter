;(function () {
  var presets = {
    light: { scheme: 'light', colors: { base100: '#fbf8f2', base200: '#f3eee4', baseContent: '#2c3544', primary: '#2f5f86', primaryContent: '#f7f9fb', secondary: '#8a5a32', accent: '#2f6f64', success: '#2f7a52', warning: '#8a6410', error: '#b42318' } },
    dark: { scheme: 'dark', colors: { base100: '#2a3140', base200: '#1c2230', baseContent: '#f3f0e8', primary: '#8ec4e0', primaryContent: '#1a2433', secondary: '#e0b56a', accent: '#7dcec0', success: '#7dcea0', warning: '#e0c36a', error: '#f0a39a' } },
    contrast: { scheme: 'light', colors: { base100: '#ffffff', base200: '#f4f4f4', baseContent: '#000000', primary: '#0033aa', primaryContent: '#ffffff', secondary: '#5a3200', accent: '#004d40', success: '#005c2e', warning: '#6b4e00', error: '#9b0000' } },
    sepia: { scheme: 'light', colors: { base100: '#f7f0e4', base200: '#efe3d0', baseContent: '#3c2f24', primary: '#8a4b2f', primaryContent: '#fff8f2', secondary: '#6d5438', accent: '#6a5a32', success: '#3f6b3a', warning: '#8a5a12', error: '#8f2d24' } },
    forest: { scheme: 'light', colors: { base100: '#f4f8f3', base200: '#e6efe4', baseContent: '#1c3328', primary: '#1f6b45', primaryContent: '#f4fbf6', secondary: '#3f5d34', accent: '#2c6a62', success: '#1f6b45', warning: '#8a6410', error: '#9b2c2c' } },
    purple: { scheme: 'light', colors: { base100: '#f8f5fc', base200: '#efe8f7', baseContent: '#2c2440', primary: '#5b3d8f', primaryContent: '#faf7ff', secondary: '#6d4c7d', accent: '#3f5f8a', success: '#2f6b4f', warning: '#8a6410', error: '#9b2c4a' } },
    pastel: { scheme: 'light', colors: { base100: '#fdf7f4', base200: '#f6ebe6', baseContent: '#3d2c36', primary: '#8d3d62', primaryContent: '#fff8fb', secondary: '#6d4d78', accent: '#3f6d78', success: '#2f6b4f', warning: '#8a5a12', error: '#9b2c4a' } },
    gray: { scheme: 'light', colors: { base100: '#f3f5f7', base200: '#e6eaee', baseContent: '#243140', primary: '#345872', primaryContent: '#f7fafc', secondary: '#5c5348', accent: '#2f6a62', success: '#2c6b4a', warning: '#8a5a12', error: '#9b2c2c' } },
    midnight: { scheme: 'dark', colors: { base100: '#151c2c', base200: '#0d1320', baseContent: '#e7eef8', primary: '#8fb4ff', primaryContent: '#10182a', secondary: '#c3b4ff', accent: '#7dcec0', success: '#7dcea0', warning: '#e0c36a', error: '#f0a39a' } },
    pine: { scheme: 'dark', colors: { base100: '#17241d', base200: '#101a15', baseContent: '#e7f3eb', primary: '#8fd0a8', primaryContent: '#102018', secondary: '#d2c08a', accent: '#8ec8c0', success: '#8fd0a8', warning: '#e0c36a', error: '#f0a39a' } },
    dracula: { scheme: 'dark', colors: { base100: '#282a36', base200: '#1e1f29', baseContent: '#f8f8f2', primary: '#bd93f9', primaryContent: '#1d1430', secondary: '#ffb86c', accent: '#8be9fd', success: '#50fa7b', warning: '#f1fa8c', error: '#ff5555' } },
    dim: { scheme: 'dark', colors: { base100: '#2b2723', base200: '#211e1b', baseContent: '#f4eee6', primary: '#e0b07a', primaryContent: '#2a2118', secondary: '#d7c4a3', accent: '#c9a27a', success: '#b7d3a8', warning: '#e0c36a', error: '#f0a39a' } }
  }

  function luminance(hex) {
    var value = hex.replace('#', '')
    var channels = [0, 2, 4].map(function (offset) {
      var scaled = parseInt(value.slice(offset, offset + 2), 16) / 255
      return scaled <= 0.04045 ? scaled / 12.92 : Math.pow((scaled + 0.055) / 1.055, 2.4)
    })
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
  }

  function readableOn(hex) {
    var white = (1.05) / (luminance(hex) + 0.05)
    var black = (luminance(hex) + 0.05) / 0.05
    return white >= black ? '#ffffff' : '#111111'
  }

  function apply(colors, scheme, themeName) {
    var root = document.documentElement
    root.setAttribute('data-theme', themeName || (scheme === 'dark' ? 'ink' : 'paper'))
    root.style.colorScheme = scheme
    var map = {
      base100: '--color-base-100',
      base200: '--color-base-200',
      baseContent: '--color-base-content',
      primary: '--color-primary',
      primaryContent: '--color-primary-content',
      secondary: '--color-secondary',
      accent: '--color-accent',
      success: '--color-success',
      warning: '--color-warning',
      error: '--color-error'
    }
    Object.keys(map).forEach(function (key) {
      root.style.setProperty(map[key], colors[key])
    })
    root.style.setProperty('--color-base-300', 'color-mix(in oklch, ' + colors.base200 + ' 72%, ' + colors.baseContent + ')')
    root.style.setProperty('--color-secondary-content', readableOn(colors.secondary))
    root.style.setProperty('--color-accent-content', readableOn(colors.accent))
    root.style.setProperty('--color-success-content', readableOn(colors.success))
    root.style.setProperty('--color-warning-content', readableOn(colors.warning))
    root.style.setProperty('--color-error-content', readableOn(colors.error))
  }

  try {
    var stored = JSON.parse(localStorage.getItem('file-converter-appearance') || 'null')
    var themeId = stored && stored.themeId ? stored.themeId : localStorage.getItem('file-converter-theme') === 'ink' ? 'dark' : 'light'
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    var lightThemeId = stored && stored.lightThemeId ? stored.lightThemeId : 'light'
    var darkThemeId = stored && stored.darkThemeId ? stored.darkThemeId : 'dark'
    var chosenId = themeId === 'system'
      ? (prefersDark ? darkThemeId : lightThemeId)
      : (themeId === 'light' || themeId === 'dark') && stored && stored.lightThemeId && stored.darkThemeId
        ? (themeId === 'dark' ? darkThemeId : lightThemeId)
        : themeId
    var custom = stored && Array.isArray(stored.customThemes) ? stored.customThemes.find(function (theme) { return theme && theme.id === chosenId }) : null
    var presetId = chosenId
    var preset = presets[presetId]
    if (custom && custom.colors && custom.colors.base100) {
      apply(custom.colors, luminance(custom.colors.base100) < 0.4 ? 'dark' : 'light')
    } else if (preset) {
      apply(preset.colors, preset.scheme, presetId)
    }
  } catch (error) {
    /* keep the default theme */
  }
})()
