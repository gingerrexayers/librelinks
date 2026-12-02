export const customExports = [
  {
    name: 'Image',
    icon: '/themes/11.png',
    comingSoon: true,
  },
  {
    name: 'Video',
    icon: '/themes/11.png',
    comingSoon: true,
  },
];

export const themes = [
  {
    name: 'Light',
    palette: ['#FFFFFF', '#F2F2F2', '#1F2937', '#6170F8'],
  },
  {
    name: 'Dark',
    palette: ['#2A303C', '#242933', '#A6ADBB', '#6D68E6'],
  },
  {
    name: 'Winter',
    palette: ['#0A78FA', '#4747A1', '#FFFFFF', '#021431'],
  },
  {
    name: 'Cymk',
    palette: ['#44ADED', '#E9528C', '#FFEC3A', '#1A1A1A'],
  },
  {
    name: 'Emerald',
    palette: ['#FFFFFF', '#E6E5E6', '#333C4D', '#66CC8A'],
  },
  {
    name: 'Dracula',
    palette: ['#282A36', '#242631', '#F8F8F2', '#F477C5'],
  },
  {
    name: 'Valentine',
    palette: ['#E96D7B', '#AA92F7', '#88DCDD', '#AF4670'],
  },

  {
    name: 'Synthwave',
    palette: ['#2F2C69', '#2B275F', '#F9F7FD', '#E779C1'],
  },
  {
    name: 'Aqua',
    palette: ['#345DA7', '#2E5496', '#C5D9FD', '#4DEDF4'],
  },
  {
    name: 'Bumblebee',
    palette: ['#F2F2F2', '#E6E5E6', '#333333', '#E0A834'],
  },
  {
    name: 'Cyberpunk',
    palette: ['#F2E237', '#E5D733', '#333005', '#F57397'],
  },
  {
    name: 'Black',
    palette: ['#000000', '#0D0D0D', '#CCCCCC', '#343232'],
  },
  {
    name: 'Lemonade',
    palette: ['#E6E5E6', '#FFFFFF', '#519903', '#333333'],
  },
  {
    name: 'Coffee',
    palette: ['#000000', '#000000', '#FFF5EA', '#FBC18B'],
  },
  {
    name: 'Forest',
    palette: ['#171212', '#151010', '#D6CBCB', '#4AB855'],
  },
  {
    name: 'Midnight Alt',
    palette: ['#161618', '#D31526', '#F4F1ED', '#111827'],
  },
  {
    name: 'Earthy Grunge',
    palette: ['#F4F1ED', '#4B8E88', '#2B2524', '#824538'],
  },
  {
    name: 'High Contrast Minimal',
    palette: ['#FFFFFF', '#161618', '#161618', '#4B8E88'],
  },
];

// Resolve the saved Coffee preset by name so existing selections receive the
// updated tour palette without requiring the owner to reselect the theme.
export function resolveThemePalette(theme) {
  return theme?.name === 'Coffee'
    ? themes.find((preset) => preset.name === 'Coffee')
    : theme;
}
