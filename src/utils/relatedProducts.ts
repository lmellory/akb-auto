import type { EnrichedProduct } from '../types/akb';

// Suggestions compare catalogue specifications; they do not assert vehicle fitment.
export function selectRelatedProducts(current: EnrichedProduct, products: EnrichedProduct[], limit = 4) {
  const category = current.categories[0];
  return products.filter(p => {
    if (p.id === current.id || !category || !p.categories.includes(category)) return false;
    if (category === 'batteries') {
      const a = current.batterySpecs?.capacityAh;
      const b = p.batterySpecs?.capacityAh;
      if (!a || !b || (a <= 30) !== (b <= 30)) return false;
      if (Math.abs(a - b) > Math.max(5, a * 0.25)) return false;
      const polarity = current.batterySpecs?.polarity;
      if (polarity && p.batterySpecs?.polarity && polarity !== p.batterySpecs.polarity) return false;
      if (current.batterySpecs?.technology !== p.batterySpecs?.technology) return false;
    }
    if (category === 'oils' && current.oilSpecs?.viscosity) {
      return p.oilSpecs?.viscosity === current.oilSpecs.viscosity;
    }
    return true;
  }).map(p => ({ product: p, score:
    Math.abs((p.batterySpecs?.capacityAh ?? 0) - (current.batterySpecs?.capacityAh ?? 0)) +
    Math.abs((p.oilSpecs?.volumeL ?? 0) - (current.oilSpecs?.volumeL ?? 0)) +
    (p.brand === current.brand ? 0 : 2),
  })).sort((a,b) => a.score-b.score || a.product.id.localeCompare(b.product.id))
    .slice(0,limit).map(p=>p.product);
}
