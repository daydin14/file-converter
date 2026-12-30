;(function () {
  try {
    var stored = localStorage.getItem('file-converter-theme')
    var theme =
      stored === 'ink' || stored === 'paper'
        ? stored
        : window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'ink'
          : 'paper'
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.style.colorScheme = theme === 'ink' ? 'dark' : 'light'
  } catch (error) {
    /* keep the default theme */
  }
})()
