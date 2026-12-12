import { useWindowDimensions } from 'react-native';

// Tablette en portrait : marges de 40 px, textes et boutons agrandis d'environ 20 %, grilles de 2 à 3 colonnes.
export function useLayout() {
  const { width, height } = useWindowDimensions();
  const tablet = Math.min(width, height) >= 600;
  return {
    width,
    height,
    tablet,
    gutter: tablet ? 40 : 20,
    k: tablet ? 1.2 : 1,
    // Largeur d'une colonne dans une grille de n colonnes, espacées de gap.
    col: (n: number, gap = 12) => (width - (tablet ? 80 : 40) - gap * (n - 1)) / n,
  };
}
