import type { CartLine, MenuItem, OptionItem } from '../types';

/**
 * Calcula o preço unitário de um item do carrinho somando o valor base e seus adicionais.
 */
export function calculateCartLineUnitPrice(
  line: Pick<CartLine, 'item' | 'selectedOptions'>
): number {
  const optionsTotal = line.selectedOptions.reduce(
    (sum, option) => sum + option.additionalPrice,
    0
  );
  return line.item.price + optionsTotal;
}

/**
 * Calcula o valor total do carrinho.
 */
export function calculateCartTotal(items: CartLine[]): number {
  return items.reduce(
    (sum, line) => sum + calculateCartLineUnitPrice(line) * line.quantity,
    0
  );
}

/**
 * Calcula a quantidade total de unidades no carrinho.
 */
export function calculateCartItemCount(items: CartLine[]): number {
  return items.reduce((sum, line) => sum + line.quantity, 0);
}

function buildCartSignature(
  menuItemId: number,
  selectedOptions: OptionItem[],
  normalizedNotes: string
): string {
  const optionIds = selectedOptions
    .map((option) => option.id)
    .sort((a, b) => a - b)
    .join(',');
  return `${menuItemId}::[${optionIds}]::${normalizedNotes}`;
}

/**
 * Adiciona um item ao carrinho mesclando automaticamente linhas com mesma personalização e observação.
 */
export function mergeCartItem(
  items: CartLine[],
  item: MenuItem,
  selectedOptions: OptionItem[],
  notes: string,
  quantity = 1
): CartLine[] {
  const safeQuantity = Math.max(1, Math.floor(quantity));
  const normalizedNotes = notes.trim();
  const targetSignature = buildCartSignature(item.id, selectedOptions, normalizedNotes);

  const existingIndex = items.findIndex(
    (line) => buildCartSignature(line.item.id, line.selectedOptions, line.notes) === targetSignature
  );

  if (existingIndex >= 0) {
    return items.map((line, index) =>
      index === existingIndex
        ? { ...line, quantity: line.quantity + safeQuantity }
        : line
    );
  }

  return [
    ...items,
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      item,
      quantity: safeQuantity,
      selectedOptions,
      notes: normalizedNotes,
    },
  ];
}

/**
 * Atualiza a quantidade de uma linha do carrinho, removendo-a se ficar menor que 1.
 */
export function updateCartLineQuantity(
  items: CartLine[],
  lineId: string,
  quantity: number
): CartLine[] {
  if (quantity < 1) {
    return items.filter((line) => line.id !== lineId);
  }
  return items.map((line) => (line.id === lineId ? { ...line, quantity } : line));
}

/**
 * Monta o payload esperado por api.createOrder a partir das linhas do carrinho.
 */
export function buildCreateOrderPayload(tableId: number, items: CartLine[]) {
  return {
    type: 'DINE_IN' as const,
    tableId,
    items: items.map((line) => ({
      menuItemId: line.item.id,
      quantity: line.quantity,
      selectedOptionIds: line.selectedOptions.map((option) => option.id),
      ...(line.notes ? { notes: line.notes } : {}),
    })),
  };
}
