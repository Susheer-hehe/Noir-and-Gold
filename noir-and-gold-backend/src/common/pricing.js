'use strict';

function calculateUnitPricing(price, memberDiscount) {
  const unitPriceCents = Math.round(price * 100);
  const discountPercent = Number.isFinite(memberDiscount) && memberDiscount > 0 && memberDiscount <= 100
    ? memberDiscount
    : 0;
  const unitSavingsCents = Math.round(unitPriceCents * discountPercent / 100);
  return { unitPriceCents, discountPercent, unitSavingsCents };
}

module.exports = { calculateUnitPricing };
