export const BAR_WIDTH = 48
export const BAR_HEIGHT = 4

const levelColor = (percent: number) => {
  if (percent >= 90) return '#d9534f'
  return percent >= 75 ? '#d9a33c' : '#407bd9'
}

// Mimics the app's own usage bar. A Box has no corner radius, so an SVG draws it.
export const barSvg = (percent: number) => {
  const level = Math.min(100, Math.max(0, percent))
  // Keeps a small level visible past the rounded corner.
  const fill = level === 0 ? 0 : Math.max(2, (BAR_WIDTH * level) / 100)
  const size = `width="${BAR_WIDTH}" height="${BAR_HEIGHT}"`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" ${size} viewBox="0 0 ${BAR_WIDTH} ${BAR_HEIGHT}">` +
    `<defs><clipPath id="r"><rect ${size} rx="2"/></clipPath></defs>` +
    '<g clip-path="url(#r)">' +
    // Translucent, so that it suits the light and the dark theme.
    `<rect ${size} fill="#808080" fill-opacity="0.3"/>` +
    `<rect width="${fill}" height="${BAR_HEIGHT}" fill="${levelColor(percent)}"/>` +
    '</g></svg>'
  )
}
