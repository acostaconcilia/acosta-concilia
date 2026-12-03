try {
  const theme = JSON.parse(localStorage.getItem('acosta-demo:theme') || 'null');
  document.documentElement.dataset.theme = theme === 'dark' || theme === 'light'
    ? theme : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
} catch { /* default theme */ }
